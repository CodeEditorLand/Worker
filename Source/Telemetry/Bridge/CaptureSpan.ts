/**
 * # Worker/Source/Telemetry/Bridge/CaptureSpan.ts: POST one OTLP span
 *
 * @module Worker/Telemetry/Bridge/CaptureSpan
 *
 * ## Contract
 *
 * - Default export `(Name, StartMs, EndMs, Attributes?) -> void`: POSTs one `resourceSpans` payload built by the shared Common `OTLP` helper to `<Pipe>/v1/traces` with millisecond-to-nanosecond timestamps; status `2` when `Name` contains `error`, else `1`.
 * - `MUST NOT` send when `__DEV__` is false, when `Capture` or `Emit` is `"false"`, or when `Pipe` is empty (mechanism: early return).
 *
 * ## Limits
 *
 * - Does not retry, batch, or report failures; `fetch` promises are discarded.
 * - Keeps its local fetch transport, `__DEV__` gate and `crypto` random source; the Common helper owns payload shape, timestamp/status conversion and ID lengths.
 */

import {
	BuildOTLPPayload,
	NewSpanIdentifier,
	OtlpSpanStatus,
	UnixNanoStringFromMilliseconds,
} from "@codeeditorland/common/Target/Function/OTLP.js";

import Configuration from "./Configuration.js";
import RandomHex from "./RandomHex.js";
import TraceIdentifier from "./TraceIdentifier.js";

declare const __DEV__: boolean;

const { Emit, Pipe } = Configuration();

/** Send one OTLP span when enabled; status is `2` for names containing `error`, else `1`. */
export default (
	Name: string,

	StartMs: number,

	EndMs: number,

	Attributes: ReadonlyArray<readonly [string, string]> = [],
): void => {
	if (!Emit || !__DEV__ || Pipe === "") return;

	const SpanIdentifier = NewSpanIdentifier(RandomHex);

	const TraceIdentifierResolved = TraceIdentifier();

	const StartNano = UnixNanoStringFromMilliseconds(StartMs);

	const EndNano = UnixNanoStringFromMilliseconds(EndMs);

	const Body = JSON.stringify(
		BuildOTLPPayload({
			ResourceAttributes: [
				["service.name", "land-editor-worker"],
				["service.version", "0.0.1"],
				["land.tier", "worker"],
			],

			ScopeName: "land.worker",

			ScopeVersion: "1.0.0",

			Spans: [
				{
					Attributes,

					EndNano,

					Name,

					SpanID: SpanIdentifier,

					StartNano,

					Status: OtlpSpanStatus(Name.includes("error")),

					TraceID: TraceIdentifierResolved,
				},
			],
		}),
	);

	void fetch(`${Pipe.replace(/\/$/, "")}/v1/traces`, {
		body: Body,

		headers: { "Content-Type": "application/json" },

		keepalive: true,

		method: "POST",
	}).catch(() => {});
};
