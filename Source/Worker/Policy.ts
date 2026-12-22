/**
 * # Worker/Source/Worker/Policy.ts: creates the `WorkerApplication` Trusted Types policy for the service worker script URL
 *
 * @module Worker/Policy
 *
 * ## Contract
 *
 * - `WorkerApplication`: policy shape with `name` and `createScriptURL(input)`.
 * - IIFE: when `window.trustedTypes.createPolicy` exists, creates policy `"WorkerApplication"` and stores it at `window._POLICY_WORKER.WorkerApplication`.
 * - `createScriptURL` accepts only root-relative paths matching `^\/[^\\:/][^\\:]*\.(js|mjs)(\?.*)?$` and returns them unchanged; rejects anything else by throwing `TypeError`.
 * - `MUST` run before `Register.ts` reads `window._POLICY_WORKER.WorkerApplication`.
 * - Skips creation with a warning when Trusted Types is unavailable; a policy that already exists is detected from the `"already exists"` `TypeError` message and warned, not rethrown.
 *
 * ## Limits
 *
 * - Creates only a `createScriptURL` policy; no `createHTML` or `createScript`.
 * - Accepts any root-relative `.js`/`.mjs` path, including `..` segments.
 * - Does not adopt or validate a policy created elsewhere; it only warns that one exists.
 */

import type {
	TrustedTypePolicy,
	TrustedTypePolicyFactory,
} from "trusted-types";

/** Trusted Types policy shape used to mint the service worker script URL. */
export interface WorkerApplication extends Pick<TrustedTypePolicy, "name"> {

	/** Returns `input` when it is a root-relative `.js`/`.mjs` URL, otherwise throws `TypeError`. */
	createScriptURL(input: string, ...args: any[]): TrustedScriptURL;
}

declare global {

	interface Window {
		/** Trusted Types factory when the browser exposes it. */
		trustedTypes?: TrustedTypePolicyFactory;

		/** Registry of worker policies created on this window. */
		_POLICY_WORKER?: {
			/** The `WorkerApplication` policy created by this module, when available. */
			WorkerApplication?: WorkerApplication;
		};
	}
}

declare const __DEV__: boolean;

declare const __INCREMENT__: string;

/** Build increment used as the log prefix. */
const INCREMENT = __INCREMENT__ ?? "Initial";

/** Development-only `console.log` wrapper; a no-op when `__DEV__` is false. */
const Log = __DEV__
	? (..._Message: unknown[]) => {

			console.log(`[Policy ${INCREMENT}]`, ..._Message);
		}

	: () => {};

/** Development-only `console.error` wrapper; a no-op when `__DEV__` is false. */
const ErrorLog = __DEV__
	? (..._Message: unknown[]) => {

			console.error(`[Policy ${INCREMENT}]`, ..._Message);
		}

	: () => {};

/** Development-only `console.warn` wrapper; a no-op when `__DEV__` is false. */
const WarnLog = __DEV__
	? (..._Message: unknown[]) => {

			console.warn(`[Policy ${INCREMENT}]`, ..._Message);
		}

	: () => {};

(() => {
	window._POLICY_WORKER = window._POLICY_WORKER || {};

	if (!window.trustedTypes || !window.trustedTypes.createPolicy) {
		__DEV__ &&
			WarnLog(
				"Trusted Types API not supported or policy creation unavailable.",
			);

		return;
	}

	if (!window._POLICY_WORKER.WorkerApplication) {
		try {
			window._POLICY_WORKER.WorkerApplication =
				window.trustedTypes.createPolicy(
					"WorkerApplication",

					{
						createScriptURL: (Input) => {
							if (
								Input &&
								/^\/[^\\:/][^\\:]*\.(js|mjs)(\?.*)?$/.test(
									Input,
								)
							) {
								__DEV__ &&
									Log(
										`Policy 'WorkerApplication' validating URL: ${Input}`,
									);

								return Input;
							}

							__DEV__ &&
								ErrorLog(
									`Policy 'WorkerApplication' rejected URL: ${Input}`,
								);

							throw new TypeError(
								`Invalid URL format for service worker script: ${Input}`,
							);
						},
					},
				);

			__DEV__ &&
				Log(
					"Policy 'WorkerApplication' created and stored successfully.",
				);
		} catch (_Error) {
			if (
				_Error instanceof TypeError &&
				_Error.message.includes("already exists")
			) {
				__DEV__ &&
					WarnLog(
						"Policy 'WorkerApplication' already existed. Ensure Policy.js runs only once and before other scripts using it.",
					);
			} else {
				__DEV__ &&
					ErrorLog(
						"Failed to create policy 'WorkerApplication':",

						_Error,
					);
			}
		}
	} else {
		__DEV__ && Log("Policy 'WorkerApplication' was already initialized.");
	}
})();

export default {};
