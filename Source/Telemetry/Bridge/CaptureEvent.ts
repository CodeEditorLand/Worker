/**
 * # Worker/Source/Telemetry/Bridge/CaptureEvent.ts: emit a zero-duration OTLP span
 *
 * @module Worker/Telemetry/Bridge/CaptureEvent
 *
 * ## Contract
 *
 * - Default export `(Name, Properties?) -> void`: emits a zero-duration OTLP span named `Name` with `Properties` stringified as attributes.
 * - `MUST NOT` send when `__DEV__` is false, when `Capture` or `Emit` is `"false"`, or when `Pipe` is empty (mechanism: early return).
 *
 * ## Limits
 *
 * - Property values are stringified with `String(Value)`.
 */

import CaptureSpan from "./CaptureSpan.js";

import Configuration from "./Configuration.js";

import NowMs from "./NowMs.js";

declare const __DEV__: boolean;

/** Arbitrary event properties merged into span attributes. */
type Properties = Record<string, unknown>;

const { Emit, Pipe } = Configuration();

/** Emit one OTLP span for a named event with optional attributes. */
export default (
	Name: string,

	Properties: Properties = {},
): void => {

	if (!Emit || !__DEV__ || Pipe === "") return;

	const Attributes: Array<readonly [string, string]> = Object.entries(
		Properties,
	).map(([Key, Value]) => [Key, String(Value)] as const);

	const At = NowMs();

	CaptureSpan(Name, At, At, Attributes);
};
