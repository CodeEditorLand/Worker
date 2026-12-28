/**
 * # Worker/Source/Worker/Policy/WorkerApplication.ts: the WorkerApplication Trusted Types policy shape
 *
 * @module Worker/Policy/WorkerApplication
 *
 * ## Contract
 *
 * - `Interface`: policy shape with `name` and `createScriptURL(input)`.
 * - `createScriptURL` accepts only root-relative paths matching `^\/[^\\:/][^\\:]*\.(js|mjs)(\?.*)?$` with no `.` or `..` path segment and returns them unchanged; rejects anything else by throwing `TypeError`.
 *
 * ## Limits
 *
 * - Type only; the runtime policy is created by `Policy.ts` and stored at `window._POLICY_WORKER.WorkerApplication`.
 */

import type { TrustedTypePolicy } from "trusted-types";

/** Trusted Types policy shape used to mint the service worker script URL. */
export default interface Interface extends Pick<TrustedTypePolicy, "name"> {

	/** Returns `input` when it is a root-relative `.js`/`.mjs` URL, otherwise throws `TypeError`. */
	createScriptURL(input: string, ...args: any[]): TrustedScriptURL;
}
