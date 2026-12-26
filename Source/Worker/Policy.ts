/**
 * # Worker/Source/Worker/Policy.ts: creates the `WorkerApplication` Trusted Types policy for the service worker script URL
 *
 * @module Worker/Policy
 *
 * ## Contract
 *
 * - `WorkerApplication`: policy shape with `name` and `createScriptURL(input)`, declared in `Policy/WorkerApplication.ts`.
 * - IIFE: when `window.trustedTypes.createPolicy` exists, creates policy `"WorkerApplication"` and stores it at `window._POLICY_WORKER.WorkerApplication`.
 * - `createScriptURL` accepts only root-relative paths matching `^\/[^\\:/][^\\:]*\.(js|mjs)(\?.*)?$` with no `.` or `..` path segment and returns them unchanged; rejects anything else by throwing `TypeError`.
 * - `MUST` run before `Register.ts` reads `window._POLICY_WORKER.WorkerApplication`.
 * - Skips creation with a warning when Trusted Types is unavailable; a policy that already exists is detected from the `"already exists"` `TypeError` message and adopted through `trustedTypes.getPolicy("WorkerApplication")` when the factory exposes it, otherwise warned about, never rethrown.
 *
 * ## Limits
 *
 * - Creates only a `createScriptURL` policy; no `createHTML` or `createScript`.
 * - Rejects `.` and `..` path segments; a query string is not inspected for traversal.
 * - Adoption relies on `trustedTypes.getPolicy`; when the factory lacks it the existing policy is only warned about and remains unavailable to `Register.ts`.
 */

import type { TrustedTypePolicyFactory } from "trusted-types";

import type WorkerApplication from "./Policy/WorkerApplication.js";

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
							// A root-relative script must not climb out of its
							// directory: `/../evil.js` or `/a/../evil.js` match the
							// extension regex but are not the requested script path.
							const PathPart =
								typeof Input === "string"
									? (Input.split(/[?#]/, 1)[0] ?? "")
									: "";

							const HasTraversal = PathPart.split("/").some(
								(Segment) =>
									Segment === "." || Segment === "..",
							);

							if (
								Input &&
								!HasTraversal &&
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
				// A policy created elsewhere (for example by an earlier bundle
				// evaluation) cannot be re-created; adopt the registered policy
				// so `Register.ts` still has a Trusted Types handle.
				const Factory = window.trustedTypes as unknown as {
					getPolicy?: (Name: string) => WorkerApplication | null;
				};

				const Adopted =
					typeof Factory.getPolicy === "function"
						? Factory.getPolicy("WorkerApplication")
						: null;

				if (Adopted) {
					window._POLICY_WORKER.WorkerApplication = Adopted;

					__DEV__ &&
						Log("Adopted existing policy 'WorkerApplication'.");
				} else {
					__DEV__ &&
						WarnLog(
							"Policy 'WorkerApplication' already existed but could not be adopted. Ensure Policy.js runs only once and before other scripts using it.",
						);
				}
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
