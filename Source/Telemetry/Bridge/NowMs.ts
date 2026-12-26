/**
 * # Worker/Source/Telemetry/Bridge/NowMs.ts: current wall-clock milliseconds
 *
 * @module Worker/Telemetry/Bridge/NowMs
 *
 * ## Contract
 *
 * - Default export `() -> number`: `performance.now()` when available, else `Date.now()`.
 *
 * ## Limits
 *
 * - Returns a relative performance timestamp when available, not epoch time.
 */

/** Current wall-clock time in milliseconds for a span timestamp. */
export default (): number =>
	typeof performance !== "undefined" && typeof performance.now === "function"
		? performance.now()

		: Date.now();
