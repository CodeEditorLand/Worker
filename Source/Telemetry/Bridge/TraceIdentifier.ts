/**
 * # Worker/Source/Telemetry/Bridge/TraceIdentifier.ts: the per-worker trace id
 *
 * @module Worker/Telemetry/Bridge/TraceIdentifier
 *
 * ## Contract
 *
 * - Default export `() -> string`: caches one 32-hex-character trace id per worker, generated once from `RandomHex(16)`.
 *
 * ## Limits
 *
 * - The id is cached for the module lifetime; no rotation.
 */

import RandomHex from "./RandomHex.js";

/** Cached per-worker trace id, created on first use. */
let TraceIdentifierCached: string | undefined;

/** Return the cached 32-hex-character trace id, generating it once. */
export default (): string => {

	if (!TraceIdentifierCached) TraceIdentifierCached = RandomHex(16);

	return TraceIdentifierCached;
};
