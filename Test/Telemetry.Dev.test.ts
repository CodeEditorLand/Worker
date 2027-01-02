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
 * - Compiles `Source/Telemetry` (the `Bridge.ts` barrel and its `Bridge/*.ts` leaves) plus the shared Common `TelemetryConfiguration.ts`/`OTLP.ts` helpers and their generated `Generated/TelemetryConfiguration.ts` vocabulary with the Rest compiler into a temporary directory with `__DEV__=true`, rewrites the Common package specifiers to the compiled helper path, and imports the emitted barrel so the development branch can run while `vitest.config.ts` keeps `__DEV__=false` for the production suite.
 * - Does not perform a real HTTP request; `fetch` is stubbed.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

import { DefaultPipe } from "@codeeditorland/common/Target/Function/TelemetryConfiguration.js";

const Root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const TelemetrySource = path.join(Root, "Source/Telemetry");

const RestBinary = path.resolve(
	Root,

	"../../Target/debug",

	process.platform === "win32" ? "Rest.exe" : "Rest",
);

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

	fs.mkdirSync(Input, { recursive: true });

	fs.cpSync(TelemetrySource, path.join(Input, "Telemetry"), {
		recursive: true,
	});

	const CommonSource = path.resolve(Root, "../Common/TypeScript/Function");

	const CommonInput = path.join(Input, "Common");

	fs.mkdirSync(CommonInput, { recursive: true });

	for (const Name of ["TelemetryConfiguration.ts", "OTLP.ts"]) {
		fs.copyFileSync(
			path.join(CommonSource, Name),
			path.join(CommonInput, Name),
		);
	}

	const GeneratedInput = path.join(Input, "Generated");

	fs.mkdirSync(GeneratedInput, { recursive: true });

	fs.copyFileSync(
		path.resolve(Root, "../Common/TypeScript/Generated/TelemetryConfiguration.ts"),
		path.join(GeneratedInput, "TelemetryConfiguration.ts"),
	);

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

	// The bridge leaves read `import.meta.env` through the shared Common helper,
	// so rewrite the compiled Common package imports to the temporary helper
	// output and inject this case's environment before each emitted module's
	// first read (dependencies evaluate before the barrel body, so every leaf
	// carries the assignment).
	const PrependEnv = (Directory: string): void => {
		for (const Entry of fs.readdirSync(Directory, {
			withFileTypes: true,
		})) {
			const Full = path.join(Directory, Entry.name);

			if (Entry.isDirectory()) {
				PrependEnv(Full);
			} else if (Entry.name.endsWith(".js")) {
				const Rewritten = fs.readFileSync(Full, "utf8").replace(
					/@codeeditorland\/common\/Target\/Function\/([A-Za-z0-9_]+)\.js/g,
					(_Match: string, Name: string): string => {
						const Target = path.join(Output, "Common", `${Name}.js`);

						const Relative = path
							.relative(path.dirname(Full), Target)
							.replace(/\\/g, "/");

						return Relative.startsWith(".")
							? Relative
							: `./${Relative}`;
					},
				);

				fs.writeFileSync(
					Full,

					`import.meta.env = ${JSON.stringify(Env)};\n${Rewritten}`,
				);
			}
		}
	};

	PrependEnv(path.join(Output, "Telemetry"));

	return await import(`${pathToFileURL(Compiled).href}?${++Counter}`);
}

function ParseSpan(Init: any): any {
	return JSON.parse(Init.body).resourceSpans[0].scopeSpans[0].spans[0];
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

		(
			await LoadBridge({
				Capture: "true",

				Emit: "true",

				Pipe: "http://127.0.0.1:9999/",
			})
		).CaptureSpan("worker:error", 1, 2, [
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

		(await LoadBridge({})).CaptureSpan("worker:install", 0, 0, []);

		expect(ParseSpan(Fetch.mock.calls[0]![1]).status).toEqual({ code: 1 });

		expect(Fetch.mock.calls[0]![0]).toBe(`${DefaultPipe}/v1/traces`);
	});

	it("captures zero-duration events with stringified properties", async () => {
		const Fetch = vi.fn(async () => new Response("ok"));

		vi.stubGlobal("fetch", Fetch);

		(await LoadBridge({})).CaptureEvent("land:worker:install", {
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

		(await LoadBridge({})).Initialize();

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

		(await LoadBridge({})).Initialize();

		expect(ParseSpan(Fetch.mock.calls[0]![1]).attributes).toEqual([
			{ key: "scope", value: { stringValue: "unknown" } },
		]);
	});
});
