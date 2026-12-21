/**
 * # Worker/Test/Telemetry.Dev.test.ts: pins the development branch of the OTLP telemetry bridge
 *
 * @module Test/Telemetry.Dev
 *
 * ## Contract
 *
 * - In a development build, `CaptureEvent` and `CaptureSpan` POST one OTLP payload to `<Pipe>/v1/traces`.
 * - `status.code` is `2` when the span name contains `error`, otherwise `1`.
 * - `CaptureEvent` emits a zero-duration span and stringifies property values.
 * - Sending is suppressed when `Capture` or `Emit` is `"false"` or when `Pipe` is empty.
 * - `Initialize` captures `land:worker:session:start` with `self.location.pathname` or `"unknown"`.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Compiles `Source/Telemetry/Bridge.ts` with the Rest compiler into a temporary directory with `__DEV__=true` and imports the emitted module so the development branch can run while `vitest.config.ts` keeps `__DEV__=false` for the production suite.
 * - Does not perform a real HTTP request; `fetch` is stubbed.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

const Root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const BridgeSource = path.join(Root, "Source/Telemetry/Bridge.ts");

const RestBinary = path.resolve(Root, "../../Target/debug/Rest");

const Temporary: string[] = [];

let Counter = 0;

async function LoadBridge(
	Env: Record<string, string | undefined> = {},
): Promise<any> {
	const Directory = fs.mkdtempSync(
		path.join(os.tmpdir(), "worker-telemetry-"),
	);

	Temporary.push(Directory);

	const Input = path.join(Directory, "Input");

	const Output = path.join(Directory, "Output");

	fs.mkdirSync(path.join(Input, "Telemetry"), { recursive: true });

	fs.copyFileSync(BridgeSource, path.join(Input, "Telemetry/Bridge.ts"));

	execFileSync(
		RestBinary,

		[
			"Compile",

			"--Input",

			Input,

			"--Output",

			Output,

			"--Module",

			"esmodule",

			"--Target",

			"esnext",

			"--Define",

			"__DEV__=true",
		],

		{
			env: {
				...process.env,

				// No store fold rules: a variant rule would fold `__DEV__`
				// before this test's `--Define` reaches the module.
				LAND_STORE: path.join(Directory, "Absent.redb"),
			},

			stdio: "pipe",
		},
	);

	const Compiled = path.join(Output, "Telemetry/Bridge.js");

	// The bridge reads `import.meta.env[Key]` dynamically, which a Rest
	// `--Define import.meta.env.Key` rule cannot fold; inject this case's
	// environment before the module's first read.
	fs.writeFileSync(
		Compiled,

		`import.meta.env = ${JSON.stringify(Env)};\n${fs.readFileSync(Compiled, "utf8")}`,
	);

	return await import(`${pathToFileURL(Compiled).href}?${++Counter}`);
}

function ParseSpan(Init: any): any {
	const Body = JSON.parse(Init.body);

	return Body.resourceSpans[0].scopeSpans[0].spans[0];
}

afterEach(() => {
	vi.unstubAllGlobals();

	vi.restoreAllMocks();
});

afterAll(() => {
	for (const Directory of Temporary) {
		fs.rmSync(Directory, { force: true, recursive: true });
	}
});

describe("Worker telemetry bridge (development)", () => {
	it("posts an OTLP span to the configured pipe with millisecond-to-nanosecond timestamps", async () => {
		const Fetch = vi.fn(async () => new Response("ok"));

		vi.stubGlobal("fetch", Fetch);

		const Bridge = await LoadBridge({
			Capture: "true",

			Emit: "true",

			Pipe: "http://127.0.0.1:9999/",
		});

		Bridge.CaptureSpan("worker:error", 1, 2, [
			["key", "value"],

			["count", "3"],
		]);

		expect(Fetch).toHaveBeenCalledTimes(1);

		const [URL, Init] = Fetch.mock.calls[0]!;

		expect(URL).toBe("http://127.0.0.1:9999/v1/traces");

		expect(Init.method).toBe("POST");

		expect(Init.keepalive).toBe(true);

		expect(Init.headers).toEqual({ "Content-Type": "application/json" });

		const Span = ParseSpan(Init);

		expect(Span.name).toBe("worker:error");

		expect(Span.status).toEqual({ code: 2 });

		expect(Span.startTimeUnixNano).toBe("1000000");

		expect(Span.endTimeUnixNano).toBe("2000000");

		expect(Span.traceId).toMatch(/^[0-9a-f]{32}$/);

		expect(Span.spanId).toMatch(/^[0-9a-f]{16}$/);

		expect(Span.attributes).toEqual([
			{ key: "key", value: { stringValue: "value" } },

			{ key: "count", value: { stringValue: "3" } },
		]);
	});

	it("uses status 1 for names without error", async () => {
		const Fetch = vi.fn(async () => new Response("ok"));

		vi.stubGlobal("fetch", Fetch);

		const Bridge = await LoadBridge({});

		Bridge.CaptureSpan("worker:install", 0, 0, []);

		const Span = ParseSpan(Fetch.mock.calls[0]![1]);

		expect(Span.status).toEqual({ code: 1 });

		expect(Fetch.mock.calls[0]![0]).toBe("http://127.0.0.1:4318/v1/traces");
	});

	it("captures zero-duration events with stringified properties", async () => {
		const Fetch = vi.fn(async () => new Response("ok"));

		vi.stubGlobal("fetch", Fetch);

		const Bridge = await LoadBridge({});

		Bridge.CaptureEvent("land:worker:install", {
			count: 2,

			increment: "test",

			ok: true,
		});

		const Span = ParseSpan(Fetch.mock.calls[0]![1]);

		expect(Span.name).toBe("land:worker:install");

		expect(Span.startTimeUnixNano).toBe(Span.endTimeUnixNano);

		expect(Span.attributes).toEqual([
			{ key: "count", value: { stringValue: "2" } },

			{ key: "increment", value: { stringValue: "test" } },

			{ key: "ok", value: { stringValue: "true" } },
		]);
	});

	it("sends nothing when Capture or Emit is false or Pipe is empty", async () => {
		for (const Env of [
			{ Capture: "false", Emit: "true", Pipe: "http://127.0.0.1:9999" },

			{ Capture: "true", Emit: "false", Pipe: "http://127.0.0.1:9999" },

			{ Capture: "true", Emit: "true", Pipe: "" },
		]) {
			const Fetch = vi.fn(async () => new Response("ok"));

			vi.stubGlobal("fetch", Fetch);

			const Bridge = await LoadBridge(Env);

			Bridge.CaptureEvent("worker:event", { key: "value" });

			Bridge.CaptureSpan("worker:span", 1, 2, []);

			expect(Fetch).not.toHaveBeenCalled();
		}
	});

	it("captures the session start with self.location.pathname", async () => {
		const Fetch = vi.fn(async () => new Response("ok"));

		vi.stubGlobal("fetch", Fetch);

		vi.stubGlobal("self", { location: { pathname: "/Worker.js" } });

		const Bridge = await LoadBridge({});

		Bridge.Initialize();

		const Span = ParseSpan(Fetch.mock.calls[0]![1]);

		expect(Span.name).toBe("land:worker:session:start");

		expect(Span.attributes).toEqual([
			{ key: "scope", value: { stringValue: "/Worker.js" } },
		]);
	});

	it("captures the session start with unknown when self is unavailable", async () => {
		const Fetch = vi.fn(async () => new Response("ok"));

		vi.stubGlobal("fetch", Fetch);

		vi.stubGlobal("self", undefined);

		const Bridge = await LoadBridge({});

		Bridge.Initialize();

		const Span = ParseSpan(Fetch.mock.calls[0]![1]);

		expect(Span.attributes).toEqual([
			{ key: "scope", value: { stringValue: "unknown" } },
		]);
	});
});
