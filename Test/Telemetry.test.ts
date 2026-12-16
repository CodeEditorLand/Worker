/**
 * @module Worker Telemetry Bridge Tests
 * @description
 * Pins the service-worker telemetry bridge in a production build (`__DEV__`
 * false): a stable hex trace identifier, and no fetch on capture.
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

describe("Worker telemetry bridge", () => {
	it("mints a stable 32-character hex trace identifier", () => {
		const First = TraceIdentifier();

		expect(First).toMatch(/^[0-9a-f]{32}$/);

		expect(TraceIdentifier()).toBe(First);
	});

	it("sends nothing when the build is not a development build", () => {
		const Fetch = vi.spyOn(globalThis, "fetch");

		CaptureEvent("worker:install", { version: "test" });

		CaptureSpan("worker:span", 1, 2, [["key", "value"]]);

		expect(Fetch).not.toHaveBeenCalled();
	});
});
