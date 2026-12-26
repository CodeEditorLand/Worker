/**
 * # Worker/Source/Telemetry/Bridge/CaptureSpan.ts: POST one OTLP span
 *
 * @module Worker/Telemetry/Bridge/CaptureSpan
 *
 * ## Contract
 *
 * - Default export `(Name, StartMs, EndMs, Attributes?) -> void`: POSTs one `resourceSpans` payload to `<Pipe>/v1/traces` with millisecond-to-nanosecond timestamps; status `2` when `Name` contains `error`, else `1`.
 * - `MUST NOT` send when `__DEV__` is false, when `Capture` or `Emit` is `"false"`, or when `Pipe` is empty (mechanism: early return).
 *
 * ## Limits
 *
 * - Does not retry, batch, or report failures; `fetch` promises are discarded.
 */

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

	const SpanIdentifier = RandomHex(8);

	const TraceIdentifierResolved = TraceIdentifier();

	const StatusCode = Name.includes("error") ? 2 : 1;

	const StartNano = String(BigInt(Math.floor(StartMs)) * 1_000_000n);

	const EndNano = String(BigInt(Math.floor(EndMs)) * 1_000_000n);

	const Body = JSON.stringify({
		resourceSpans: [
			{
				resource: {
					attributes: [
						{
							key: "service.name",
							value: { stringValue: "land-editor-worker" },
						},
						{
							key: "service.version",
							value: { stringValue: "0.0.1" },
						},
						{ key: "land.tier", value: { stringValue: "worker" } },
					],
				},
				scopeSpans: [
					{
						scope: { name: "land.worker", version: "1.0.0" },
						spans: [
							{
								attributes: Attributes.map(([Key, Value]) => ({
									key: Key,
									value: { stringValue: Value },
								})),
								endTimeUnixNano: EndNano,
								kind: 1,
								name: Name,
								spanId: SpanIdentifier,
								startTimeUnixNano: StartNano,
								status: { code: StatusCode },
								traceId: TraceIdentifierResolved,
							},
						],
					},
				],
			},
		],
	});

	void fetch(`${Pipe.replace(/\/$/, "")}/v1/traces`, {
		body: Body,
		headers: { "Content-Type": "application/json" },
		keepalive: true,
		method: "POST",
	}).catch(() => {});
};
