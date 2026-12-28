/**
 * # Worker/Source/Worker.ts: service worker that caches the workbench shell and its assets
 *
 * @module Worker
 *
 * ## Contract
 *
 * - `install`: opens `Core-${INCREMENT}`, adds `CORE_PRECACHE` (empty) and calls `skipWaiting()`.
 * - `activate`: deletes every cache not named in `CACHE` (`Core-*`, `Asset-*`), claims clients, and posts `{ Version: "New" }` to each window client only when `CurrentClientVersion !== INCREMENT`.
 * - `fetch`: ignores the worker script itself and non-GET requests; navigations are network-first with a `Core-*` cache fallback and a `503` text response when both fail; `Skip=Intercept` requests are cache-first in `Asset-*`; `/Static/Application/*.css` is answered with a cached empty JS module that calls `window._LOAD_CSS_WORKER`; other `/Static/Application/*` requests are cache-first.
 * - `message`: ignores any message whose origin is neither `self.location.origin` nor `BASE_REMOTE`.
 * - `BASE_REMOTE` is the `BASE_REMOTE` query parameter of the worker URL, else the worker origin; it is used for logging and message-origin checks.
 * - `MUST NOT` throw from a fetch handler: cache failures warn and fall back to the network response or a `5xx` response.
 * - `__DEV__` gates every `Log`/`WarnLog`/`ErrorLog` call and the telemetry bridge; when false they are no-ops and the bridge is never imported.
 *
 * ## Limits
 *
 * - Does not precache any core asset: `CORE_PRECACHE` is empty because the pre-bundle `/Worker/*.js` paths no longer exist on disk under Vite/Astro.
 * - Navigation cache writes run inside `Event.waitUntil` and are not awaited before the response is returned.
 * - `CurrentClientVersion` lives in the worker instance, so the first activation after a worker start always notifies clients.
 * - Stores nothing outside Cache Storage; no IndexedDB or other persistence.
 */

/** Service worker global; typed for `clients`, `skipWaiting` and `registration`. */
declare var self: ServiceWorkerGlobalScope;

/** Build-time define; true in development builds. */
declare const __DEV__: boolean;

/** Build-time define naming the current worker build. */
declare const __INCREMENT__: string;

/** Build increment used in cache names and log prefixes. */
const INCREMENT = __INCREMENT__ ?? "Initial";

/** Increment of the last version that notified clients; compared on activation to prevent a refresh loop. */
let CurrentClientVersion: string | null = null;

/** Name of the cache holding navigations and the workbench shell for this increment. */
const CACHE_CORE = `Core-${INCREMENT}`;

/** Name of the cache holding on-demand assets for this increment. */
const CACHE_ASSET = `Asset-${INCREMENT}`;

/** Every cache this worker owns; activation deletes any other cache. */
const CACHE = [CACHE_CORE, CACHE_ASSET];

/**
 * Precache list for the core cache; empty by design.
 *
 * `/Application` is the SW scope itself - the workbench is reached via
 * SPA fallback, no need to precache an explicit asset for it. The other
 * three entries are pre-bundle paths; under Vite/Astro the `Worker/*.js`
 * scripts are inlined into a single hashed `_astro/WorkerBundleImports.
 * astro_*.js` chunk and the standalone `/Worker/*.js` URLs no longer
 * exist on disk. Keeping them in `cache.addAll(...)` made every install
 * emit `[Worker] Core Precaching failed: TypeError: Failed to fetch`
 * AND polluted Mountain.log with three SPA-fallback DEBUG triplets per
 * boot. Drop the list - the runtime fetch handler caches assets on
 * demand.
 */
const CORE_PRECACHE: ReadonlyArray<string> = [];

/** Origin navigations are fetched from: the `BASE_REMOTE` query parameter of the worker URL, else the worker origin. */
const BASE_REMOTE =
	new URLSearchParams(self.location.search).get("BASE_REMOTE") ||
	self.location.origin;

/** Pathname of this worker script, resolved once at module evaluation. */
const SCRIPT_PATH = new URL(self.location.href).pathname;

/** Development-only `console.log` wrapper; a no-op when `__DEV__` is false. */
const Log = __DEV__
	? (..._Message: unknown[]) => {

			console.log(
				`[Worker ${INCREMENT}]`,

				`(Remote: ${BASE_REMOTE})`,

				..._Message,
			);
		}

	: () => {};

/** Development-only `console.error` wrapper; a no-op when `__DEV__` is false. */
const ErrorLog = __DEV__
	? (..._Message: unknown[]) => {

			console.error(
				`[Worker ${INCREMENT}]`,

				`(Remote: ${BASE_REMOTE})`,

				..._Message,
			);
		}

	: () => {};

/** Development-only `console.warn` wrapper; a no-op when `__DEV__` is false. */
const WarnLog = __DEV__
	? (..._Message: unknown[]) => {

			console.warn(
				`[Worker ${INCREMENT}]`,

				`(Remote: ${BASE_REMOTE})`,

				..._Message,
			);
		}

	: () => {};

/** Lazy-loaded telemetry bridge; only imported when `__DEV__` is true so the production bundle drops it. */
let WorkerTelemetry: typeof import("./Telemetry/Bridge.js") | undefined;

if (__DEV__) {

	void import("./Telemetry/Bridge.js")
		.then((Module) => {
			WorkerTelemetry = Module;

			Module.Initialize();
		})
		.catch(() => {});
}

self.addEventListener("install", (Event) => {
	__DEV__ && Log(`Installing version ${INCREMENT}...`);

	__DEV__ &&
		WorkerTelemetry?.CaptureEvent("land:worker:install", {
			increment: INCREMENT,
		});

	Event.waitUntil(
		Promise.all([
			caches
				.open(CACHE_CORE)
				.then((cache) => {
					__DEV__ && Log(`Precaching Core Assets:`, CORE_PRECACHE);

					return cache.addAll(CORE_PRECACHE);
				})
				.catch(
					// eslint-disable-next-line no-unused-expressions
					(_Error) =>
						// eslint-disable-next-line no-unused-expressions
						__DEV__ && ErrorLog("Core Precaching failed:", _Error),
				),
		]).then(() => {
			__DEV__ && Log("Precaching complete. Activating immediately.");

			return self.skipWaiting();
		}),
	);
});

self.addEventListener("activate", (Event) => {
	__DEV__ && Log(`Activating version ${INCREMENT}...`);

	__DEV__ &&
		WorkerTelemetry?.CaptureEvent("land:worker:activate", {
			increment: INCREMENT,
		});

	Event.waitUntil(
		Promise.all([
			caches
				.keys()
				.then((Cache) =>
					Promise.all(
						Cache.map((Cache) => {
							if (!CACHE.includes(Cache)) {
								__DEV__ && Log(`Deleting old cache: ${Cache}`);

								return caches.delete(Cache);
							}

							return Promise.resolve();
						}),
					),
				)
				.catch((err) => {
					__DEV__ &&
						ErrorLog(
							"Cache cleanup failed during activation:",

							err,
						);

					return Promise.resolve();
				}),

			self.clients
				.claim()
				.then(() => {
					__DEV__ && Log("Clients claimed successfully.");
				})
				.catch((err) => {
					__DEV__ && ErrorLog("self.clients.claim() failed:", err);

					return Promise.resolve();
				}),
		])
			.then(async () => {
				__DEV__ &&
					Log(
						`Version ${INCREMENT} activated and controlling clients.`,
					);

				// Only notify clients if this is actually a new version
				const IsNewVersion = CurrentClientVersion !== INCREMENT;

				if (IsNewVersion) {
					__DEV__ &&
						Log(
							`New version detected (${CurrentClientVersion} -> ${INCREMENT}). Notifying clients.`,
						);

					CurrentClientVersion = INCREMENT;

					return (
						await self.clients.matchAll({
							type: "window",
						})
					).forEach((Client) => {
						__DEV__ &&
							Log(
								`Sending New Version message to client ${Client.id}`,
							);

						Client.postMessage({ Version: "New" });
					});
				} else {
					__DEV__ &&
						Log(
							`Same version (${INCREMENT}), skipping client notification to prevent refresh loop.`,
						);
				}
			})
			.catch(
				// eslint-disable-next-line no-unused-expressions
				(_Error) =>
					// eslint-disable-next-line no-unused-expressions
					__DEV__ && ErrorLog(`Activation failed overall:`, _Error),
			),
	);
});

self.addEventListener("fetch", (Event) => {
	const Request = Event.request;

	// Non-GET requests are never served by the worker; reject them before
	// paying for URL parsing or the dev-only logging payload.
	if (Request.method !== "GET") {
		__DEV__ &&
			Log(`Ignoring non-GET request: ${Request.method} ${Request.url}`);

		return;
	}

	const _URL = new URL(Request.url);

	const Path = _URL.pathname;

	const Client = Event.clientId;

	__DEV__ &&
		Log(`Fetch event for: ${Path}`, {
			Destination: Request.destination,

			Method: Request.method,

			Origin: _URL.origin,

			Scope: self.registration.scope,

			URL: Request.url,
		});

	if (_URL.origin === self.origin && Path === SCRIPT_PATH) {
		__DEV__ && Log("Ignoring fetch for SW script itself:", Path);

		return;
	}

	if (Request.mode === "navigate") {
		__DEV__ && Log(`Handling navigation request (Network-First): ${Path}`);

		Event.respondWith(
			(async () => {
				try {
					const _Response = await fetch(Request);

					if (_Response && _Response.ok) {
						__DEV__ &&
							Log(
								`Navigation request fetched from network: ${Path}`,
							);

						// Keep the service worker alive until the cache write settles,
						// but hand the network response back immediately so navigation
						// is never delayed by a slow or failing put. This is the same
						// waitUntil-inside-respondWith pattern used for on-demand caching.
						Event.waitUntil(
							(async () => {
								if (typeof caches === "undefined") {
									// caches API unavailable: warn visibly, degrade to
									// the already-fetched network response (no throw).
									console.warn(
										`[Worker ${INCREMENT}] Navigation cache put skipped: caches API unavailable for ${Request.url} (cache ${CACHE_CORE}).`,
									);

									return;
								}

								try {
									await (
										await caches.open(CACHE_CORE)
									).put(Request, _Response.clone());
								} catch (_Error) {
									// Missing/closed cache, quota error or a rejected
									// put must warn and degrade, never throw from the
									// worker. The network response is still returned.
									console.warn(
										`[Worker ${INCREMENT}] Navigation cache put failed for ${Request.url} in cache ${CACHE_CORE}; serving the network response anyway.`,

										_Error,
									);
								}
							})(),
						);

						return _Response;
					}

					__DEV__ &&
						WarnLog(
							`Navigation network fetch failed or returned error (${_Response.status}): ${Path}. Trying cache...`,
						);
				} catch (_Error) {
					__DEV__ &&
						WarnLog(
							`Navigation network fetch failed entirely: ${Path}. Trying cache...`,

							_Error,
						);
				}

				let _Response: Response | undefined;

				try {
					_Response = await (
						await caches.open(CACHE_CORE)
					).match(Request);
				} catch (_Error) {
					__DEV__ &&
						ErrorLog(
							`Navigation cache lookup failed for ${Path}:`,

							_Error,
						);
				}

				if (_Response) {
					__DEV__ &&
						Log(`Serving navigation request from cache: ${Path}`);

					return _Response;
				}

				__DEV__ &&
					ErrorLog(
						`Navigation request failed on network and cache: ${Path}`,
					);

				return new Response(
					"Network error: You appear to be offline and the page is not cached.",

					{
						headers: { "Content-Type": "text/plain" },

						status: 503,

						statusText: "Service Unavailable",
					},
				);
			})(),
		);

		return;
	}

	if (_URL.searchParams.get("Skip") === "Intercept") {
		__DEV__ && Log(`Handling request with Skip=Intercept: ${Path}`);

		Event.respondWith(
			caches
				.open(CACHE_ASSET)
				.then(async (Load) => {
					const Cache = await Load.match(Request);

					if (Cache) {
						__DEV__ && Log(`Cache hit for Skip=Intercept: ${Path}`);

						return Cache;
					}

					__DEV__ &&
						Log(`Cache miss for Skip=Intercept, fetching: ${Path}`);

					try {
						const _Response = await fetch(Request);

						if (_Response && _Response.ok) {
							__DEV__ &&
								Log(
									`Caching successful network response for Skip=Intercept: ${Path}`,
								);

							await Load.put(Request, _Response.clone());
						} else if (_Response) {
							__DEV__ &&
								WarnLog(
									`Network fetch failed for Skip=Intercept ${Path} Status: ${_Response.status}`,
								);
						} else {
							__DEV__ &&
								ErrorLog(
									`Network fetch failed entirely for Skip=Intercept ${Path}`,
								);
						}

						return _Response;
					} catch (_Error) {
						__DEV__ &&
							ErrorLog(
								`Network error fetching Skip=Intercept ${Path}:`,

								_Error,
							);

						return new Response(`Failed to fetch ${Path}`, {
							status: 500,
						});
					}
				})
				.catch((_Error) => {
					__DEV__ &&
						ErrorLog(
							`Error handling Skip=Intercept request for ${Path}:`,

							_Error,
						);

					return fetch(Request).catch((_FetchError) => {
						__DEV__ &&
							ErrorLog(
								`Network fallback failed for Skip=Intercept ${Path}:`,

								_FetchError,
							);

						return new Response(`Failed to fetch ${Path}`, {
							status: 503,
						});
					});
				}),
		);

		return;
	}

	if (Path.startsWith("/Static/Application/") && Path.endsWith(".css")) {
		__DEV__ &&
			Log(`Intercepting Application CSS request as JS Module: ${Path}`);

		Event.respondWith(
			caches
				.open(CACHE_ASSET)
				.then(async (Cache) => {
					const __Response = await Cache.match(Request);

					if (__Response) {
						__DEV__ &&
							Log(
								`Returning cached empty JS module for CSS request: ${Path}`,
							);

						return __Response;
					}

					__DEV__ &&
						Log(
							`CSS not cached as JS module. Notifying client ${Client} for ${Request.url}`,
						);

					__DEV__ &&
						Log(
							`Creating/caching empty JS module response for CSS request: ${Path}`,
						);

					const _Response = new Response(
						`window._LOAD_CSS_WORKER('${Path}'); export default {};`,

						{
							headers: {
								"Content-Type":
									"application/javascript; charset=utf-8",
							},

							status: 200,
						},
					);

					await Cache.put(Request, _Response.clone());

					return _Response;
				})
				.catch((_Error) => {
					__DEV__ &&
						ErrorLog(
							`Error during CSS-as-JS interception for ${Path}:`,

							_Error,
						);

					return new Response(
						`// Error intercepting CSS as JS ${Path}`,

						{
							headers: {
								"Content-Type": "application/javascript",
							},

							status: 500,
						},
					);
				}),
		);

		return;
	}

	if (Path.startsWith("/Static/Application/")) {
		__DEV__ &&
			Log(`Handling Application asset request (Cache-First): ${Path}`);

		Event.respondWith(
			caches
				.open(CACHE_ASSET)
				.then(async (cache) => {
					const Cache = await cache.match(Request);

					if (Cache) {
						__DEV__ &&
							Log(
								`Serving Application asset from cache: ${Path}`,
							);

						return Cache;
					}

					__DEV__ &&
						Log(`Fetching Application asset from network: ${Path}`);

					try {
						const _Response = await fetch(Request);

						if (_Response && _Response.ok) {
							__DEV__ &&
								Log(
									`Caching successful network response for Application asset: ${Path}`,
								);

							await cache.put(Request, _Response.clone());
						} else if (!_Response) {
							__DEV__ &&
								ErrorLog(
									`Network fetch failed for Application asset ${Path} (no response)`,
								);
						} else {
							__DEV__ &&
								WarnLog(
									`Network fetch failed for Application asset ${Path} with status: ${_Response.status}`,
								);
						}

						return (
							_Response ||
							new Response(
								`Failed to fetch asset ${Path} (no response)`,

								{ status: 504 },
							)
						);
					} catch (_Error) {
						__DEV__ &&
							ErrorLog(
								`Network fetch failed for Application asset ${Path}:`,

								_Error,
							);

						return new Response(
							`Failed to fetch asset ${Path} while offline`,

							{ status: 503 },
						);
					}
				})
				.catch((_Error) => {
					__DEV__ &&
						ErrorLog(
							`Error accessing asset cache for ${Path}:`,

							_Error,
						);

					return fetch(Request).catch((_FetchError) => {
						__DEV__ &&
							ErrorLog(
								`Network fallback failed for Application asset ${Path}:`,

								_FetchError,
							);

						return new Response(
							`Failed to fetch asset ${Path} while offline`,

							{ status: 503 },
						);
					});
				}),
		);

		return;
	}

	__DEV__ &&
		WarnLog(
			`Request not handled by specific strategies: ${Path}. Letting browser handle.`,
		);
});

self.addEventListener("message", (Event) => {
	if (Event.origin !== self.location.origin && Event.origin !== BASE_REMOTE) {
		__DEV__ &&
			WarnLog(
				`Received message from untrusted origin: ${Event.origin}`,

				Event.data,
			);

		return;
	}

	__DEV__ && Log(`Received message from client:`, Event.data);
});

/** No module exports; the event handlers are registered on `self` as a side effect. */
export default {};
