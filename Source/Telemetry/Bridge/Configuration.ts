/**
 * # Worker/Source/Telemetry/Bridge/Configuration.ts: OTLP bridge environment configuration
 *
 * @module Worker/Telemetry/Bridge/Configuration
 *
 * ## Contract
 *
 * - Default export `() -> { Emit, Pipe }`: the bridge's module-load configuration.
 * - `Capture`/`Emit` are enabled unless literally `"false"`; `Pipe` defaults to `http://127.0.0.1:4318`.
 * - `MUST` read `import.meta.env` once at module load (mechanism: module-level constants).
 *
 * ## Limits
 *
 * - An empty `Pipe` disables sending; `Pipe` is otherwise not validated.
 */

/** `import.meta.env` when available, otherwise an empty environment. */
const ImportEnv =
	(typeof import.meta !== "undefined" &&
		(import.meta as unknown as Record<string, unknown>)["env"]) ||
	({} as Record<string, string | undefined>);

/** Read one environment key with a fallback; missing values use the fallback, empty values are preserved. */
const ReadEnv = (Key: string, Fallback: string): string =>
	((ImportEnv as Record<string, string | undefined>)[Key] as
		| string
		| undefined) ?? Fallback;

/** Master telemetry switch: false only when `Capture` is literally `"false"`. */
const TelemetryCaptureEnabled = ReadEnv("Capture", "true") !== "false";

/** OTLP span switch: capture enabled and `Emit` is not `"false"`. */
const Emit = TelemetryCaptureEnabled && ReadEnv("Emit", "true") !== "false";

/** OTLP HTTP collector base URL. */
const Pipe = ReadEnv("Pipe", "http://127.0.0.1:4318");

/** Returns the bridge's module-load configuration. */
export default (): { Emit: boolean; Pipe: string } => ({ Emit, Pipe });
