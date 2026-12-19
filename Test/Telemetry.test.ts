/**
 * # Worker/Test/Telemetry.test.ts: pins the service-worker telemetry bridge in a production build
 *
 * @module Worker Telemetry Bridge Tests
 *
 * ## Contract
 *
 * - Proves `TraceIdentifier()` mints one stable 32-character lowercase hex identifier per run.
 * - Proves `CaptureEvent` and `CaptureSpan` do not call `fetch` when `__DEV__` is `false`.
 *
 * ## Limits
 *
 * - Does not cover the development branch: `vitest.config.ts` defines `__DEV__` as `"false"`.
 * - Does not inspect payload shape, only that no request is sent.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import {
	CaptureEvent,
	CaptureSpan,
	TraceIdentifier,
} from "../Source/Telemetry/Bridge.js";

afterEach(() => {
	vi.restoreAllMocks();
});

/** Suite proving the bridge's trace identifier and its silence in production builds. */
describe("Worker telemetry bridge", () => {
	/** Asserts the trace identifier is 32 lowercase hex characters and identical across calls. */
	it("mints a stable 32-character hex trace identifier", () => {
		const First = TraceIdentifier();

		expect(First).toMatch(/^[0-9a-f]{32}$/);

		expect(TraceIdentifier()).toBe(First);
	});

	/** Asserts `CaptureEvent` and `CaptureSpan` leave `fetch` untouched in a production build. */
	it("sends nothing when the build is not a development build", () => {
		const Fetch = vi.spyOn(globalThis, "fetch");

		CaptureEvent("worker:install", { version: "test" });

		CaptureSpan("worker:span", 1, 2, [["key", "value"]]);

		expect(Fetch).not.toHaveBeenCalled();
	});
});
