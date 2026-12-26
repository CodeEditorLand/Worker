<table>
	<tr>
		<td>
			<a href="https://GitHub.Com/CodeEditorLand/Worker" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/last-commit/CodeEditorLand/Worker?label=Update&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/last-commit/CodeEditorLand/Worker?label=Update&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/last-commit/CodeEditorLand/Worker?label=Update&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Update" title="Update" />
				</picture>
			</a>
			<br />
			<a href="https://GitHub.Com/CodeEditorLand/Worker" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/issues/CodeEditorLand/Worker?label=Issue&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/issues/CodeEditorLand/Worker?label=Issue&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/issues/CodeEditorLand/Worker?label=Issue&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Issue" title="Issue" />
				</picture>
			</a>
		</td>
		<td>
			<a href="https://github.com/CodeEditorLand/Worker" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/stars/CodeEditorLand/Worker?style=flat&label=Star&logo=github&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/stars/CodeEditorLand/Worker?style=flat&label=Star&logo=github&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/stars/CodeEditorLand/Worker?style=flat&label=Star&logo=github&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Star" title="Star" />
				</picture>
			</a>
			<br />
			<a href="https://GitHub.Com/CodeEditorLand/Worker" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/downloads/CodeEditorLand/Worker/total?label=Download&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/downloads/CodeEditorLand/Worker/total?label=Download&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/downloads/CodeEditorLand/Worker/total?label=Download&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Download" title="Download" />
				</picture>
			</a>
		</td>
	</tr>
</table>

# [**Worker**][Worker] 🍩

**Plane / Owner** - Product plane, owner [`Worker`][Worker] 🍩: the service
worker runtime for [`Land`][Land] 🏞️; it caches navigations and
`/Static/Application/*` assets, intercepts CSS module imports, and reads no
`Research/Keys`, driver crates or `Research/` artifacts; boundary audited by
`Maintain::Boundary` (`MaintainBoundary` / `ElementBoundary` gates) and
`Test/Boundary.test.ts`.

The `Service Worker` for [`Land`][Land] 🏞️ - asset caching, offline support, and
dynamic CSS loading 🍩

> **A workbench served over HTTP loses its shell the moment the network drops,
> re-downloads every static asset on each boot, and cannot `import` a stylesheet
> from a `JavaScript` module without breaking module resolution. A service
> worker can fix all three - provided it registers at the scope that actually
> controls the page and never lets a cache write delay a navigation.**

_"Cache-first for assets, network-first for navigation, and a two-pass shim so a
CSS import resolves as `JavaScript` while the real stylesheet still arrives as
`text/css`."_

[![License: CC0-1.0](https://img.shields.io/badge/License-CC0_1.0-lightgrey.svg)](https://github.com/CodeEditorLand/Worker/tree/Current/LICENSE)
[![NPM Version](https://img.shields.io/npm/v/@codeeditorland/worker.svg)](https://www.npmjs.com/package/@codeeditorland/worker)
[![Service Worker](https://img.shields.io/badge/Service_Worker-API-blue.svg)](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)

---

## Table of Contents 📑

1. [Overview](#overview)
2. [Key Features](#key-features)
3. [Dynamic CSS Loading](#dynamic-css-loading)
4. [Caching Strategies](#caching-strategies)
5. [Core Architecture Principles](#core-architecture-principles)
6. [System Architecture](#system-architecture)
7. [Key Components](#key-components)
8. [Project Structure](#project-structure)
9. [In the Land Project](#in-the-land-project)
10. [Getting Started](#getting-started)
11. [Security](#security)
12. [Compatibility](#compatibility)
13. [API Reference](#api-reference)
14. [Related Documentation](#related-documentation)
15. [License](#license)
16. [Changelog](#changelog)
17. [Funding & Acknowledgements](#funding--acknowledgements)

---

## Overview 📋

[**Worker**][Worker] 🍩 is the `Service Worker` of the [**Land**][Land] 🏞️ Code
Editor. It runs in its own thread, outlives the page, and does four jobs:

- **Cache the shell** - navigation requests are network-first into
  `Core-<INCREMENT>`; the network response is handed back immediately and the
  cache write is deferred through `Event.waitUntil`.
- **Cache the assets** - `/Static/Application/*` is cache-first into
  `Asset-<INCREMENT>`, with cache names tagged by the build increment
  (`Core-<INCREMENT>`, `Asset-<INCREMENT>`) so a new deployment cuts over
  cleanly.
- **Resolve CSS imports** - a request for `/Static/Application/*.css` is
  answered with a `JavaScript` module calling `window._LOAD_CSS_WORKER`; the
  real stylesheet is fetched on a second pass carrying `?Skip=Intercept`.
- **Register safely** - scope `/`, one-reload guard, `updatefound`-based update
  detection, and a `Trusted Types` `WorkerApplication` policy for the script
  URL.

Everything that is not one of those paths - non-`GET` requests, the worker
script itself, and unknown URLs - passes through untouched.

Worker keeps the browser-based Land workbench fast and resilient. The shell
opens from cache when the network is down, static assets load from cache, and
stylesheet imports work from `JavaScript` modules. A new deployment switches to
its own cache cleanly.

**[Worker][Worker] 🍩 is engineered to:**

- **Never delay a navigation.** The `Core-<INCREMENT>` put runs inside
  `Event.waitUntil` after the response is returned; a slow or failing cache
  degrades to the network response instead of blocking the paint.
- **Degrade, never throw.** A missing `caches` API, a quota error or a rejected
  put warns and falls back; every listener catches its own failures.
- **Treat the increment as the version.** Activation deletes every cache that is
  not in `CACHE`, claims clients, and posts `{ Version: "New" }` when the
  increment differs from the last notified version.
- **Keep telemetry out of production.** `Source/Telemetry/Bridge.ts` is
  lazy-imported under `__DEV__` and dropped from the production bundle by
  tree-shaking.
- **Make the policy fail closed.** When `Trusted Types` is enforced, the
  registration URL goes through `WorkerApplication.createScriptURL`; a missing
  policy fails registration instead of falling back to a raw string.

---

## Key Features 💧

- **`Core` Cache (`Core-<INCREMENT>`).**

    Network-first strategy for navigation requests under the `/` scope. It falls
    back to cache when the network is unavailable, and answers a plain-text
    `503` when neither succeeds. The install-time precache list
    (`CORE_PRECACHE`) is intentionally empty: the workbench is reached through
    the navigation handler (SPA fallback at the scope root) and assets are
    cached on demand by the fetch handler. `Source/Worker.ts` names this cache
    `CACHE_CORE` (`Core-<INCREMENT>`).

- **`Asset` Cache (`Asset-<INCREMENT>`).**

    Cache-first strategy for static resources under `/Static/Application/*`.
    Stores `JavaScript`, CSS, images, fonts, and the dynamically produced
    `JavaScript` shims for CSS imports. The cache name is tied to the build
    increment. Cache lifetime is tied to the increment: activation deletes every
    cache not in `CACHE`, with no size- or age-based eviction.

- **Dynamic CSS Loading Pipeline.**

    Two-pass interception transforms `import './styles.css'` into a
    `<link rel="stylesheet">` tag without infinite loops. Pass 1 answers
    `/Static/Application/*.css` with a `JavaScript` shim calling
    `window._LOAD_CSS_WORKER`. Pass 2 sees `?Skip=Intercept` and serves the real
    CSS cache-first from `Asset-<INCREMENT>`.

- **Trusted Types Integration.**

    CSP-compatible `Trusted Types` enforcement through a dedicated
    `WorkerApplication` policy. `Service Worker` script URLs are validated
    against `^\/[^\\:/][^\\:]*\.(js|mjs)(\?.*)?$` before being passed to
    `navigator.serviceWorker.register`, preventing DOM XSS via an injected
    worker path. The policy is created by `Source/Worker/Policy.ts` and stored
    at `window._POLICY_WORKER.WorkerApplication`.

- **Scope `/` Registration.**

    `Source/Worker/Register.ts` registers at `scope: "/"` with `type: "module"`.
    The entry document is served at `/`, so the scope covers the page that
    registers the worker; a scope below `/` cannot control the workbench's
    requests.

- **Update Detection and Reload Guard.**

    `WorkerRegistered` marks the session as registered, `WorkerReload` in
    `sessionStorage` guards against a reload loop, and updates are detected
    through the `updatefound` event rather than the resolved value of
    `registration.update()` (which always resolves to the registration).
    `CheckForUpdate` runs once per page load and refuses to run concurrently.

- **Increment-Aware Cache Keys.**

    `Core-<INCREMENT>` and `Asset-<INCREMENT>` enable clean cut-over on new
    deployments. Activation deletes every other cache and `self.clients.claim()`
    takes control of open pages.

- **Message Origin Guard.**

    The `message` handler accepts only messages whose origin is
    `self.location.origin` or `BASE_REMOTE`; any other origin is ignored.

- **Dev-Only Telemetry Bridge.**

    `OTLP` telemetry (`/v1/traces`) from inside the `Service Worker` context. It
    uses the `fetch` API directly (no `Node.js` HTTP, no CDN-loaded SDKs -
    service workers cannot load scripts post-install) with `Capture`, `Emit` and
    `Pipe` read once from `import.meta.env`. `Source/Worker.ts` lazy-imports
    `Source/Telemetry/Bridge.ts` only when `__DEV__` is true; production bundles
    drop the bridge and `CaptureEvent` and `CaptureSpan` are no-ops. The code
    defaults `Capture` and `Emit` to enabled unless literally `"false"`; Land's
    `.env.Land.Telemetry` overlay sets both false, so telemetry stays off unless
    explicitly opted in. No analytics or tracking.

```mermaid
graph TB
    ROOT["Worker"]:::main --> CORE["Core-&lt;INCREMENT&gt;<br/>network-first"]:::cache
    ROOT --> ASSET["Asset-&lt;INCREMENT&gt;<br/>cache-first"]:::cache
    ROOT --> CSS["Dynamic CSS<br/>two-pass pipeline"]:::worker
    ROOT --> TT["Trusted Types<br/>WorkerApplication"]:::sec
    ROOT --> REG["Register<br/>scope / + updatefound"]:::worker
    ROOT --> MSG["Message handler<br/>origin guard"]:::worker
    ROOT --> TEL["OTLP<br/>dev-only telemetry"]:::worker
    ROOT --> INC["Increment-aware<br/>cache keys"]:::cache
    classDef main fill:#f0d0ff,stroke:#9b59b6,stroke-width:2px,color:#2c0050;
    classDef worker fill:#cce8ff,stroke:#2980b9,stroke-width:2px,color:#003050;
    classDef cache fill:#d4f5d4,stroke:#27ae60,stroke-width:1px,color:#0a3a0a;
    classDef sec fill:#ffe0c0,stroke:#d35400,stroke-width:1px,color:#4a2000;
```

---

## Dynamic CSS Loading 🔬

This worker implements a two-pass strategy to handle dynamic CSS imports from
`JavaScript` modules (e.g., `import './some-styles.css';`) located under
`/Static/Application/`.

### The Workflow 🗺️

1. **Initial JS Import** - A JS module attempts to `import` a CSS file under
   `/Static/Application/`.
2. **Service Worker Intercept #1** - The `fetch` listener intercepts the
   request. Because the path matches `/Static/Application/*.css` and lacks
   `?Skip=Intercept`, the CSS handling logic runs.
3. **Service Worker Responds with JS** - The worker responds with a dynamically
   produced `JavaScript` module:
    ```javascript
    window._LOAD_CSS_WORKER("/Static/Application/CodeEditorLand/component.css");
    export default {};
    ```
    This JS response is cached in `Asset-<INCREMENT>` using the original CSS URL
    as the key.
4. **Browser Executes JS** - The browser executes the module.
   `export default {}` satisfies the `import` statement.
5. **Client Function Call** - `window._LOAD_CSS_WORKER` is called (defined in
   `Source/Worker/CSS/Load.ts`).
6. **Client Modifies URL & Creates `<link>`** - The function appends
   `?Skip=Intercept` to the CSS URL (or `&Skip=Intercept` when a query is
   already present), skips the request when a matching `link[href]` already
   exists, and creates a `<link rel="stylesheet" type="text/css">` in `<head>`.
   A failed load removes the link.
7. **Browser Fetches CSS** - The browser initiates a second fetch with
   `?Skip=Intercept`.
8. **Service Worker Intercept #2** - The worker detects `?Skip=Intercept`,
   bypasses JS shim production, and serves the actual CSS cache-first from
   `Asset-<INCREMENT>`, writing a successful network response back to
   `Asset-<INCREMENT>`.
9. **Browser Applies Styles** - The browser receives and applies the real CSS
   (`Content-Type: text/css`).

This two-step fetch, distinguished by `?Skip=Intercept`, lets the initial
`JavaScript` import resolve quickly while triggering the standard browser
mechanism for loading actual CSS without infinite interception loops.

```mermaid
sequenceDiagram
    participant App as Main app
    participant SW as Worker
    participant Cache as Asset-&lt;INCREMENT&gt;
    participant DOM as Browser DOM
    App->>SW: import CSS module
    alt URL lacks ?Skip=Intercept
        SW->>Cache: store JS shim under CSS URL
        SW-->>App: JS module with _LOAD_CSS_WORKER
        App->>DOM: create link with ?Skip=Intercept
    else URL has ?Skip=Intercept
        SW->>Cache: match real CSS
        SW-->>DOM: serve text/css
    end
```

### HTML Integration Example 🔌

```html
<!DOCTYPE html>
<html lang="en">
	<head>
		<!-- Load the CSS Loader script EARLY -->
		<script src="/Worker/CSS/Load.js" type="module"></script>

		<!-- Set the path to the Service Worker file -->
		<script>
			window._WORKER = "/Worker.js";
		</script>

		<!-- Create the Trusted Types policy, then register the Service Worker -->
		<script src="/Worker/Policy.js" type="module"></script>
		<script src="/Worker/Register.js" type="module"></script>
	</head>

	<body>
		<!-- Load main application script LAST -->
		<script src="/scripts/main-app.js" type="module"></script>
	</body>
</html>
```

`window._WORKER` defaults to `/Worker.js` when it is not a string. `Policy.js`
must run before `Register.js`: with `Trusted Types` enforced, registration
requires the `WorkerApplication` policy to exist. In `Bundle=true` profiles,
[`Sky`][Sky] 🌌 imports `Target/Worker/CSS/Load.js`, `Target/Worker/Policy.js`
and `Target/Worker/Register.js` as package imports instead of loading the
`/Worker/*.js` scripts separately.

---

## Caching Strategies 📦

| Strategy            | Cache Name          | URL Pattern                                | Behavior                                                                                                     |
| ------------------- | ------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| **Network-First**   | `Core-<INCREMENT>`  | Navigation (`Request.mode === "navigate"`) | Fetch from network, return immediately, write to cache in `Event.waitUntil`. Fall back to cache, then `503`. |
| **Cache-First**     | `Asset-<INCREMENT>` | `/Static/Application/*` (CSS, JS, images)  | Serve from cache if available, fetch and cache if missing.                                                   |
| **CSS Shim**        | `Asset-<INCREMENT>` | `/Static/Application/*.css`                | Answer with a JS module calling `_LOAD_CSS_WORKER`; cache the shim under the CSS URL.                        |
| **CSS Second Pass** | `Asset-<INCREMENT>` | any URL with `?Skip=Intercept`             | Cache-first for the real stylesheet; write back on a successful network fetch.                               |
| **Pass-Through**    | -                   | Non-`GET`, worker script, everything else  | No `respondWith`; the browser handles the request normally.                                                  |

Cache names include the build increment for clean cut-over: `Core-<INCREMENT>`
and `Asset-<INCREMENT>`. Activation deletes any cache not in `CACHE`.

```mermaid
graph LR
    REQ["Request"]:::client --> GATE{"GET and not<br/>the SW script?"}:::dec
    GATE -->|no| PASS["Pass-through<br/>no respondWith"]:::client
    GATE -->|yes| MODE{"Which path?"}:::dec
    MODE -->|navigate| CORE["Core-&lt;INCREMENT&gt;<br/>network-first"]:::cache
    MODE -->|Skip=Intercept| SKIP["Asset-&lt;INCREMENT&gt;<br/>cache-first"]:::cache
    MODE -->|*.css| SHIM["Asset-&lt;INCREMENT&gt;<br/>JS shim for CSS import"]:::cache
    MODE -->|/Static/Application/*| ASSET["Asset-&lt;INCREMENT&gt;<br/>cache-first"]:::cache
    CORE --> OFF["Cache fallback<br/>then 503"]:::cache
    classDef client fill:#cce8ff,stroke:#2980b9,stroke-width:2px,color:#003050;
    classDef dec fill:#fff0c0,stroke:#d4a017,stroke-width:2px,color:#4a3400;
    classDef cache fill:#d4f5d4,stroke:#27ae60,stroke-width:1px,color:#0a3a0a;
```

---

## Core Architecture Principles 🏗️

| Principle                    | Description                                                                                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The Scope Is the Page**    | The entry document is served at `/`, so the worker registers at `/`. The scope must cover the page for the worker to control it and intercept the workbench's requests. |
| **Never Delay a Navigation** | The network response is returned before the cache write; the `Core-<INCREMENT>` put runs inside `Event.waitUntil`, so a slow or failing cache never blocks the paint.   |
| **Cache Names Are Versions** | `Core-<INCREMENT>` and `Asset-<INCREMENT>`; activation deletes every cache not in `CACHE`, claims clients, and posts `{ Version: "New" }` when the increment changed.   |
| **Degrade, Never Throw**     | A missing `caches` API, a quota error or a rejected put warns and serves the network response; each listener catches its own failures.                                  |
| **Two Passes, No Loop**      | CSS imports are answered by a `JavaScript` shim; only `?Skip=Intercept` returns `text/css`.                                                                             |
| **Telemetry Is Dev-Only**    | `Source/Telemetry/Bridge.ts` is lazy-imported under `__DEV__`; production bundles tree-shake the module out and the exported helpers become no-ops.                     |

---

## System Architecture 🏗️

```mermaid
graph TB
    subgraph PAGE["Sky workbench page"]
        POLICY["Source/Worker/Policy.ts - WorkerApplication"]
        REGISTER["Source/Worker/Register.ts - scope /"]
        LOAD["Source/Worker/CSS/Load.ts - _LOAD_CSS_WORKER"]
        APP["Application modules"]
    end

    subgraph SW["Service Worker"]
        ENTRY["Source/Worker.ts"]
        INSTALL["install - Core-&lt;INCREMENT&gt;, CORE_PRECACHE (empty), skipWaiting"]
        ACTIVATE["activate - delete caches not in CACHE, clients.claim, post New"]
        FETCH["fetch - route by path"]
        MESSAGE["message - origin guard"]
        TEL["Source/Telemetry/Bridge.ts - __DEV__ only"]
    end

    subgraph STORE["Cache Storage"]
        CORE["Core-&lt;INCREMENT&gt;"]
        ASSET["Asset-&lt;INCREMENT&gt;"]
    end

    subgraph REMOTE["Remote"]
        NET["Network - BASE_REMOTE"]
        OTLP["OTLP /v1/traces"]
    end

    APP --> REGISTER
    POLICY --> REGISTER
    REGISTER -->|"register(scope: /)"| ENTRY
    ENTRY --> INSTALL
    ENTRY --> ACTIVATE
    ENTRY --> FETCH
    ENTRY --> MESSAGE
    APP -->|"import *.css"| FETCH
    FETCH -->|navigate| CORE
    FETCH -->|"*.css"| ASSET
    FETCH -->|"/Static/Application/*"| ASSET
    FETCH -->|"network fallback"| NET
    FETCH -->|"JS shim"| LOAD
    LOAD -->|"?Skip=Intercept"| FETCH
    ENTRY --> TEL
    TEL --> OTLP

    classDef page fill:#e0f0ff,stroke:#2471a3,stroke-width:1px,color:#001030;
    classDef sw fill:#f0d0ff,stroke:#9b59b6,stroke-width:1px,color:#2c0050;
    classDef store fill:#d4f5d4,stroke:#27ae60,stroke-width:1px,color:#0a3a0a;
    classDef remote fill:#ebebeb,stroke:#888,stroke-width:1px,stroke-dasharray:5 5,color:#333;
```

**Connection paths:**

| Path                                 | Protocol / Mechanism                                                           | Use Case                                        |
| ------------------------------------ | ------------------------------------------------------------------------------ | ----------------------------------------------- |
| Page 📄 → `Register`                  | `navigator.serviceWorker.register(URL, { scope: "/", type: "module" })`        | Install and activate the worker                 |
| `Register` 🍩 → `Policy`              | `window._POLICY_WORKER.WorkerApplication.createScriptURL(Path)`                | `createScriptURL` allowlist for the worker path |
| [`Worker`][Worker] 🍩 → Network       | `fetch(Request)`                                                               | Navigation and cache misses                     |
| [`Worker`][Worker] 🍩 → Cache Storage | `caches.open(Core-<INCREMENT> / Asset-<INCREMENT>)`                            | Read and write responses                        |
| [`Worker`][Worker] 🍩 → Clients       | `Client.postMessage({ Version: "New" })`                                       | Tell open pages the increment changed           |
| `Clients` 📨 → [`Worker`][Worker] 🍩   | `message` event; origin checked against `self.location.origin` / `BASE_REMOTE` | Accepted messages are logged in development     |
| `Load.ts` 🔌 → [`Worker`][Worker] 🍩   | `fetch` with `?Skip=Intercept`                                                 | Second pass that returns the real stylesheet    |
| [`Worker`][Worker] 🍩 → OTLP          | `fetch` to `<Pipe>/v1/traces`                                                  | Dev-only telemetry                              |

---

## Key Components 🧩

| Component               | Path                                        | Description                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Worker Entry            | `Source/Worker.ts`                          | `install`, `activate`, `fetch` and `message` handlers; `CACHE_CORE`/`CACHE_ASSET` (`Core-<INCREMENT>`/`Asset-<INCREMENT>`); `CORE_PRECACHE` (empty); `BASE_REMOTE`; `__DEV__`-gated logging; lazy telemetry import. |
| Register                | `Source/Worker/Register.ts`                 | Registers at `scope: "/"` with `type: "module"`; `WorkerRegistered`; `WorkerReload` reload guard; `updatefound`-based update check; policy lookup; HTTP(S)-origin guard.                                            |
| Policy                  | `Source/Worker/Policy.ts`                   | Creates the `WorkerApplication` `Trusted Types` policy at `window._POLICY_WORKER.WorkerApplication`; `createScriptURL` accepts only root-relative `.js`/`.mjs` paths (see [Security](#security)).                   |
| Policy Shape            | `Source/Worker/Policy/WorkerApplication.ts` | Type-only policy shape (`name`, `createScriptURL`).                                                                                                                                                                 |
| CSS Loader              | `Source/Worker/CSS/Load.ts`                 | `window._LOAD_CSS_WORKER`: appends `?Skip=Intercept`/`&Skip=Intercept`, dedupes by `link[href]`, creates the `<link>` and removes it on error.                                                                      |
| Telemetry Bridge        | `Source/Telemetry/Bridge.ts`                | Barrel re-exporting `CaptureEvent`, `CaptureSpan`, `Initialize` and `TraceIdentifier`; OTLP `/v1/traces`.                                                                                                           |
| Telemetry Configuration | `Source/Telemetry/Bridge/Configuration.ts`  | Reads `Capture`, `Emit` and `Pipe` once at module load; `Capture`/`Emit` enabled unless literally `"false"`.                                                                                                        |
| Export                  | `Source/Export.ts`                          | Export dialect and payload contracts.                                                                                                                                                                               |
| Build Scripts           | `Source/prepublishOnly.sh`, `Source/Run.sh` | `Rest Compile --Input Source --Output Target`; `Run.sh` delegates to `prepublishOnly.sh`.                                                                                                                           |
| Tests                   | `Test/*.test.ts`, `vitest.config.ts`        | Vitest suite with `__DEV__=false` and `__INCREMENT__="test"`.                                                                                                                                                       |

---

## Project Structure 🗺️

```text
Worker/
├── Documentation/
│   ├── GitHub/                     # README.md, Architecture.md, DeepDive.md
│   └── Rust/
├── Source/
│   ├── Export.ts                   # Export dialect and payload contracts
│   ├── Telemetry/
│   │   ├── Bridge.ts               # OTLP bridge barrel
│   │   └── Bridge/
│   │       ├── CaptureEvent.ts
│   │       ├── CaptureSpan.ts
│   │       ├── Configuration.ts
│   │       ├── Initialize.ts
│   │       ├── NowMs.ts
│   │       ├── RandomHex.ts
│   │       └── TraceIdentifier.ts
│   ├── Worker/
│   │   ├── CSS/Load.ts
│   │   ├── Policy.ts
│   │   ├── Policy/WorkerApplication.ts
│   │   └── Register.ts
│   ├── Worker.ts                   # Service worker entry
│   ├── Run.sh                      # Dev loop delegating to prepublishOnly.sh
│   └── prepublishOnly.sh           # Rest Compile Source -> Target
├── Test/                           # Worker, Register, Load, Policy, Telemetry, Telemetry.Dev and Boundary suites
├── vitest.config.ts
├── tsconfig.json
├── tsconfig.check.json
├── tsconfig.base.json
└── package.json
```

---

## In the Land Project 🔌

[**Worker**][Worker] 🍩 is the `Service Worker` of the [**Land**][Land] 🏞️ Code
Editor. [**Sky**][Sky] 🌌 registers it from the workbench page, it intercepts
same-origin fetches, and it serves the application shell, the
`/Static/Application/*` assets and the CSS-as-`JavaScript` shims the workbench
imports.

[**Worker**][Worker] 🍩 sits alongside [**Sky**][Sky] 🌌 (the workbench UI that
registers it and loads its client scripts), [**Wind**][Wind] 🍃 (the renderer
`IPC` service layer), [**Rest**][Rest] ⛱️ (the compiler that produces `Target/`
and the `/Static/Application/*` tree), [**Common**][Common] 🧑🏻‍🏭 (the shared
foundation) and [**Mountain**][Mountain] ⛰️ (the main process serving the
application origin).

### Integration 🔗

| Consumer                    | How [Worker][Worker] 🍩 is Used                                                                                                                                                                |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [**Sky**][Sky] 🌌            | Registers the worker from `window._WORKER` (default `/Worker.js`), loads the CSS loader, policy and registration scripts in that order, and allows the `WorkerApplication` policy in its CSP. |
| [**Wind**][Wind] 🍃          | Renderer `IPC` service layer; reads assets from the `/Static/Application/*` tree that Worker caches.                                                                                          |
| [**Mountain**][Mountain] ⛰️ | Serves the application origin and the navigation responses reached through `BASE_REMOTE`.                                                                                                     |
| [**Rest**][Rest] ⛱️         | Compiles the worker entry with `Rest Compile`; `prepublishOnly.sh` compiles `Source/` to `Target/` and folds `__DEV__`/`__INCREMENT__`.                                                       |
| **Tauri** ⚙️                | Hosts the WebView where the page and the worker run; `BASE_REMOTE` is a query parameter or `self.location.origin`.                                                                            |

---

## Getting Started 🚀

### Prerequisites 📦

- **Node.js** and the workspace package manager (`pnpm`)
- A page served at `/` that registers the worker (the scope must cover the page)
- `window._WORKER` set to the worker script path (defaults to `/Worker.js`)

### Build 📦

```bash
cd Element/Worker
pnpm install
pnpm run prepublishOnly
```

### Test 🧪

```bash
cd Element/Worker

# Vitest suite (Test/**/*.test.ts)
pnpm run test

# Type-check against tsconfig.check.json
pnpm run type-check
```

`vitest.config.ts` bakes `__DEV__=false` and `__INCREMENT__="test"`, so the
suite exercises the production shape of the telemetry bridge. The suite covers
`Test/Worker.test.ts`, `Test/Register.test.ts`, `Test/Load.test.ts`,
`Test/Policy.test.ts`, `Test/Telemetry.test.ts`, `Test/Telemetry.Dev.test.ts`
and `Test/Boundary.test.ts`.

### Available Scripts 💻

| Script                    | Description                                                       |
| ------------------------- | ----------------------------------------------------------------- |
| `pnpm run prepublishOnly` | Production build: `Rest Compile` from `Source/` to `Target/`      |
| `pnpm run Run`            | Dev loop: `Source/Run.sh` delegates to `Source/prepublishOnly.sh` |
| `pnpm run test`           | `vitest --run` over `Test/**/*.test.ts`                           |
| `pnpm run type-check`     | `tsc --noEmit -p tsconfig.check.json`                             |

### Build Constants ⚙️

`__DEV__` and `__INCREMENT__` are folded by `Rest Compile` from the
`Common::Build::Dev` and `Common::Build::Increment` providers;
[Worker][Worker] 🍩's scripts do not pass `--Define` flags. `BASE_REMOTE` is
resolved at runtime in `Source/Worker.ts`:

| Constant        | Source                                                                                                                                                                                     | Description                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `__DEV__`       | Folded by `Rest Compile` from `Common::Build::Dev` (`true` in development builds, `false` in production)                                                                                   | Toggle verbose logging and the telemetry import            |
| `__INCREMENT__` | Folded by `Rest Compile` from `Common::Build::Increment` (`PRODUCTION-`/`DEVELOPMENT-` prefix plus the supplied `Increment`, else `Unversioned` or a unix-ms fallback; `"test"` in vitest) | Cache key suffix for cut-over                              |
| `BASE_REMOTE`   | Runtime: `BASE_REMOTE` query parameter of the worker URL or `self.location.origin`                                                                                                         | Remote base URL used for logging and message-origin checks |

Telemetry is additionally shaped by `import.meta.env` keys read once at module
load in `Source/Telemetry/Bridge/Configuration.ts`:

| Key       | Default                  | Role                                                            |
| --------- | ------------------------ | --------------------------------------------------------------- |
| `Capture` | enabled unless `"false"` | Master telemetry switch; `Capture=false` stops OTLP everywhere  |
| `Emit`    | enabled unless `"false"` | `OTLP` span toggle (requires `Capture`)                         |
| `Pipe`    | `http://127.0.0.1:4318`  | `OTLP`/HTTP collector base URL; an empty value disables sending |

The code defaults `Capture` and `Emit` to enabled unless the value is literally
`"false"`, while Land's shared `.env.Land.Telemetry` overlay sets both false
(the overlay also carries the shared `Pipe`, `Trace` and `Record` keys), so
telemetry stays off unless explicitly opted in. Sending also requires `__DEV__`;
release builds ship with no telemetry.

### Key Dependencies 🧩

| Package                | Version   | Purpose                                                 |
| ---------------------- | --------- | ------------------------------------------------------- |
| `@codeeditorland/rest` | `0.0.1`   | `Rest Compile` compiler and shared build pipeline       |
| `@types/serviceworker` | `0.0.211` | `ServiceWorkerGlobalScope` type definitions             |
| `@types/trusted-types` | `2.0.7`   | `TrustedTypePolicyFactory` and `TrustedScriptURL` types |
| `ulid`                 | `3.0.2`   | Declared devDependency; not imported by `Source/`       |
| `vitest`               | `5.1.2`   | Test runner                                             |

`package.json` declares no runtime dependencies.

---

## Security 🔒

- **The registration URL is allowlisted.** When `Trusted Types` is enforced,
  `Source/Worker/Register.ts` passes `window._WORKER` through
  `WorkerApplication.createScriptURL`, which accepts only a root-relative
  `.js`/`.mjs` path matching `^\/[^\\:/][^\\:]*\.(js|mjs)(\?.*)?$` - no scheme,
  no colon, no protocol-relative URL. The policy checks path shape only; it does
  not normalize `..` segments.
- **The policy fails closed.** If `Trusted Types` is present but the
  `WorkerApplication` policy is missing, `Register.ts` logs the error and does
  not register; there is no plain-string fallback. The plain-string path is
  taken only when the browser does not expose `Trusted Types`.
- **The scope is explicit.** Registration requests `scope: "/"` with
  `type: "module"`, and the worker is registered only through the
  `WorkerApplication` policy when `Trusted Types` is present.
- **Non-`GET` and self-requests are ignored.** The `fetch` handler returns
  without `respondWith` for anything that is not `GET` and for the worker
  script's own URL.
- **Message origins are checked.** The `message` handler ignores any message
  whose origin is neither `self.location.origin` nor `BASE_REMOTE`.
- **No third-party interception.** Only navigations, `/Static/Application/*` and
  `?Skip=Intercept` requests are handled; every other request passes through
  untouched.
- **Telemetry is dev-only and opt-in.** `Source/Telemetry/Bridge.ts` is
  lazy-imported under `__DEV__`, honours `Capture` as a master kill switch plus
  the `Emit` toggle, and is dropped from the production bundle by tree-shaking.
  Land's `.env.Land.Telemetry` overlay sets `Capture=false` and `Emit=false`.
- **Report a vulnerability** through the
  [Security Policy](https://github.com/CodeEditorLand/Worker/security/policy).

---

## Compatibility 🔌

[Worker][Worker] 🍩 is designed to be compatible with:

| Target                      | Integration                                                                                                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [**Sky**][Sky] 🌌            | Registers the worker from `window._WORKER`, loads the CSS loader, policy and registration scripts in that order, and allows the `WorkerApplication` policy in its CSP. |
| [**Wind**][Wind] 🍃          | Renderer `IPC` service layer; reads assets from the `/Static/Application/*` tree that Worker caches.                                                                   |
| [**Mountain**][Mountain] ⛰️ | Serves the application origin reached through `BASE_REMOTE`.                                                                                                           |
| [**Rest**][Rest] ⛱️         | Compiles `Source/` to `Target/` with `Rest Compile` and folds `__DEV__`/`__INCREMENT__`.                                                                               |
| **Tauri** ⚙️                | Hosts the WebView; `BASE_REMOTE` falls back to `self.location.origin`.                                                                                                 |
| **Browsers** 🧭              | Requires the `Service Worker`, `Cache Storage` and (optionally) `Trusted Types` APIs.                                                                                  |

---

## API Reference 📖

- [Worker Documentation](https://github.com/CodeEditorLand/Worker/tree/Current/Documentation/GitHub/README.md) -
  complete documentation index
- [Architecture](https://github.com/CodeEditorLand/Worker/tree/Current/Documentation/GitHub/Architecture.md) -
  registration, caching and the CSS pipeline
- [Deep Dive](https://github.com/CodeEditorLand/Worker/tree/Current/Documentation/GitHub/DeepDive.md) -
  cache strategies and update flow

---

## Related Documentation 📖

- [Land Documentation](https://github.com/CodeEditorLand/Land/tree/Current/Documentation/GitHub/README.md) -
  complete documentation index
- [CHANGELOG](https://github.com/CodeEditorLand/Worker/tree/Current/CHANGELOG.md) -
  version history
- [**Sky**][Sky] 🌌 - workbench UI layer -
  [GitHub](https://github.com/CodeEditorLand/Sky)
- [**Wind**][Wind] 🍃 - renderer `IPC` service layer -
  [GitHub](https://github.com/CodeEditorLand/Wind)
- [**Rest**][Rest] ⛱️ - bundler and server build pipeline -
  [GitHub](https://github.com/CodeEditorLand/Rest)
- [**Common**][Common] 🧑🏻‍🏭 - shared abstract foundation -
  [GitHub](https://github.com/CodeEditorLand/Common)
- [**Mountain**][Mountain] ⛰️ - main application process -
  [GitHub](https://github.com/CodeEditorLand/Mountain)

---

## License ⚖️

This project is released into the public domain under the **Creative Commons CC0
Universal** license. You are free to use, modify, distribute, and build upon
this work for any purpose, without any restrictions. For the full legal text,
see the
[`LICENSE`](https://github.com/CodeEditorLand/Worker/tree/Current/LICENSE) file.

---

## Changelog 📜

Stay updated with our progress! See
[`CHANGELOG.md`](https://github.com/CodeEditorLand/Worker/tree/Current/CHANGELOG.md)
for a history of changes.

---

## Funding & Acknowledgements 🙏🏻

[**Land**][Land] 🏞️ is proud to be an open-source endeavor. Our journey is
significantly supported by the organizations and projects that believe in the
future of open-source software.

This project is funded through
[NGI0 Commons Fund](https://NLnet.NL/commonsfund), a fund established by
[NLnet](https://NLnet.NL) with financial support from the European Commission's
[Next Generation Internet](https://ngi.eu) program. Learn more at the
[NLnet project page](https://NLnet.NL/project/Land).

<table>
	<thead>
		<tr>
			<th align="left">
				<strong>
					Land
				</strong>
			</th>
			<th align="left">
				<strong>
					PlayForm
				</strong>
			</th>
			<th align="left">
				<strong>
					NLnet
				</strong>
			</th>
			<th align="left">
				<strong>
					NGI0 Commons Fund
				</strong>
			</th>
		</tr>
	</thead>
	<tbody>
		<tr>
			<td align="left" valign="middle">
				<a href="https://editor.land">
					<img width="60" src="https://raw.githubusercontent.com/CodeEditorLand/Asset/refs/heads/Current/Logo/Land.svg" alt="Land" />
				</a>
			</td>
			<td align="left" valign="middle">
				<a href="https://PlayForm.Cloud">
					<img width="76" src="https://raw.githubusercontent.com/PlayForm/Asset/refs/heads/Current/Logo/PlayForm.svg" alt="PlayForm" />
				</a>
			</td>
			<td align="left" valign="middle">
				<a href="https://NLnet.NL">
					<img width="240" src="https://NLnet.NL/logo/banner.svg" alt="NLnet" />
				</a>
			</td>
			<td align="left" valign="middle">
				<a href="https://NLnet.NL/commonsfund">
					<img width="240" src="https://NLnet.NL/image/logos/NGI0CommonsFund_tag_black_mono.svg" alt="NGI0 Commons Fund" />
				</a>
			</td>
		</tr>
	</tbody>
</table>

---

**Project Maintainers:** Source Open
([Source/Open@Editor.Land](mailto:Source/Open@Editor.Land)) |
[GitHub Repository](https://github.com/CodeEditorLand/Worker) |
[Report an Issue](https://github.com/CodeEditorLand/Worker/issues)

---

## Reference Links 🔗

[Air]: https://GitHub.Com/CodeEditorLand/Air
[Cache]: https://GitHub.Com/CodeEditorLand/Cache
[Cocoon]: https://GitHub.Com/CodeEditorLand/Cocoon
[Common]: https://GitHub.Com/CodeEditorLand/Common
[Echo]: https://GitHub.Com/CodeEditorLand/Echo
[Editor]: https://GitHub.Com/DependencyCodeEditorLand/Editor
[Exchange]: https://GitHub.Com/CodeEditorLand/Exchange
[Grove]: https://GitHub.Com/CodeEditorLand/Grove
[Land]: https://GitHub.Com/CodeEditorLand/Land
[Maintain]: https://GitHub.Com/CodeEditorLand/Maintain
[Mist]: https://GitHub.Com/CodeEditorLand/Mist
[Mountain]: https://GitHub.Com/CodeEditorLand/Mountain
[Rest]: https://GitHub.Com/CodeEditorLand/Rest
[SideCar]: https://GitHub.Com/CodeEditorLand/SideCar
[Sky]: https://GitHub.Com/CodeEditorLand/Sky
[Vine]: https://GitHub.Com/CodeEditorLand/Vine
[Water]: https://GitHub.Com/CodeEditorLand/Water
[Wind]: https://GitHub.Com/CodeEditorLand/Wind
[Worker]: https://GitHub.Com/CodeEditorLand/Worker
