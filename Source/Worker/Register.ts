import type { TrustedTypePolicyFactory } from "trusted-types";

import type { WorkerApplication } from "../Worker/Policy.js";

declare global {

	interface Window {
		_WORKER: string;

		trustedTypes?: TrustedTypePolicyFactory;

		_POLICY_WORKER?: {
			WorkerApplication?: WorkerApplication;
		};
	}
}

declare const __DEV__: boolean;

declare const __INCREMENT__: string;

const INCREMENT = __INCREMENT__ ?? "Initial";

const Path = typeof window._WORKER === "string" ? window._WORKER : "/Worker.js";

// The scope must cover the page that registers the worker. The entry document
// is served at `/`, so a worker scoped to `/Application` never took control:
// `navigator.serviceWorker.controller` was null, nothing intercepted the
// workbench's requests, and the UI stayed blank. `/` also keeps the worker's
// existing behaviour of fetching navigations from BASE_REMOTE, which serves
// `index.html` at the root.
const Scope = "/";

const Reload = "WorkerReload";

const Log = __DEV__
	? (..._Message: unknown[]) => {

			console.log(`[Register ${INCREMENT}]`, ..._Message);
		}

	: () => {};

const ErrorLog = __DEV__
	? (..._Message: unknown[]) => {

			console.error(`[Register ${INCREMENT}]`, ..._Message);
		}

	: () => {};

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

	{
		const RegisteredKey = "WorkerRegistered";

		let UpdateCheckInFlight = false;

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
				sessionStorage.setItem(RegisteredKey, "true");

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

				if (sessionStorage.getItem(Reload)) {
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

				if (sessionStorage.getItem(Reload)) {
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
