/**
 * # Worker/Source/Telemetry/Bridge/Configuration.ts: OTLP bridge environment configuration
 *
 * @module Worker/Telemetry/Bridge/Configuration
 *
 * ## Contract
 *
 * - Default export `() -> { Emit, Pipe }`: the bridge's module-load configuration.
 * - `Capture`/`Emit`/`Pipe` are parsed through the shared Common `TelemetryConfiguration` helper with `EnabledByDefaultPolicy`: Capture/Emit default true and only literal `"false"` disables; Pipe defaults to Common `DefaultPipe` when unset and an empty Pipe is preserved.
 * - `MUST` read `import.meta.env` once at module load (mechanism: module-level constants).
 *
 * ## Limits
 *
 * - An empty `Pipe` disables sending; `Pipe` is otherwise not validated.
 * - The host owns its `__DEV__` gate and module-load caching; the Common helper is pure and uncached.
 */

import {
	EnabledByDefaultPolicy,
	ResolveTelemetryConfiguration,
} from "@codeeditorland/common/Target/Function/TelemetryConfiguration.js";

/** `import.meta.env` when available, otherwise an empty environment. */
const ImportEnv = ((typeof import.meta !== "undefined" &&
	(import.meta as unknown as Record<string, unknown>)["env"]) ||
	{}) as Record<string, string | undefined>;

/** Resolve the bridge's module-load configuration once through the shared Common owner. */
const Resolved = ResolveTelemetryConfiguration(ImportEnv, EnabledByDefaultPolicy);

/** OTLP span switch: capture enabled and `Emit` is not `"false"`. */
const Emit = Resolved.Emit;

/** OTLP HTTP collector base URL from the shared Common default/fallback. */
const Pipe = Resolved.Pipe;

/** Returns the bridge's module-load configuration. */
export default (): { Emit: boolean; Pipe: string } => ({ Emit, Pipe });
