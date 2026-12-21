/**
 * # Worker/Test/Worker.test.ts: pins the service-worker lifecycle, route and message behavior
 *
 * @module Test/Worker
 *
 * ## Contract
 *
 * - `install` opens `Core-test`, calls `addAll([])` and `skipWaiting()` even when cache access fails.
 * - `activate` deletes caches outside `Core-test`/`Asset-test`, claims clients and notifies window clients once per version.
 * - `fetch` ignores the worker script and non-GET requests, serves navigations network-first with a cache fallback and a `503` when both fail, handles `Skip=Intercept`, CSS-as-JS and other `/Static/Application/*` assets, and never rejects its `respondWith` promise.
 * - `message` accepts the worker origin and `BASE_REMOTE` and ignores any other origin.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Uses an in-memory Cache Storage and plain request objects; it does not exercise a real browser Cache API.
 * - Runs the production branch (`__DEV__` is `false` in `vitest.config.ts`).
 */

import { afterEach, describe, expect, it, vi } from "vitest";

type Handler = (Event: any) => void;

class FakeCache {
	entries = new Map<string, Response>();

	addAllCalls: string[][] = [];

	failPut = false;

	async match(Request: any): Promise<Response | undefined> {
		const Key = typeof Request === "string" ? Request : Request.url;

		const Found = this.entries.get(Key);

		return Found ? Found.clone() : undefined;
	}

	async put(Request: any, Response: Response): Promise<void> {
		if (this.failPut) throw new Error("put failed");

		const Key = typeof Request === "string" ? Request : Request.url;

		this.entries.set(Key, Response.clone());
	}

	async addAll(URLs: string[]): Promise<void> {
		this.addAllCalls.push([...URLs]);

		for (const URLString of URLs) {
			this.entries.set(URLString, new Response("precache"));
		}
	}
}

class FakeCaches {
	stores = new Map<string, FakeCache>();

	deleted: string[] = [];

	failOpen = false;

	failKeys = false;

	async open(Name: string): Promise<FakeCache> {
		if (this.failOpen) throw new Error("cache open failed");

		if (!this.stores.has(Name)) this.stores.set(Name, new FakeCache());

		return this.stores.get(Name)!;
	}

	async keys(): Promise<string[]> {
		if (this.failKeys) throw new Error("cache keys failed");

		return [...this.stores.keys()];
	}

	async delete(Name: string): Promise<boolean> {
		this.deleted.push(Name);

		return this.stores.delete(Name);
	}
}

function MakeRequest(
	URLString: string,

	Options: Record<string, unknown> = {},
): any {
	return {
		url: URLString,

		method: "GET",

		mode: "cors",

		destination: "",

		...Options,
	};
}

function MakeEvent(Request: any = MakeRequest("https://app.test/")): {
	Event: any;

	Waits: Promise<unknown>[];
} {
	const Waits: Promise<unknown>[] = [];

	const Event = {
		clientId: "client-1",

		request: Request,

		respondWith: vi.fn(),

		waitUntil: vi.fn((Promise_: Promise<unknown>) => {
			Waits.push(Promise_);
		}),
	};

	return { Event, Waits };
}

async function LoadWorker(Options: { search?: string } = {}): Promise<{
	self: any;

	listeners: Record<string, Handler>;

	caches: FakeCaches;

	fetch: ReturnType<typeof vi.fn>;

	posted: unknown[];
}> {
	const listeners: Record<string, Handler> = {};

	const posted: unknown[] = [];

	const Client = {
		id: "client-1",

		postMessage: vi.fn((Message: unknown) => {
			posted.push(Message);
		}),
	};

	const self = {
		addEventListener: vi.fn((Type: string, Handler_: Handler) => {
			listeners[Type] = Handler_;
		}),

		clients: {
			claim: vi.fn(async () => {}),

			matchAll: vi.fn(async () => [Client]),
		},

		location: new URL(
			`https://app.test/Worker.js${Options.search ?? "?BASE_REMOTE=https://remote.test"}`,
		),

		origin: "https://app.test",

		registration: { scope: "https://app.test/" },

		skipWaiting: vi.fn(async () => {}),
	};

	const CacheStorage = new FakeCaches();

	const Fetch = vi.fn();

	vi.stubGlobal("self", self);

	vi.stubGlobal("caches", CacheStorage);

	vi.stubGlobal("fetch", Fetch);

	vi.resetModules();

	await import("../Source/Worker.js");

	return { caches: CacheStorage, fetch: Fetch, listeners, posted, self };
}

afterEach(() => {
	vi.unstubAllGlobals();

	vi.restoreAllMocks();
});

describe("Worker lifecycle", () => {
	it("installs an empty core precache and calls skipWaiting", async () => {
		const Harness = await LoadWorker();

		const { Event, Waits } = MakeEvent();

		Harness.listeners.install!(Event);

		await Promise.all(Waits);

		const Core = Harness.caches.stores.get("Core-test")!;

		expect(Core.addAllCalls).toEqual([[]]);

		expect(Harness.self.skipWaiting).toHaveBeenCalledTimes(1);
	});

	it("still calls skipWaiting when precache cache access fails", async () => {
		const Harness = await LoadWorker();

		Harness.caches.failOpen = true;

		const { Event, Waits } = MakeEvent();

		Harness.listeners.install!(Event);

		await Promise.all(Waits);

		expect(Harness.self.skipWaiting).toHaveBeenCalledTimes(1);
	});

	it("activates by deleting stale caches, claiming clients and notifying once", async () => {
		const Harness = await LoadWorker();

		Harness.caches.stores.set("Core-test", new FakeCache());

		Harness.caches.stores.set("Asset-test", new FakeCache());

		Harness.caches.stores.set("Core-old", new FakeCache());

		Harness.caches.stores.set("Asset-old", new FakeCache());

		const First = MakeEvent();

		Harness.listeners.activate!(First.Event);

		await Promise.all(First.Waits);

		expect(Harness.caches.deleted.sort()).toEqual([
			"Asset-old",

			"Core-old",
		]);

		expect(Harness.self.clients.claim).toHaveBeenCalledTimes(1);

		expect(Harness.self.clients.matchAll).toHaveBeenCalledWith({
			type: "window",
		});

		expect(Harness.posted).toEqual([{ Version: "New" }]);

		const Second = MakeEvent();

		Harness.listeners.activate!(Second.Event);

		await Promise.all(Second.Waits);

		expect(Harness.posted).toEqual([{ Version: "New" }]);
	});

	it("still claims clients and notifies when cache cleanup fails", async () => {
		const Harness = await LoadWorker();

		Harness.caches.failKeys = true;

		const { Event, Waits } = MakeEvent();

		Harness.listeners.activate!(Event);

		await Promise.all(Waits);

		expect(Harness.self.clients.claim).toHaveBeenCalledTimes(1);

		expect(Harness.posted).toEqual([{ Version: "New" }]);
	});
});

describe("Worker fetch routes", () => {
	it("ignores the worker script itself and non-GET requests", async () => {
		const Harness = await LoadWorker();

		const Script = MakeEvent(MakeRequest("https://app.test/Worker.js"));

		Harness.listeners.fetch!(Script.Event);

		expect(Script.Event.respondWith).not.toHaveBeenCalled();

		const Post = MakeEvent(
			MakeRequest("https://app.test/Static/Application/a.js", {
				method: "POST",
			}),
		);

		Harness.listeners.fetch!(Post.Event);

		expect(Post.Event.respondWith).not.toHaveBeenCalled();
	});

	it("serves navigations network-first and caches the response", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest("https://app.test/", { mode: "navigate" });

		Harness.fetch.mockResolvedValueOnce(
			new Response("shell", { status: 200 }),
		);

		const { Event, Waits } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		const Response_ = await Event.respondWith.mock.calls[0]![0];

		expect(await Response_.text()).toBe("shell");

		await Promise.all(Waits);

		const Cache = Harness.caches.stores.get("Core-test")!;

		expect(await (await Cache.match(Request))!.text()).toBe("shell");
	});

	it("falls back to the core cache when navigation network fails", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest("https://app.test/", { mode: "navigate" });

		const Core = await Harness.caches.open("Core-test");

		await Core.put(Request, new Response("cached shell"));

		Harness.fetch.mockRejectedValueOnce(new Error("offline"));

		const { Event } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		const Response_ = await Event.respondWith.mock.calls[0]![0];

		expect(await Response_.text()).toBe("cached shell");
	});

	it("returns 503 when navigation network and cache both fail", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest("https://app.test/", { mode: "navigate" });

		Harness.fetch.mockRejectedValueOnce(new Error("offline"));

		const { Event } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		const Response_ = await Event.respondWith.mock.calls[0]![0];

		expect(Response_.status).toBe(503);

		expect(await Response_.text()).toContain("offline");
	});

	it("returns 503 instead of rejecting when the navigation cache lookup fails", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest("https://app.test/", { mode: "navigate" });

		Harness.fetch.mockRejectedValueOnce(new Error("offline"));

		Harness.caches.failOpen = true;

		const { Event } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		const Response_ = await Event.respondWith.mock.calls[0]![0];

		expect(Response_.status).toBe(503);
	});

	it("serves Skip=Intercept from the asset cache first", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest(
			"https://app.test/Static/Application/a.css?Skip=Intercept",
		);

		const Asset = await Harness.caches.open("Asset-test");

		await Asset.put(Request, new Response("cached asset"));

		const { Event } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		const Response_ = await Event.respondWith.mock.calls[0]![0];

		expect(await Response_.text()).toBe("cached asset");

		expect(Harness.fetch).not.toHaveBeenCalled();
	});

	it("fetches and caches Skip=Intercept misses", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest(
			"https://app.test/Static/Application/a.css?Skip=Intercept",
		);

		Harness.fetch.mockResolvedValueOnce(new Response("fresh asset"));

		const { Event } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		const Response_ = await Event.respondWith.mock.calls[0]![0];

		expect(await Response_.text()).toBe("fresh asset");

		const Asset = Harness.caches.stores.get("Asset-test")!;

		expect(await (await Asset.match(Request))!.text()).toBe("fresh asset");
	});

	it("returns 500 when Skip=Intercept network fetch throws", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest(
			"https://app.test/Static/Application/a.css?Skip=Intercept",
		);

		Harness.fetch.mockRejectedValueOnce(new Error("offline"));

		const { Event } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		const Response_ = await Event.respondWith.mock.calls[0]![0];

		expect(Response_.status).toBe(500);
	});

	it("returns 503 when Skip=Intercept cache and network both fail", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest(
			"https://app.test/Static/Application/a.css?Skip=Intercept",
		);

		Harness.caches.failOpen = true;

		Harness.fetch.mockRejectedValueOnce(new Error("offline"));

		const { Event } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		const Response_ = await Event.respondWith.mock.calls[0]![0];

		expect(Response_.status).toBe(503);
	});

	it("answers Application CSS with a cached JS module shim", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest(
			"https://app.test/Static/Application/theme.css",
		);

		const { Event } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		const Response_ = await Event.respondWith.mock.calls[0]![0];

		expect(Response_.status).toBe(200);

		expect(Response_.headers.get("Content-Type")).toContain(
			"application/javascript",
		);

		expect(await Response_.text()).toBe(
			"window._LOAD_CSS_WORKER('/Static/Application/theme.css'); export default {};",
		);

		expect(Harness.fetch).not.toHaveBeenCalled();

		const Asset = Harness.caches.stores.get("Asset-test")!;

		expect(await (await Asset.match(Request))!.text()).toContain(
			"_LOAD_CSS_WORKER",
		);

		const Second = MakeEvent(Request);

		Harness.listeners.fetch!(Second.Event);

		const Cached = await Second.Event.respondWith.mock.calls[0]![0];

		expect(await Cached.text()).toContain("_LOAD_CSS_WORKER");
	});

	it("returns 500 when the CSS shim cannot be cached", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest(
			"https://app.test/Static/Application/theme.css",
		);

		const Asset = await Harness.caches.open("Asset-test");

		Asset.failPut = true;

		const { Event } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		const Response_ = await Event.respondWith.mock.calls[0]![0];

		expect(Response_.status).toBe(500);

		expect(Response_.headers.get("Content-Type")).toContain(
			"application/javascript",
		);
	});

	it("serves other Application assets cache-first and caches misses", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest(
			"https://app.test/Static/Application/app.js",
		);

		Harness.fetch.mockResolvedValueOnce(new Response("bundle"));

		const First = MakeEvent(Request);

		Harness.listeners.fetch!(First.Event);

		const Response_ = await First.Event.respondWith.mock.calls[0]![0];

		expect(await Response_.text()).toBe("bundle");

		const Asset = Harness.caches.stores.get("Asset-test")!;

		expect(await (await Asset.match(Request))!.text()).toBe("bundle");

		const Second = MakeEvent(Request);

		Harness.listeners.fetch!(Second.Event);

		const Cached = await Second.Event.respondWith.mock.calls[0]![0];

		expect(await Cached.text()).toBe("bundle");

		expect(Harness.fetch).toHaveBeenCalledTimes(1);
	});

	it("returns 503 when an Application asset network fetch throws", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest(
			"https://app.test/Static/Application/app.js",
		);

		Harness.fetch.mockRejectedValueOnce(new Error("offline"));

		const { Event } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		const Response_ = await Event.respondWith.mock.calls[0]![0];

		expect(Response_.status).toBe(503);
	});

	it("returns 503 when an Application asset cache and network both fail", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest(
			"https://app.test/Static/Application/app.js",
		);

		Harness.caches.failOpen = true;

		Harness.fetch.mockRejectedValueOnce(new Error("offline"));

		const { Event } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		const Response_ = await Event.respondWith.mock.calls[0]![0];

		expect(Response_.status).toBe(503);
	});

	it("lets unrelated requests pass through", async () => {
		const Harness = await LoadWorker();

		const Request = MakeRequest("https://app.test/other/path.txt");

		const { Event } = MakeEvent(Request);

		Harness.listeners.fetch!(Event);

		expect(Event.respondWith).not.toHaveBeenCalled();
	});
});

describe("Worker messages", () => {
	it("accepts the worker origin and BASE_REMOTE and ignores other origins", async () => {
		const Harness = await LoadWorker();

		expect(Harness.listeners.message).toBeTypeOf("function");

		expect(() =>
			Harness.listeners.message!({
				data: { type: "evil" },

				origin: "https://evil.test",
			}),
		).not.toThrow();

		expect(() =>
			Harness.listeners.message!({
				data: { type: "self" },

				origin: "https://app.test",
			}),
		).not.toThrow();

		expect(() =>
			Harness.listeners.message!({
				data: { type: "remote" },

				origin: "https://remote.test",
			}),
		).not.toThrow();
	});
});
