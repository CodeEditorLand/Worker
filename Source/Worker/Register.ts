/**
 * # Worker/Source/Worker/Register.ts: registers the service worker at scope `/` and handles the one-time reload
 *
 * @module Worker/Register
 *
 * ## Contract
 *
 * - Registers the script at `window._WORKER` (default `/Worker.js`) with `scope: "/"` and `type: "module"`, immediately when the DOM is ready or on `DOMContentLoaded` while it is loading.
 * - Uses `window._POLICY_WORKER.WorkerApplication.createScriptURL(Path)` when `window.trustedTypes` exists; throws when the policy is missing, which the outer `catch` logs and swallows.
 * - `MUST` set `sessionStorage.WorkerRegistered = "true"` only after `navigator.serviceWorker.ready` resolves.
 * - `CheckForUpdate` is invoked once per page load from `Control` and refuses to run concurrently (`UpdateCheckInFlight`); it attaches its `updatefound` listener before calling `Registration.update()`.
 * - `MUST NOT` reload more than once: when the page is neither initially nor newly controlled it sets `sessionStorage.WorkerReload`, then navigates to `/` or reloads; a second pass logs and continues without the worker.
 * - Refuses to run when `navigator.serviceWorker` is absent (warn and return).
 * - Refuses to register on non-HTTP(S) origins (`tauri://`, `file://`), where `serviceWorker.register()` rejects the script URL protocol; warns in dev and returns.
 * - Refuses to register inside a Tauri webview (`__TAURI_INTERNALS__` / `__TAURI__`), including the HTTP `LandDevURL` dev server: the desktop app's assets are local/embedded and a worker's CacheStorage serves stale modules after edits or upgrades. Any registration and CacheStorage entries left from an earlier build are unregistered and deleted before returning.
 *
 * ## Limits
 *
 * - Does not retry registration after a failure.
 * - Does not act on `updatefound`; the listener only logs and removes itself.
 * - Assumes `Policy.ts` has already created the `WorkerApplication` policy; it never creates one.
 * - Leaves `sessionStorage.WorkerRegistered` set even when the worker never takes control.
 * - Leaves `sessionStorage.WorkerReload` set when the worker never takes control so a later page load does not reload again.
 */

import type { TrustedTypePolicyFactory } from "trusted-types";

import type { WorkerApplication } from "../Worker/Policy.js";

declare global {
	interface Window {
		/** Path of the worker script to register; defaults to `/Worker.js` when absent. */
		_WORKER: string;

		/** Trusted Types factory when the browser exposes it. */
		trustedTypes?: TrustedTypePolicyFactory;

		/** Registry of worker policies created on this window. */
		_POLICY_WORKER?: {
			/** The `WorkerApplication` policy created by `Policy.ts`, when available. */
			WorkerApplication?: WorkerApplication;
		};
	}
}

declare const __DEV__: boolean;

declare const __INCREMENT__: string;

/** Build increment used as the log prefix. */
const INCREMENT = __INCREMENT__ ?? "Initial";

/** Worker script path: `window._WORKER` when it is a string, otherwise `/Worker.js`. */
const Path = typeof window._WORKER === "string" ? window._WORKER : "/Worker.js";

/**
 * Scope must cover the page that registers the worker. The entry document
 * is served at `/`, so a worker scoped to `/Application` never took control:
 * `navigator.serviceWorker.controller` was null, nothing intercepted the
 * workbench's requests, and the UI stayed blank. `/` also keeps the worker's
 * existing behaviour of fetching navigations from BASE_REMOTE, which serves
 * `index.html` at the root.
 */
const Scope = "/";

/** `sessionStorage` key marking that the one-time reload has already been attempted. */
const Reload = "WorkerReload";

/** Development-only `console.log` wrapper; a no-op when `__DEV__` is false. */
const Log = __DEV__
	? (..._Message: unknown[]) => {
			console.log(`[Register ${INCREMENT}]`, ..._Message);
		}
	: () => {};

/** Development-only `console.error` wrapper; a no-op when `__DEV__` is false. */
const ErrorLog = __DEV__
	? (..._Message: unknown[]) => {
			console.error(`[Register ${INCREMENT}]`, ..._Message);
		}
	: () => {};

/** Development-only `console.warn` wrapper; a no-op when `__DEV__` is false. */
const WarnLog = __DEV__
	? (..._Message: unknown[]) => {
			console.warn(`[Register ${INCREMENT}]`, ..._Message);
		}
	: () => {};

void ((): void => {
	if (!("serviceWorker" in navigator)) {
		__DEV__ && WarnLog("Service Worker API not supported.");

		return;
	}

	// Service Worker registration requires an HTTP(S) origin: the app shell
	// runs on `tauri://` (or `file://`), where `serviceWorker.register()` throws
	// because the script URL protocol is neither HTTP nor HTTPS. Skip the
	// registration there instead of logging a registration failure.
	if (location.protocol !== "http:" && location.protocol !== "https:") {
		__DEV__ &&
			WarnLog(
				`Service Worker registration skipped on ${location.protocol}`,
			);

		return;
	}

	// Tauri webviews (the desktop app, whether the bundled `tauri://` shell or
	// the HTTP `LandDevURL` dev server) already load local/embedded assets; a
	// service worker adds nothing and its CacheStorage serves stale modules
	// after edits or upgrades. Unregister any registration left from an
	// earlier build and drop its caches before returning.
	const Tauri = window as unknown as {
		__TAURI_INTERNALS__?: unknown;
		__TAURI__?: unknown;
	};

	if (Tauri.__TAURI_INTERNALS__ || Tauri.__TAURI__) {
		__DEV__ && WarnLog("Service Worker registration skipped in Tauri");

		void (async (): Promise<void> => {
			try {
				const Registrations =
					await navigator.serviceWorker.getRegistrations();

				await Promise.all(
					Registrations.map((Registration) =>
						Registration.unregister(),
					),
				);

				if (typeof caches !== "undefined") {
					const Keys = await caches.keys();

					await Promise.all(
						Keys.map((Key) => caches.delete(Key)),
					);
				}
			} catch (Error) {
				__DEV__ && WarnLog("Service Worker cleanup failed", Error);
			}
		})();

		return;
	}

	{
		let UpdateCheckInFlight = false;

		/** Runs one guarded `Registration.update()`, logs `updatefound` and swallows `update()` failures. */
		const CheckForUpdate = async (
			Registration: ServiceWorkerRegistration,
		): Promise<void> => {
			// Defensive: a missing registration cannot be checked.
			if (!Registration) {
				__DEV__ &&
					WarnLog("Update check skipped: no registration supplied.");

				return;
			}

			// Defensive: browsers without update() cannot force a re-fetch.
			if (typeof Registration.update !== "function") {
				__DEV__ &&
					WarnLog(
						"Update check skipped: update() is not supported here.",
					);

				return;
			}

			// Defensive: a check already in flight must not register a second
			// listener or issue a competing update() job.
			if (UpdateCheckInFlight) {
				__DEV__ && WarnLog("Update check already in flight; skipping.");

				return;
			}

			UpdateCheckInFlight = true;

			// `update()` resolves to the registration object itself, never to a
			// boolean, so its resolved value cannot indicate whether an update
			// exists. The browser signal for a real update is `updatefound`, fired
			// only when a new worker actually starts installing. Attach it before
			// forcing the re-fetch so the event cannot be missed.
			const OnUpdateFound = () => {
				__DEV__ && Log("Update found");

				Registration.removeEventListener("updatefound", OnUpdateFound);
			};

			Registration.addEventListener("updatefound", OnUpdateFound);

			try {
				await Registration.update();

				__DEV__ &&
					Log(
						"Service Worker update check finished (no update event yet).",
					);
			} catch (_Error) {
				__DEV__ &&
					WarnLog("Service Worker update check failed:", _Error);
			} finally {
				UpdateCheckInFlight = false;
			}
		};

		/** Registers the worker, awaits `ready`, marks the session and reloads once when the page stays uncontrolled. */
		const Control = async () => {
			const InitiallyControlled = !!navigator.serviceWorker.controller;

			__DEV__ &&
				Log(`Page controlled on script start: ${InitiallyControlled}`);

			try {
				__DEV__ &&
					Log(
						`Attempting to register Service Worker: ${Path} with scope: ${Scope}`,
					);

				let URL: string | TrustedScriptURL;

				if (window.trustedTypes) {
					__DEV__ &&
						Log(
							"TrustedTypes available. Attempting to use policy...",
						);

					try {
						const Policy = window._POLICY_WORKER?.WorkerApplication;

						__DEV__ && Log("Retrieved Policy:", Policy);

						if (!Policy) {
							ErrorLog(
								"Policy 'WorkerApplication' object NOT found in global namespace!",
							);

							throw new Error(
								"Required Trusted Types policy 'WorkerApplication' not found. Ensure Policy.js executes first and succeeds.",
							);
						}

						URL = Policy.createScriptURL(Path);

						__DEV__ &&
							Log(
								`Used existing policy 'WorkerApplication' to create TrustedScriptURL for: ${Path}`,
							);
					} catch (_Error) {
						__DEV__ &&
							ErrorLog(
								"Error using pre-existing 'WorkerApplication' policy or creating TrustedScriptURL:",

								_Error,
							);

						throw _Error;
					}
				} else {
					__DEV__ &&
						WarnLog(
							"Trusted Types not available/enforced. Using plain string for SW path (potentially unsafe).",
						);

					URL = Path;
				}

				const Registration = await navigator.serviceWorker.register(
					URL as unknown as URL,

					{
						scope: Scope,

						type: "module",
					},
				);

				__DEV__ &&
					Log(
						"Service Worker registration call finished successfully.",
					);

				__DEV__ && Log("Registered Scope:", Registration.scope);

				if (Registration.installing)
					__DEV__ && Log("Service Worker installing.");
				else if (Registration.waiting)
					__DEV__ && Log("Service Worker waiting.");
				else if (Registration.active)
					__DEV__ && Log("Service Worker active.");
				else
					__DEV__ &&
						Log("Service Worker state unknown after registration.");

				__DEV__ && Log("Waiting for navigator.serviceWorker.ready...");

				await navigator.serviceWorker.ready;

				__DEV__ && Log("navigator.serviceWorker.ready resolved.");

				const Controlled = !!navigator.serviceWorker.controller;

				__DEV__ &&
					Log(
						`Page controlled after registration + ready: ${Controlled}`,
					);

				// Always mark as registered once we have a working registration
				sessionStorage.setItem("WorkerRegistered", "true");

				// Periodically check for updates (once per session)
				const UpdateRegistration =
					await navigator.serviceWorker.getRegistration(Scope);

				if (UpdateRegistration) {
					// Handle the promise explicitly. CheckForUpdate swallows its
					// own failures, but guard against any unexpected throw so the
					// call at this site can never become an unhandled rejection.
					CheckForUpdate(UpdateRegistration).catch((_Error) => {
						__DEV__ &&
							WarnLog(
								"Unexpected error during update check:",

								_Error,
							);
					});
				} else {
					__DEV__ &&
						WarnLog(
							"Update check skipped: no registration found for scope.",
						);
				}

				if (!InitiallyControlled && !Controlled) {
					// Reload at most ONCE. With `Scope` at "/" the page is
					// always "in scope", so an unconditional reload is an
					// infinite loop whenever the worker fails to take
					// control: the page reloads, re-requests every asset,
					// still is not controlled, and reloads again. That
					// presents as 100% CPU with a flat heap and an endless
					// stream of asset requests, and the workbench never
					// mounts. One attempt, then continue without it.
					if (sessionStorage.getItem(Reload) === "true") {
						__DEV__ &&
							ErrorLog(
								"Service Worker did not take control after one reload; continuing without it.",
							);
					} else {
						sessionStorage.setItem(Reload, "true");

						if (!window.location.pathname.startsWith(Scope)) {
							__DEV__ &&
								Log(`Navigating into SW scope: ${Scope}`);

							window.location.replace(Scope);
						} else {
							__DEV__ &&
								Log(
									"Already in scope. Reloading for SW control.",
								);

							window.location.reload();
						}

						return;
					}
				}

				if (
					(Controlled || InitiallyControlled) &&
					sessionStorage.getItem(Reload)
				) {
					__DEV__ && Log(`Page controlled. Clearing reload flag.`);

					sessionStorage.removeItem(Reload);
				}

				if (Controlled) {
					__DEV__ && Log("Service Worker actively controlling.");
				} else if (InitiallyControlled) {
					__DEV__ && Log("Service Worker was already controlling.");
				}
			} catch (_Error) {
				__DEV__ &&
					ErrorLog(
						"Service Worker registration or ready failed:",

						_Error,
					);

				if (
					_Error instanceof TypeError &&
					(_Error.message.includes("TrustedScriptURL") ||
						_Error.message.includes("Trusted Type"))
				) {
					__DEV__ &&
						ErrorLog(
							"This failure might be due to a Trusted Types policy violation. Check policy definitions and CSP.",
						);
				}

				if (
					navigator.serviceWorker.controller &&
					sessionStorage.getItem(Reload)
				) {
					sessionStorage.removeItem(Reload);
				}
			}
		};

		// Kick off the registration at block scope - NOT from inside
		// `Control` itself. Previously this scheduler sat inside Control's
		// body, which meant nothing ever invoked Control the first time:
		// the bare block just declared Control and exited, leaving it
		// unreferenced. Tree-shakers correctly eliminated the whole
		// registration pathway from the bundle, leaving only the
		// "not supported" warning branch visible in the shipped JS.
		if (document.readyState === "loading") {
			__DEV__ && Log("DOM not ready, deferring SW registration.");

			document.addEventListener("DOMContentLoaded", Control);
		} else {
			__DEV__ && Log("DOM ready, running SW registration now.");

			Control();
		}
	}
})();

export default {};
