/**
 * # Worker/Source/Worker/CSS/Load.ts: installs `window._LOAD_CSS_WORKER` to load stylesheets through the service worker
 *
 * @module Worker/CSS/Load
 *
 * ## Contract
 *
 * - `window._LOAD_CSS_WORKER(CSS)`: appends `<link rel="stylesheet" type="text/css">` whose href is `CSS` with `Skip=Intercept` added (`?` or `&` depending on an existing query) so the service worker serves it.
 * - `MUST NOT` add a duplicate link: returns early when a `link[href="<href>"]` already exists.
 * - Removes the link when it fails to load (`onerror`); a DOM error is logged and swallowed.
 *
 * ## Limits
 *
 * - Does not report load completion or failure to the caller; there is no callback or returned promise.
 * - Does not remove stylesheets once loaded.
 * - Requires a browser window with `document.head` and `document.querySelector`.
 */

declare global {

	interface Window {
		/** Loads the given CSS URL as a stylesheet, routed through the service worker with `Skip=Intercept`. */
		_LOAD_CSS_WORKER: (CSS: string) => void;
	}
}

declare const __DEV__: boolean;

declare const __INCREMENT__: string;

/** Build increment used as the log prefix. */
const INCREMENT = __INCREMENT__ ?? "Initial";

/** Development-only `console.log` wrapper; a no-op when `__DEV__` is false. */
const Log = __DEV__
	? (..._Message: unknown[]) => {

			console.log(`[Load CSS ${INCREMENT}]`, ..._Message);
		}

	: () => {};

/** Development-only `console.error` wrapper; a no-op when `__DEV__` is false. */
const ErrorLog = __DEV__
	? (..._Message: unknown[]) => {

			console.error(`[Load CSS ${INCREMENT}]`, ..._Message);
		}

	: () => {};

window._LOAD_CSS_WORKER = (_CSS: string): void => {

	__DEV__ && Log(`Received request to load: ${_CSS}`);

	const CSS = _CSS + (_CSS.includes("?") ? "&" : "?") + "Skip=Intercept";

	const Selector = `link[href="${CSS.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"]`;

	try {
		if (document.querySelector(Selector)) {
			__DEV__ && Log(`Stylesheet already loaded: ${CSS}`);

			return;
		}

		const Link = document.createElement("link");

		Link.rel = "stylesheet";

		Link.type = "text/css";

		Link.href = CSS;

		Link.onerror = (Event) => {
			__DEV__ && ErrorLog(`Failed to load stylesheet: ${CSS}`, Event);

			Link.remove();
		};

		Link.onload = () => {
			__DEV__ && Log(`Successfully loaded stylesheet: ${CSS}`);
		};

		document.head.appendChild(Link);
	} catch (_Error) {
		__DEV__ && ErrorLog(`Error loading ${CSS}:`, _Error);
	}
};

__DEV__ && Log("Initialized and _LOAD_CSS_WORKER attached to window.");

export default {};
