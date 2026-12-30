/**
 * # Worker/Source/Telemetry/Bridge/Initialize.ts: emit the worker session-start span
 *
 * @module Worker/Telemetry/Bridge/Initialize
 *
 * ## Contract
 *
 * - Default export `() -> void`: emits `land:worker:session:start` with `scope` set to `self.location.pathname` or `"unknown"`.
 *
 * ## Limits
 *
 * - Does not register an error listener; it only captures the session-start span.
 */

import CaptureEvent from "./CaptureEvent.js";

/** Emit the worker session-start span with the current pathname or `unknown`. */
export default (): void => {

	CaptureEvent("land:worker:session:start", {
		scope:
			typeof self !== "undefined" &&
			(self as { location?: Location }).location
				? (self as { location: Location }).location.pathname
				: "unknown",
	});
};
