# **Worker**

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

The `Service Worker` for `Land` - asset caching, offline support, and dynamic
CSS loading 🍩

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

## Overview 📋

**Worker** is the `Service Worker` of the **Land** Code Editor. It runs in its
own thread, outlives the page, and does four jobs:

- **Cache the shell** - navigation requests are network-first into `CACHE_CORE`;
  the network response is handed back immediately and the cache write is
  deferred through `Event.waitUntil`.
- **Cache the assets** - `/Static/Application/*` is cache-first into
  `CACHE_ASSET`, with cache names tagged by the build increment
  (`Core-${INCREMENT}`, `Asset-${INCREMENT}`) so a new deployment cuts over
  cleanly.
- **Resolve CSS imports** - a request for `/Static/Application/*.css` is
  answered with a `JavaScript` module calling `window._LOAD_CSS_WORKER`; the
  real stylesheet is fetched on a second pass carrying `?Skip=Intercept`.
- **Register safely** - scope `/`, one-reload guard, `updatefound`-based update
  detection, and a `Trusted Types` `WorkerApplication` policy for the script
  URL.

Everything that is not one of those paths - non-`GET` requests, the worker
script itself, and unknown URLs - passes through untouched.

**Worker is engineered to:**

- **Never delay a navigation.** The `CACHE_CORE` put runs inside
  `Event.waitUntil` after the response is returned; a slow or failing cache
  degrades to the network response instead of blocking the paint.
- **Degrade, never throw.** A missing `caches` API, a quota error or a rejected
  put warns and falls back; every listener catches its own failures.
- **Treat the increment as the version.** Activation deletes every cache that is
  not in `CACHE`, and a new increment posts `{ Version: "New" }` to the clients.
- **Keep telemetry out of production.** `Telemetry/Bridge.ts` is lazy-imported
  under `__DEV__` and dropped from the production bundle by tree-shaking.
- **Make the policy fail closed.** When `Trusted Types` is enforced, the
  registration URL goes through `WorkerApplication.createScriptURL`; a missing
  policy throws instead of falling back to a raw string.

---

## Key Features 💧

**`Core` Cache (`CACHE_CORE`)** - Network-first strategy for navigation requests
under the `/` scope. Falls back to cache when the network is unavailable, and
answers a plain-text `503` when neither succeeds. The install-time precache list
(`CORE_PRECACHE`) is intentionally empty: the entry document is reached through
the navigation handler rather than an explicit precached asset, and under
`Vite`/`Astro` the `Worker/*.js` scripts are inlined into a hashed chunk so the
old standalone precache paths no longer exist on disk.

**`Asset` Cache (`CACHE_ASSET`)** - Cache-first strategy for static resources
under `/Static/Application/*`. Stores `JavaScript`, CSS, images, fonts, and the
dynamically produced `JavaScript` shims for CSS imports with version-aware cache
keys tied to the build increment.

**Dynamic CSS Loading Pipeline** - Two-pass interception that transforms
`import './styles.css'` into a `<link rel="stylesheet">` tag without infinite
loops. Pass 1 answers `/Static/Application/*.css` with a `JavaScript` shim
calling `window._LOAD_CSS_WORKER`; pass 2 sees `?Skip=Intercept` and serves the
real CSS from cache.

**Trusted Types Integration** - CSP-compatible `Trusted Types` enforcement
through a dedicated `WorkerApplication` policy. `Service Worker` script URLs are
validated against `^\/[^\\:]+\.(js|mjs)(\?.*)?$` before being passed to
`navigator.serviceWorker.register`, preventing DOM XSS via an injected worker
path.

**Scope `/` Registration** - `Register.ts` registers at `scope: "/"` with
`type: "module"`. The entry document is served at `/`, so a worker scoped to
`/Application` never took control (`navigator.serviceWorker.controller` stayed
`null` and nothing intercepted the workbench's requests).

**Update Detection and Reload Guard** - `WorkerRegistered` marks the session as
registered, `WorkerReload` in `sessionStorage` guards against a reload loop, and
updates are detected through the `updatefound` event rather than the resolved
value of `registration.update()` (which always resolves to the registration).

**Increment-Aware Cache Keys** - `Core-${INCREMENT}` and `Asset-${INCREMENT}`
enable clean cut-over on new deployments; activation deletes every other cache
and `self.clients.claim()` takes control of open pages.

**Dev-Only Telemetry Bridge** - Dual-pipe telemetry (`PostHog` `/capture/` +
`OTLP` `/v1/traces`) from inside the `Service Worker` context. Uses the `fetch`
API directly (no `Node.js` HTTP, no CDN-loaded SDKs - service workers cannot
load scripts post-install) with build-baked endpoints from `import.meta.env`.
`CaptureEvent` and `CaptureSpan` are no-ops in production.

```mermaid
graph TB
    ROOT["Worker"]:::main --> CORE["CACHE_CORE<br/>network-first"]:::cache
    ROOT --> ASSET["CACHE_ASSET<br/>cache-first"]:::cache
    ROOT --> CSS["Dynamic CSS<br/>two-pass pipeline"]:::worker
    ROOT --> TT["Trusted Types<br/>WorkerApplication"]:::sec
    ROOT --> REG["Register<br/>scope / + updatefound"]:::worker
    ROOT --> TEL["PostHog + OTLP<br/>dev-only telemetry"]:::worker
    ROOT --> INC["Increment-aware<br/>cache keys"]:::cache
    classDef main fill:#f0d0ff,stroke:#9b59b6,stroke-width:2px,color:#2c0050;
    classDef worker fill:#cce8ff,stroke:#2980b9,stroke-width:2px,color:#003050;
    classDef cache fill:#d4f5d4,stroke:#27ae60,stroke-width:1px,color:#0a3a0a;
    classDef sec fill:#ffe0c0,stroke:#d35400,stroke-width:1px,color:#4a2000;
```

---

## Dynamic CSS Loading - Details 🔬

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
    This JS response is cached in `CACHE_ASSET` using the original CSS URL as
    the key.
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
   bypasses JS shim production, and serves the actual CSS cache-first, writing a
   successful network response back to `CACHE_ASSET`.
9. **Browser Applies Styles** - The browser receives and applies the real CSS
   (`Content-Type: text/css`).

This two-step fetch, distinguished by `?Skip=Intercept`, lets the initial
`JavaScript` import resolve quickly while triggering the standard browser
mechanism for loading actual CSS without infinite interception loops.

```mermaid
sequenceDiagram
    participant App as Main app
    participant SW as Worker
    participant Cache as CACHE_ASSET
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
requires the `WorkerApplication` policy to exist.

---

## Caching Strategies 📦

| Strategy            | Cache Name    | URL Pattern                                | Behavior                                                                                                     |
| ------------------- | ------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| **Network-First**   | `CACHE_CORE`  | Navigation (`Request.mode === "navigate"`) | Fetch from network, return immediately, write to cache in `Event.waitUntil`. Fall back to cache, then `503`. |
| **Cache-First**     | `CACHE_ASSET` | `/Static/Application/*` (CSS, JS, images)  | Serve from cache if available, fetch and cache if missing.                                                   |
| **CSS Shim**        | `CACHE_ASSET` | `/Static/Application/*.css`                | Answer with a JS module calling `_LOAD_CSS_WORKER`; cache the shim under the CSS URL.                        |
| **CSS Second Pass** | `CACHE_ASSET` | any URL with `?Skip=Intercept`             | Cache-first for the real stylesheet; write back on a successful network fetch.                               |
| **Pass-Through**    | -             | Non-`GET`, worker script, everything else  | No `respondWith`; the browser handles the request normally.                                                  |

Cache names include the build increment for clean cut-over: `Core-{INCREMENT}`
and `Asset-{INCREMENT}`. Activation deletes any cache not in `CACHE`.

```mermaid
graph LR
    REQ["Request"]:::client --> GATE{"GET and not<br/>the SW script?"}:::dec
    GATE -->|no| PASS["Pass-through<br/>no respondWith"]:::client
    GATE -->|yes| MODE{"Which path?"}:::dec
    MODE -->|navigate| CORE["CACHE_CORE<br/>network-first"]:::cache
    MODE -->|Skip=Intercept| SKIP["CACHE_ASSET<br/>cache-first"]:::cache
    MODE -->|*.css| SHIM["CACHE_ASSET<br/>JS shim for CSS import"]:::cache
    MODE -->|/Static/Application/*| ASSET["CACHE_ASSET<br/>cache-first"]:::cache
    CORE --> OFF["Cache fallback<br/>then 503"]:::cache
    classDef client fill:#cce8ff,stroke:#2980b9,stroke-width:2px,color:#003050;
    classDef dec fill:#fff0c0,stroke:#d4a017,stroke-width:2px,color:#4a3400;
    classDef cache fill:#d4f5d4,stroke:#27ae60,stroke-width:1px,color:#0a3a0a;
```

---

## Core Architecture Principles 🏗️

| Principle                    | Description                                                                                                                                                                        |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The Scope Is the Page**    | The entry document is served at `/`, so the worker registers at `/`. A worker scoped to `/Application` never controlled the page: nothing was intercepted and the UI stayed blank. |
| **Never Delay a Navigation** | The network response is returned before the cache write; the `CACHE_CORE` put runs inside `Event.waitUntil`, so a slow or failing cache never blocks the paint.                    |
| **Cache Names Are Versions** | `Core-${INCREMENT}` and `Asset-${INCREMENT}`; activation deletes every cache not in `CACHE`, claims clients, and posts `{ Version: "New" }` when the increment changed.            |
| **Degrade, Never Throw**     | A missing `caches` API, a quota error or a rejected put warns and serves the network response; each listener catches its own failures.                                             |
| **Two Passes, No Loop**      | CSS imports are answered by a `JavaScript` shim; only `?Skip=Intercept` returns `text/css`.                                                                                        |
| **Telemetry Is Dev-Only**    | `Telemetry/Bridge.ts` is lazy-imported under `__DEV__`; production bundles tree-shake the module out and the exported helpers become no-ops.                                       |

---

## System Architecture 🏗️

```mermaid
graph TB
    subgraph PAGE["Sky workbench page"]
        POLICY["Policy.ts - WorkerApplication"]
        REGISTER["Register.ts - scope /"]
        LOAD["CSS/Load.ts - _LOAD_CSS_WORKER"]
        APP["Application modules"]
    end

    subgraph SW["Service Worker"]
        ENTRY["Worker.ts"]
        INSTALL["install - CORE_PRECACHE (empty), skipWaiting"]
        ACTIVATE["activate - delete stale caches, clients.claim"]
        FETCH["fetch - route by path"]
        TEL["Telemetry/Bridge.ts - __DEV__ only"]
    end

    subgraph STORE["Cache Storage"]
        CORE["Core-INCREMENT"]
        ASSET["Asset-INCREMENT"]
    end

    subgraph REMOTE["Remote"]
        NET["Network - BASE_REMOTE"]
        PH["PostHog /capture/"]
        OTLP["OTLP /v1/traces"]
    end

    APP --> REGISTER
    POLICY --> REGISTER
    REGISTER -->|"register(scope: /)"| ENTRY
    ENTRY --> INSTALL
    ENTRY --> ACTIVATE
    ENTRY --> FETCH
    APP -->|"import *.css"| FETCH
    FETCH -->|navigate| CORE
    FETCH -->|"*.css"| ASSET
    FETCH -->|"/Static/Application/*"| ASSET
    FETCH -->|"network fallback"| NET
    FETCH -->|"JS shim"| LOAD
    LOAD -->|"?Skip=Intercept"| FETCH
    ENTRY --> TEL
    TEL --> PH
    TEL --> OTLP

    classDef page fill:#e0f0ff,stroke:#2471a3,stroke-width:1px,color:#001030;
    classDef sw fill:#f0d0ff,stroke:#9b59b6,stroke-width:1px,color:#2c0050;
    classDef store fill:#d4f5d4,stroke:#27ae60,stroke-width:1px,color:#0a3a0a;
    classDef remote fill:#ebebeb,stroke:#888,stroke-width:1px,stroke-dasharray:5 5,color:#333;
```

**Connection paths:**

| Path                         | Protocol / Mechanism                                                    | Use Case                                        |
| ---------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------- |
| Page 📄 → `Register`         | `navigator.serviceWorker.register(URL, { scope: "/", type: "module" })` | Install and activate the worker                 |
| `Register` 🍩 → `Policy`     | `trustedTypes.createPolicy("WorkerApplication")`                        | `createScriptURL` allowlist for the worker path |
| `Worker` 🍩 → Network        | `fetch(Request)`                                                        | Navigation and cache misses                     |
| `Worker` 🍩 → Cache Storage  | `caches.open(Core-INCREMENT / Asset-INCREMENT)`                         | Read and write responses                        |
| `Worker` 🍩 → Clients        | `Client.postMessage({ Version: "New" })`                                | Tell open pages the increment changed           |
| `Load.ts` 🔌 → `Worker`      | `fetch` with `?Skip=Intercept`                                          | Second pass that returns the real stylesheet    |
| `Worker` 🍩 → PostHog / OTLP | `fetch` to `/capture/` and `/v1/traces`                                 | Dev-only telemetry                              |

---

## Key Components 🧩

| Component    | Path                                                  | Description                                                                                                                                                     |
| ------------ | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Worker Entry | `Source/Worker.ts`                                    | `install`, `activate` and `fetch` handlers; `CACHE_CORE`/`CACHE_ASSET`; `CORE_PRECACHE` (empty); `BASE_REMOTE`; `__DEV__`-gated logging; lazy telemetry import. |
| Register     | `Source/Worker/Register.ts`                           | Registers at `scope: "/"` with `type: "module"`; `WorkerRegistered`; `WorkerReload` reload guard; `updatefound`-based update check; policy lookup.              |
| Policy       | `Source/Worker/Policy.ts`                             | Creates the `WorkerApplication` `Trusted Types` policy; `createScriptURL` accepts only `^\/[^\\:]+\.(js                                                         | mjs)(\?.*)?$`. |
| CSS Loader   | `Source/Worker/CSS/Load.ts`                           | `window._LOAD_CSS_WORKER`: appends `?Skip=Intercept`, dedupes by `link[href]`, creates the `<link>` and removes it on error.                                    |
| Telemetry    | `Source/Telemetry/Bridge.ts`                          | `CaptureEvent` → PostHog `/capture/`, `CaptureSpan` → OTLP `/v1/traces`, `Initialize()` stamps install and registers the error listener.                        |
| ESBuild      | `Source/Configuration/ESBuild/Worker.ts`, `Target.ts` | `On` flag, `drop: ["debugger", "console"]` and `treeShaking` in production, `__DEV__`/`__INCREMENT__` defines.                                                  |
| Build Script | `Source/prepublishOnly.sh`, `Source/Run.sh`           | Production build and development watch; `prepublishOnly.sh` uses `ESBuild` because `Rest` lacks `--define`.                                                     |
| Test         | `Test/Telemetry.test.ts`, `vitest.config.ts`          | Vitest suite with `__DEV__=false` and `__INCREMENT__="test"`.                                                                                                   |

---

## Project Structure 🗺️

```text
Worker/
├── Configuration/                  # ESBuild outputs
├── Documentation/
│   ├── GitHub/                     # README.md, Architecture.md, DeepDive.md
│   └── Rust/
├── Source/
│   ├── Configuration/ESBuild/      # Worker.ts, Target.ts
│   ├── Telemetry/Bridge.ts
│   ├── Worker/
│   │   ├── CSS/Load.ts
│   │   ├── Policy.ts
│   │   └── Register.ts
│   ├── Worker.ts
│   ├── prepublishOnly.sh
│   └── Run.sh
├── Test/                           # Telemetry.test.ts
├── vitest.config.ts
├── tsconfig.json
└── package.json
```

---

## In the Land Project 🔌

**Worker** is the `Service Worker` of the **Land** Code Editor. **Sky** 🌌
registers it from the workbench page, it intercepts same-origin fetches, and it
serves the application shell, the `/Static/Application/*` assets and the
CSS-as-`JavaScript` shims the workbench imports.

**Worker** sits alongside **Sky** 🌌 (the workbench UI that registers it),
**Wind** 🍃 (the `IPC` bridge whose bundles are served from the asset cache),
**Rest** 🌊 (the bundler), **Common** 🧩 (the shared foundation) and
**Mountain** ⛰️ (the main process serving `BASE_REMOTE`).

### Integration 🔗

| Consumer        | How Worker is Used                                                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Sky** 🌌      | Registers the worker from `window._WORKER` (default `/Worker.js`), loads `Worker/CSS/Load.js` before the application, and provides the `WorkerApplication` policy. |
| **Wind** 🍃     | Its preload and workbench bundles are served through the `/Static/Application/*` cache; their requests are the ones intercepted.                                   |
| **Mountain** ⛰️ | Serves navigation responses from `BASE_REMOTE` and receives the dev-only telemetry when the `Pipe`/`Beam` endpoints point at it.                                   |
| **Rest** 🌊     | Bundles the worker entry; `prepublishOnly.sh` deliberately uses `ESBuild` because `Rest` lacks `--define`.                                                         |
| **Tauri** ⚙️    | Hosts the WebView where the page and the worker run; `BASE_REMOTE` is a query parameter or `self.location.origin`.                                                 |

---

## Getting Started 🚀

### Prerequisites 📦

- **Node.js** 18 or later and the workspace package manager
- A page served at `/` that registers the worker (the scope must cover the page)
- `window._WORKER` set to the built worker path, or `/Worker.js` on disk

### Build 📦

```bash
cd Element/Worker
pnpm install
pnpm run prepublishOnly
```

### Development (Watch Mode) ⚙️

```bash
cd Element/Worker
pnpm run Run
```

### Test 🧪

```bash
cd Element/Worker

# Vitest suite (Test/Telemetry.test.ts)
pnpm run test

# Type-check against tsconfig.json
pnpm run type-check
```

`vitest.config.ts` bakes `__DEV__=false` and `__INCREMENT__="test"`, so the
suite exercises the production shape of the telemetry bridge.

### Available Scripts 💻

| Script                    | Description                                                               |
| ------------------------- | ------------------------------------------------------------------------- |
| `pnpm run prepublishOnly` | Production build: `ESBuild` compile with `drop: console` and tree-shaking |
| `pnpm run Run`            | Development watch mode with `ESBuild`                                     |
| `pnpm run test`           | `vitest --run` over `Test/**/*.test.ts`                                   |
| `pnpm run type-check`     | `tsc --noEmit -p tsconfig.json`                                           |

### Build Constants ⚙️

`__DEV__` and `__INCREMENT__` are injected by `ESBuild`'s `define` at build time
(`Source/Configuration/ESBuild/Target.ts`) - no runtime config parsing for
either. `BASE_REMOTE` is resolved at runtime in `Source/Worker.ts`:

| Constant        | Source                                                                                  | Description                                                |
| --------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `__DEV__`       | `ESBuild` `define`; `true` unless `Worker.ts`'s `On` (dev/`TAURI_ENV_DEBUG`) is `false` | Toggle verbose logging and the telemetry import            |
| `__INCREMENT__` | `ESBuild` `define`; a `ulid()` prefixed with `DEVELOPMENT-`/`PRODUCTION-` (or `"test"`) | Cache key suffix for cut-over                              |
| `BASE_REMOTE`   | Runtime: `BASE_REMOTE` query parameter or `self.location.origin`                        | Remote base URL used for logging and message-origin checks |

Telemetry is additionally shaped by `import.meta.env` keys read in
`Telemetry/Bridge.ts`:

| Key         | Default                    | Role                                                         |
| ----------- | -------------------------- | ------------------------------------------------------------ |
| `Capture`   | `true`                     | Master kill switch for both pipes                            |
| `Report`    | `true`                     | `PostHog` capture toggle (requires `Capture`)                |
| `Emit`      | `true`                     | `OTLP` span toggle (requires `Capture`)                      |
| `Authorize` | empty                      | `PostHog` API key                                            |
| `Beam`      | `https://eu.i.posthog.com` | `PostHog` host                                               |
| `Pipe`      | `http://127.0.0.1:4318`    | `OTLP` endpoint                                              |
| `Brand`     | empty                      | Distinct identifier (falls back to `land-dev-worker-shared`) |

### Key Dependencies 🧩

| Package                | Version   | Purpose                                                 |
| ---------------------- | --------- | ------------------------------------------------------- |
| `deepmerge-ts`         | `8.0.2`   | Typed merge of `ESBuild` `BuildOptions`                 |
| `@playform/build`      | `0.3.6`   | Build entry resolution                                  |
| `@types/serviceworker` | `0.0.211` | `ServiceWorkerGlobalScope` type definitions             |
| `@types/trusted-types` | `2.0.7`   | `TrustedTypePolicyFactory` and `TrustedScriptURL` types |
| `ulid`                 | `3.0.2`   | Build-increment identifier                              |

---

## Security 🔒

- **The registration URL is allowlisted.** When `Trusted Types` is enforced,
  `Register.ts` passes `window._WORKER` through
  `WorkerApplication.createScriptURL`, which accepts only a root-relative
  `.js`/`.mjs` path (`^\/[^\\:]+\.(js|mjs)(\?.*)?$`) - no scheme, no colon, no
  protocol-relative URL.
- **The policy fails closed.** If `Trusted Types` is present but the
  `WorkerApplication` policy is missing, registration throws rather than falling
  back to a raw string. The plain-string path is taken only when the browser
  does not enforce `Trusted Types` at all.
- **The scope is explicit.** Registration requests `scope: "/"` with
  `type: "module"`, and the worker is never registered from a path the policy
  would reject.
- **Non-`GET` and self-requests are ignored.** The `fetch` handler returns
  without `respondWith` for anything that is not `GET` and for the worker
  script's own URL.
- **No third-party interception.** Only navigations, `/Static/Application/*` and
  `?Skip=Intercept` requests are handled; every other request passes through
  untouched.
- **Telemetry is dev-only and opt-in.** `Telemetry/Bridge.ts` is lazy-imported
  under `__DEV__`, honours `Capture` as a master kill switch plus the
  `Report`/`Emit` per-pipe toggles, and is dropped from the production bundle by
  tree-shaking.
- **Report a vulnerability** through the
  [Security Policy](https://github.com/CodeEditorLand/Worker/security/policy).

---

## Compatibility 🔌

Worker is designed to be compatible with:

| Target          | Integration                                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Sky** 🌌      | Registers the worker from `window._WORKER`, loads the CSS loader early, and supplies the `WorkerApplication` policy. |
| **Wind** 🍃     | Serves the preload and workbench bundles through `/Static/Application/*` and the navigation handler.                 |
| **Mountain** ⛰️ | Provides the navigation responses at `BASE_REMOTE`.                                                                  |
| **Rest** 🌊     | Bundles the worker; the publish script uses `ESBuild` directly because `Rest` lacks `--define`.                      |
| **Tauri** ⚙️    | Hosts the WebView; `BASE_REMOTE` falls back to `self.location.origin`.                                               |
| **Browsers** 🧭 | Requires the `Service Worker`, `Cache Storage` and (optionally) `Trusted Types` APIs.                                |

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
- **Sky** 🌌 - workbench UI layer -
  [GitHub](https://github.com/CodeEditorLand/Sky)
- **Wind** 🍃 - renderer `IPC` bridge and preload -
  [GitHub](https://github.com/CodeEditorLand/Wind)
- **Rest** 🌊 - bundler and server build pipeline -
  [GitHub](https://github.com/CodeEditorLand/Rest)
- **Common** 🧩 - shared abstract foundation -
  [GitHub](https://github.com/CodeEditorLand/Common)
- **Mountain** ⛰️ - main application process -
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

**Land** 🏞️ is proud to be an open-source endeavor. Our journey is significantly
supported by the organizations and projects that believe in the future of
open-source software.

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

**Project Maintainers**: Source Open
([Source/Open@editor.land](mailto:Source/Open@editor.land)) |
[GitHub Repository](https://github.com/CodeEditorLand/Worker) |
[Report an Issue](https://github.com/CodeEditorLand/Worker/issues) |
[Security Policy](https://github.com/CodeEditorLand/Worker/security/policy)
