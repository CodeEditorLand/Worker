/**
 * # Worker/Test/Register.test.ts: pins service-worker registration, update checks and the one-time reload guard
 *
 * @module Test/Register
 *
 * ## Contract
 *
 * - Registers `window._WORKER` (default `/Worker.js`) with `scope: "/"` and `type: "module"`.
 * - Uses `WorkerApplication.createScriptURL` when Trusted Types exists and fails closed when the policy is missing.
 * - Defers to `DOMContentLoaded` while `document.readyState === "loading"`.
 * - Sets `sessionStorage.WorkerRegistered` only after `navigator.serviceWorker.ready` resolves.
 * - Attaches the `updatefound` listener before `Registration.update()` and swallows update failures.
 * - Reloads at most once and keeps `WorkerReload` set when the worker never takes control.
 * - Refuses to run when `navigator.serviceWorker` is absent.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Uses a minimal fake DOM/navigator/sessionStorage; it does not exercise a real browser Service Worker API.
 * - Runs the production branch (`__DEV__` is `false` in `vitest.config.ts`).
 */

import { afterEach, describe, expect, it, vi } from "vitest";

type Deferred<T = void> = {

	promise: Promise<T>;

	resolve: (Value: T | PromiseLike<T>) => void;
};

function MakeDeferred<T = void>(): Deferred<T> {

	let Resolve!: (Value: T | PromiseLike<T>) => void;

	return {
		promise: new Promise<T>((Resolve_) => {
			Resolve = Resolve_;
		}),

		resolve: Resolve,
	};
}

async function Flush(): Promise<void> {

	await new Promise((Resolve) => setTimeout(Resolve, 0));
}

interface LoadOptions {

	readyState?: string;

	controller?: boolean;

	trustedTypes?: boolean;

	policy?: { createScriptURL: ReturnType<typeof vi.fn> };

	workerPath?: string;

	pathname?: string;

	session?: Record<string, string>;

	register?: ReturnType<typeof vi.fn>;

	ready?: Promise<unknown>;

	getRegistration?: ReturnType<typeof vi.fn>;

	withServiceWorker?: boolean;

	protocol?: string;

	tauri?: boolean;
}

async function LoadRegister(Options: LoadOptions = {}): Promise<{

	window: any;

	document: any;

	location: any;

	session: Map<string, string>;

	serviceWorker: any;

	register: ReturnType<typeof vi.fn>;

	getRegistration: ReturnType<typeof vi.fn>;
}> {

	const Session = new Map<string, string>(
		Object.entries(Options.session ?? {}),
	);

	const SessionStorage = {
		getItem: vi.fn((Key: string) =>
			Session.has(Key) ? Session.get(Key)! : null,
		),

		removeItem: vi.fn((Key: string) => {
			Session.delete(Key);
		}),

		setItem: vi.fn((Key: string, Value: string) => {
			Session.set(Key, String(Value));
		}),
	};

	const Location = {
		pathname: Options.pathname ?? "/",

		protocol: Options.protocol ?? "http:",

		reload: vi.fn(),

		replace: vi.fn(),
	};

	const Document = {
		addEventListener: vi.fn(),

		readyState: Options.readyState ?? "complete",
	};

	const Register =
		Options.register ??
		vi.fn(async () => ({
			active: {},

			installing: null,

			scope: "https://app.test/",

			waiting: null,
		}));

	const GetRegistration =
		Options.getRegistration ?? vi.fn(async () => undefined);

	const ServiceWorker = {
		controller: Options.controller ? {} : null,

		getRegistration: GetRegistration,

		ready: Options.ready ?? Promise.resolve(),

		register: Register,
	};

	const Window = {
		_POLICY_WORKER: Options.policy
			? { WorkerApplication: Options.policy }

			: undefined,

		_WORKER: Options.workerPath ?? "/Worker.js",

		__TAURI_INTERNALS__: Options.tauri ? {} : undefined,

		location: Location,

		trustedTypes: Options.trustedTypes ? {} : undefined,
	};

	vi.stubGlobal("window", Window);

	vi.stubGlobal("document", Document);

	vi.stubGlobal("sessionStorage", SessionStorage);

	vi.stubGlobal(
		"navigator",

		Options.withServiceWorker === false
			? {}
			: { serviceWorker: ServiceWorker },
	);

	vi.resetModules();

	await import("../Source/Worker/Register.js");

	return {
		document: Document,

		getRegistration: GetRegistration,

		location: Location,

		register: Register,

		serviceWorker: ServiceWorker,

		session: Session,

		window: Window,
	};
}

afterEach(() => {
	vi.unstubAllGlobals();

	vi.restoreAllMocks();
});

describe("Register bootstrap", () => {
	it("registers /Worker.js at scope / with type module and marks the session after ready", async () => {
		const Ready = MakeDeferred<void>();

		const Harness = await LoadRegister({ ready: Ready.promise });

		expect(Harness.register).toHaveBeenCalledWith("/Worker.js", {
			scope: "/",

			type: "module",
		});

		await Flush();

		expect(Harness.session.get("WorkerRegistered")).toBeUndefined();

		Ready.resolve();

		await Flush();

		expect(Harness.session.get("WorkerRegistered")).toBe("true");
	});

	it("uses window._WORKER through the Trusted Types policy when available", async () => {
		const CreateScriptURL = vi.fn((Input: string) => ({ trusted: Input }));

		const Harness = await LoadRegister({
			policy: { createScriptURL: CreateScriptURL },

			trustedTypes: true,

			workerPath: "/custom.mjs?BASE_REMOTE=x",
		});

		await Flush();

		expect(CreateScriptURL).toHaveBeenCalledWith(
			"/custom.mjs?BASE_REMOTE=x",
		);

		expect(Harness.register).toHaveBeenCalledWith(
			{ trusted: "/custom.mjs?BASE_REMOTE=x" },

			{ scope: "/", type: "module" },
		);
	});

	it("fails closed when Trusted Types exists but the policy is missing", async () => {
		const Harness = await LoadRegister({
			trustedTypes: true,

			workerPath: "/Worker.js",
		});

		await Flush();

		expect(Harness.register).not.toHaveBeenCalled();

		expect(Harness.session.get("WorkerRegistered")).toBeUndefined();
	});

	it("refuses to run when navigator.serviceWorker is absent", async () => {
		await expect(
			LoadRegister({ withServiceWorker: false }),
		).resolves.toBeDefined();
	});

	it("registers on an HTTP(S) origin inside a Tauri webview", async () => {
		const Harness = await LoadRegister({ tauri: true });

		await Flush();

		expect(Harness.register).toHaveBeenCalledWith("/Worker.js", {
			scope: "/",

			type: "module",
		});

		expect(Harness.session.get("WorkerRegistered")).toBe("true");
	});

	it("refuses to register on a non-HTTP(S) origin", async () => {
		const Harness = await LoadRegister({ protocol: "tauri:" });

		await Flush();

		expect(Harness.register).not.toHaveBeenCalled();

		expect(Harness.session.get("WorkerRegistered")).toBeUndefined();
	});

	it("defers registration until DOMContentLoaded while the document is loading", async () => {
		const Harness = await LoadRegister({ readyState: "loading" });

		expect(Harness.document.addEventListener).toHaveBeenCalledWith(
			"DOMContentLoaded",

			expect.any(Function),
		);

		expect(Harness.register).not.toHaveBeenCalled();

		Harness.document.addEventListener.mock.calls[0]![1]();

		await Flush();

		expect(Harness.register).toHaveBeenCalledTimes(1);
	});

	it("does not mark the session when registration fails", async () => {
		const Harness = await LoadRegister({
			register: vi.fn(async () => {
				throw new Error("registration failed");
			}),
		});

		await Flush();

		expect(Harness.session.get("WorkerRegistered")).toBeUndefined();

		expect(Harness.location.reload).not.toHaveBeenCalled();
	});
});

describe("Register update checks", () => {
	it("attaches updatefound before update and swallows update failures", async () => {
		const Order: string[] = [];

		let UpdateFound: (() => void) | undefined;

		const Registration = {
			addEventListener: vi.fn((Type: string, Handler: () => void) => {
				Order.push(`add:${Type}`);

				UpdateFound = Handler;
			}),

			removeEventListener: vi.fn((Type: string, Handler: () => void) => {
				Order.push(`remove:${Type}`);
			}),

			update: vi.fn(async () => {
				Order.push("update");

				throw new Error("offline");
			}),
		};

		const Harness = await LoadRegister({
			getRegistration: vi.fn(async () => Registration),
		});

		await Flush();

		expect(Order).toEqual(["add:updatefound", "update"]);

		expect(Registration.update).toHaveBeenCalledTimes(1);

		UpdateFound!();

		expect(Registration.removeEventListener).toHaveBeenCalledWith(
			"updatefound",

			UpdateFound,
		);

		expect(Harness.session.get("WorkerRegistered")).toBe("true");
	});

	it("skips the update check when no registration is found for the scope", async () => {
		const Harness = await LoadRegister({
			getRegistration: vi.fn(async () => undefined),
		});

		await Flush();

		expect(Harness.getRegistration).toHaveBeenCalledWith("/");

		expect(Harness.session.get("WorkerRegistered")).toBe("true");
	});
});

describe("Register reload guard", () => {
	it("reloads once when the page stays uncontrolled and keeps the reload flag", async () => {
		const First = await LoadRegister();

		await Flush();

		expect(First.location.reload).toHaveBeenCalledTimes(1);

		expect(First.location.replace).not.toHaveBeenCalled();

		expect(First.session.get("WorkerReload")).toBe("true");

		expect(First.session.get("WorkerRegistered")).toBe("true");

		const Second = await LoadRegister({
			session: { WorkerReload: "true" },
		});

		await Flush();

		expect(Second.location.reload).not.toHaveBeenCalled();

		expect(Second.location.replace).not.toHaveBeenCalled();

		expect(Second.session.get("WorkerReload")).toBe("true");

		expect(Second.session.get("WorkerRegistered")).toBe("true");
	});

	it("clears the reload flag once the worker controls the page", async () => {
		const Harness = await LoadRegister({
			controller: true,

			session: { WorkerReload: "true" },
		});

		await Flush();

		expect(Harness.location.reload).not.toHaveBeenCalled();

		expect(Harness.session.get("WorkerReload")).toBeUndefined();

		expect(Harness.session.get("WorkerRegistered")).toBe("true");
	});

	it("does not reload when the page becomes controlled after ready", async () => {
		const Ready = MakeDeferred<void>();

		const Harness = await LoadRegister({
			ready: Ready.promise,

			session: { WorkerReload: "true" },
		});

		Harness.serviceWorker.controller = {};

		Ready.resolve();

		await Flush();

		expect(Harness.location.reload).not.toHaveBeenCalled();

		expect(Harness.session.get("WorkerReload")).toBeUndefined();
	});
});
