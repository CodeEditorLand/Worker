/**
 * # Worker/Source/Telemetry/Bridge.ts: service-worker OTLP capture bridge barrel
 *
 * @module Worker/Telemetry/Bridge
 *
 * ## Contract
 *
 * - Re-exports the default leaves `CaptureEvent`, `CaptureSpan`, `Initialize` and `TraceIdentifier` from `./Bridge/`.
 * - `CaptureEvent(Name, Properties?) -> void`: emits a zero-duration OTLP span named `Name` with `Properties` stringified as attributes.
 * - `CaptureSpan(Name, StartMs, EndMs, Attributes?) -> void`: POSTs one `resourceSpans` payload (shared Common `OTLP` builder) to `<Pipe>/v1/traces` with millisecond-to-nanosecond timestamps; status `2` when `Name` contains `error`, else `1`.
 * - `Initialize() -> void`: emits `land:worker:session:start` with `scope` set to `self.location.pathname` or `"unknown"`.
 * - `TraceIdentifier() -> string`: caches one 32-hex-character trace ID per worker from `crypto.getRandomValues`, minted through the shared Common `NewTraceIdentifier` helper.
 * - `MUST NOT` send when `__DEV__` is false, when `Capture` or `Emit` is the string `"false"`, or when `Pipe` is empty (mechanism: early return in `CaptureEvent`/`CaptureSpan`).
 * - Configuration MUST come from `import.meta.env` parsed through the shared Common `TelemetryConfiguration` helper with `EnabledByDefaultPolicy` (`Pipe` defaults to Common `DefaultPipe`, `Capture`/`Emit` true, only literal `"false"` disables); it is read once at module load by `Bridge/Configuration.ts`.
 *
 * ## Limits
 *
 * - Barrel only; definitions live in `Source/Telemetry/Bridge/*.ts`.
 * - Does not retry, batch, or report failures; `fetch` promises are discarded.
 * - `Initialize` does not register an error listener; it only captures the session-start span.
 * - Flags are read once at module load and compared only against the literal `"false"`; `0` or `off` count as enabled.
 * - An empty `Pipe` disables sending; `Pipe` is otherwise not validated and is used as-is with a trailing slash trimmed.
 */

export { default as CaptureEvent } from "./Bridge/CaptureEvent.js";

export { default as CaptureSpan } from "./Bridge/CaptureSpan.js";

export { default as Initialize } from "./Bridge/Initialize.js";

export { default as TraceIdentifier } from "./Bridge/TraceIdentifier.js";
