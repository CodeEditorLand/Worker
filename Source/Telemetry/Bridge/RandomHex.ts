/**
 * # Worker/Source/Telemetry/Bridge/RandomHex.ts: lowercase random hex bytes
 *
 * @module Worker/Telemetry/Bridge/RandomHex
 *
 * ## Contract
 *
 * - Default export `(Bytes) -> string`: generates `Bytes` random bytes as lowercase hex via `crypto.getRandomValues`.
 *
 * ## Limits
 *
 * - Uses the global `crypto`; no fallback when it is absent.
 */

/** Generate `Bytes` random bytes as lowercase hex via `crypto.getRandomValues`. */
export default (Bytes: number): string => {

	const Buf = new Uint8Array(Bytes);

	crypto.getRandomValues(Buf);

	return Array.from(Buf, (B) => B.toString(16).padStart(2, "0")).join("");
};
