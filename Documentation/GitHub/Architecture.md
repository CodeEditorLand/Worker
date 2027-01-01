<table>
	<tr>
		<td colspan="1">
			<h3 align="center">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://editor.land/Dark/Image/GitHub/Land.svg" />
					<source media="(prefers-color-scheme: light)" srcset="https://editor.land/Image/GitHub/Land.svg" />
					<img width="28" alt="Land Logo" src="https://editor.land/Image/GitHub/Land.svg" />
				</picture>
			</h3>
		</td>
		<td colspan="3" valign="top">
			<h3 align="center">
				Worker
			</h3>
		</td>
	</tr>
</table>

---

# [**Worker**][Worker] 🍩 Architecture

[`Worker`][Worker] 🍩 is the service worker for [`Land`][Land] 🏞️.

- [`Worker`][Worker] 🍩 implements asset caching and offline support.
- It implements a dynamic CSS loading strategy.
- It intercepts JS imports of CSS files.
- It responds with JS modules that trigger `<link>` tag loading.

---

## Table of Contents 📑

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Caching Strategy](#caching-strategy)
4. [Dynamic CSS Loading](#dynamic-css-loading)
5. [Service Worker Lifecycle](#service-worker-lifecycle)
6. [Client Scripts](#client-scripts)
7. [Telemetry](#telemetry)
8. [Shim Compatibility](#shim-compatibility)
9. [Related Documentation](#related-documentation)

---

## Overview 📋

```mermaid
graph TB
    SKY["Sky shell page"]:::client -->|"loads Load, Policy, Register"| REG["Source/Worker/Register.ts<br/>Registration + update"]:::worker

    subgraph WorkerSW["Worker - Service Worker"]
        SW["Source/Worker.ts<br/>Main SW script<br/>fetch interception"]:::worker

        subgraph CACHE["Caching Strategy"]
            CC["Core-&lt;INCREMENT&gt;<br/>Network-first<br/>Navigations"]:::cache
            CA["Asset-&lt;INCREMENT&gt;<br/>Cache-first<br/>Static assets"]:::cache
        end

        CSS["Source/Worker/CSS/Load.ts<br/>CSS link loader"]:::worker
        POL["Source/Worker/Policy.ts<br/>Trusted Types policy"]:::worker
        REGIN["Source/Worker/Register.ts<br/>Registration + update"]:::worker
        TEL["Source/Telemetry/Bridge.ts<br/>OTLP bridge (dev)"]:::worker

        SW -->|"route fetch"| CACHE
        SW -->|"returns JS module calling _LOAD_CSS_WORKER"| CSS
        CSS -->|"link ?Skip=Intercept"| SW
        POL -->|"script URL policy"| REGIN
        REGIN -->|"registers"| SW
        TEL -.->|"spans"| SW
    end

    CSS -->|"?Skip=Intercept"| BROWSER["Browser &lt;link&gt; loading"]:::client

    classDef worker fill:#f0d0ff,stroke:#9b59b6,stroke-width:2px,color:#2c0050;
    classDef client fill:#cce8ff,stroke:#2980b9,stroke-width:2px,color:#003050;
    classDef cache fill:#d4f5d4,stroke:#27ae60,stroke-width:1px,color:#0a3a0a;
```

[`Worker`][Worker] 🍩 is a standalone service worker script with no runtime
dependencies.

- It provides caching for [`Land`][Land] 🏞️'s UI assets.
- It implements a custom CSS import interceptor.
- It is registered by [`Sky`][Sky] 🌌 at
  application startup.
- It is compiled by [`Rest`][Rest] ⛱️ from
  `Source/` to `Target/`.

| Attribute    | Value                                                                         |
| ------------ | ----------------------------------------------------------------------------- |
| Language     | TypeScript (compiled by [`Rest`][Rest] ⛱️) |
| Runtime      | `ServiceWorker` API (browser built-in)                                        |
| Dependencies | None (zero runtime deps)                                                      |
| Consumed by  | [`Sky`][Sky] 🌌 (registered at startup)    |
| Build        | `Source/prepublishOnly.sh` -> `Rest Compile`                                  |
| Telemetry    | OTLP only, development-opt-in                                                 |

---

## Architecture 🏗️

```text
+------------------------------------------------------------------+
|                       Worker                                      |
|                                                                   |
|  +------------------+  +------------------+  +------------------+ |
|  | Source/Worker.ts |  | Source/Worker/   |  | Source/Worker/   | |
|  | Main SW script   |  | CSS/Load.ts      |  | Policy.ts        | |
|  |                  |  | CSS link loader  |  | Trusted Types    | |
|  +------------------+  +------------------+  +------------------+ |
|                                                                   |
|  +------------------+  +------------------+                       |
|  | Source/Worker/   |  | Source/Telemetry |                       |
|  | Register.ts      |  | /Bridge.ts       |                       |
|  | Registration     |  | OTLP bridge      |                       |
|  | and update mgmt  |  | (dev only)       |                       |
|  +------------------+  +------------------+                       |
+------------------------------------------------------------------+
```

```mermaid
graph TB
    ENTRY["Source/Worker.ts<br/>main SW script"]:::worker --> CACHE["Core-&lt;INCREMENT&gt; / Asset-&lt;INCREMENT&gt;<br/>Cache Storage"]:::cache
    ENTRY --> CSSMOD["Source/Worker/CSS/Load.ts<br/>link loader"]:::worker
    ENTRY --> TEL["Source/Telemetry/Bridge.ts<br/>OTLP bridge"]:::worker
    REG["Source/Worker/Register.ts<br/>registration"]:::worker --> ENTRY
    POL["Source/Worker/Policy.ts<br/>Trusted Types policy"]:::worker --> REG
    classDef worker fill:#f0d0ff,stroke:#9b59b6,stroke-width:2px,color:#2c0050;
    classDef cache fill:#d4f5d4,stroke:#27ae60,stroke-width:1px,color:#0a3a0a;
```

### Module Map 🗺️

| Path                                         | Purpose                                                                                        |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `Source/Worker.ts`                           | Main service worker script: install, activate, fetch and message handlers                      |
| `Source/Worker/Policy.ts`                    | Creates the `WorkerApplication` Trusted Types policy for the service worker script URL         |
| `Source/Worker/Policy/WorkerApplication.ts`  | Policy shape (`createScriptURL`)                                                               |
| `Source/Worker/CSS/Load.ts`                  | Installs `window._LOAD_CSS_WORKER` and appends `<link rel="stylesheet">` with `Skip=Intercept` |
| `Source/Worker/Register.ts`                  | Registration at scope `/`, Trusted Types handling, one-time reload and update check            |
| `Source/Telemetry/Bridge.ts`                 | OTLP capture bridge barrel (development only)                                                  |
| `Source/Telemetry/Bridge/Configuration.ts`   | `Capture`, `Emit` and `Pipe` configuration read once at module load                            |
| `Source/Telemetry/Bridge/CaptureEvent.ts`    | Zero-duration OTLP span for a named event                                                      |
| `Source/Telemetry/Bridge/CaptureSpan.ts`     | One `resourceSpans` POST with millisecond-to-nanosecond timestamps                             |
| `Source/Telemetry/Bridge/Initialize.ts`      | Emits the `land:worker:session:start` span                                                     |
| `Source/Telemetry/Bridge/NowMs.ts`           | `performance.now()` or `Date.now()` clock                                                      |
| `Source/Telemetry/Bridge/RandomHex.ts`       | Lowercase random hex bytes via `crypto.getRandomValues`                                        |
| `Source/Telemetry/Bridge/TraceIdentifier.ts` | One cached 32-hex-character trace id per worker                                                |
| `Source/Export.ts`                           | Export dialect and payload contracts                                                           |

---

## Caching Strategy 📦

[`Worker`][Worker] 🍩 implements a two-tier caching strategy keyed by the
build increment (`__INCREMENT__`, folded by `Rest Compile`). Cache names are
`Core-<INCREMENT>` and `Asset-<INCREMENT>`. Activation deletes every cache not
named in `CACHE`.

### Cache Categories 🗺️

| Cache Name          | Strategy        | Resources                                                                             | Notes                                                                              |
| ------------------- | --------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `Core-<INCREMENT>`  | Network-first   | Navigations (`request.mode === "navigate"`)                                           | Successful network responses are cached; cache fallback; `503` text when both fail |
| `Asset-<INCREMENT>` | Cache-first     | `/Static/Application/*` assets, `Skip=Intercept` requests, CSS-as-JS module responses | On miss, fetch and cache successful responses                                      |
| (none)              | Browser default | Everything else                                                                       | The fetch handler does not call `respondWith`                                      |

`CORE_PRECACHE` is empty by design. The workbench is reached through the SPA
fallback at the scope root, and assets are cached on demand by the fetch
handler. `install` opens `Core-<INCREMENT>`, adds `CORE_PRECACHE` and calls
`skipWaiting()`.

```mermaid
graph TB
    REQ["Request"]:::client --> CORE["Core-&lt;INCREMENT&gt;<br/>network-first"]:::cache
    REQ --> ASSET["Asset-&lt;INCREMENT&gt;<br/>cache-first"]:::cache
    REQ --> NONE["Browser default<br/>unhandled requests"]:::client
    classDef client fill:#cce8ff,stroke:#2980b9,stroke-width:2px,color:#003050;
    classDef cache fill:#d4f5d4,stroke:#27ae60,stroke-width:1px,color:#0a3a0a;
```

### Network-First Strategy (Core-&lt;INCREMENT&gt;) ⚙️

```text
Request navigation (request.mode === "navigate")
    |
    v
1. Try network fetch
    |
    +---> Network succeeds and response.ok:
    |       - Return response to page
    |       - Cache a clone in Core-<INCREMENT> via Event.waitUntil
    |       - Done
    |
    +---> Network fails or response not ok:
            - Match Core-<INCREMENT> for the request
            - Return cached response if available
            - Return 503 text response if not cached
```

### Cache-First Strategy (Asset-&lt;INCREMENT&gt;) ⚙️

```text
Request static asset (/Static/Application/* or ?Skip=Intercept)
    |
    v
1. Open Asset-<INCREMENT> and match the request
    |
    +---> Cache hit:
    |       - Return cached response
    |
    +---> Cache miss:
            - Fetch from network
            - Cache response when response.ok
            - Return response, or 503/504 on failure
```

---

## Dynamic CSS Loading 🔬

[`Worker`][Worker] 🍩 implements a CSS loading strategy: JavaScript modules
that `import 'styles.css'` are intercepted and served a JS module that calls
`window._LOAD_CSS_WORKER`, which appends a `<link>` element.

### CSS Import Interception 🗺️

```text
JavaScript module imports CSS
  import './styles.css';     // At module scope
    |
    v
Worker intercepts fetch for /Static/Application/*.css
    |
    +---> Detects CSS request (path ends with .css, no Skip=Intercept)
    |
    +---> Returns cached or newly created JS module:
    |
    |   // Produced by Worker:
    |   window._LOAD_CSS_WORKER('/Static/Application/styles.css');
    |   export default {};
    |
    v
Page receives JS module, not CSS
    |
    v
_LOAD_CSS_WORKER appends:
  <link rel="stylesheet" type="text/css"
        href="/Static/Application/styles.css?Skip=Intercept">
    |
    v
Worker serves the actual CSS cache-first from Asset-<INCREMENT>
    |
    v
CSS loads via native browser <link> element
```

### Two-Phase Loading ⚙️

To avoid infinite interception, where [`Worker`][Worker] 🍩 intercepts the
CSS URL, returns JS, and the JS triggers a new CSS fetch that is intercepted
again, [`Worker`][Worker] 🍩 uses a `?Skip=Intercept` query parameter.

```text
Phase 1: JS module import('/Static/Application/styles.css')
    -> Worker intercepts
    -> Returns JS module calling _LOAD_CSS_WORKER
    -> JS module appends <link href="styles.css?Skip=Intercept">

Phase 2: Browser loads /Static/Application/styles.css?Skip=Intercept
    -> Worker checks for Skip=Intercept parameter
    -> Cache-first from Asset-<INCREMENT>; fetch network on miss
    -> Returns actual CSS content
    -> <link> element loads CSS natively
```

```mermaid
sequenceDiagram
    participant JS as JS module
    participant SW as Worker
    participant DOM as Browser
    JS->>SW: GET /Static/Application/styles.css
    alt URL lacks ?Skip=Intercept
        SW-->>JS: JS module calling _LOAD_CSS_WORKER
        JS->>DOM: append <link href="...?Skip=Intercept">
        DOM->>SW: GET /Static/Application/styles.css?Skip=Intercept
        SW-->>DOM: actual CSS content (cache-first)
    else URL has ?Skip=Intercept
        SW-->>DOM: actual CSS content (cache-first)
    end
    DOM->>DOM: apply styles
```

### Benefits 📊

| Aspect      | Without Worker                  | With Worker                     |
| ----------- | ------------------------------- | ------------------------------- |
| CSS loading | Imported as JS string in bundle | Native browser `<link>` loading |
| CSS cascade | Bundle-dependent ordering       | Proper cascade via DOM order    |
| Source maps | Lost during JS bundling         | Preserved via native loading    |
| Hot reload  | Requires full rebuild           | Works with CSS-only refresh     |

---

## Service Worker Lifecycle 🚀

### Installation 📦

```text
1. Sky loads Worker scripts in order:
    Source/Worker/CSS/Load.ts
    Source/Worker/Policy.ts
    Source/Worker/Register.ts
    |
    v
2. Register.ts registers window._WORKER (default /Worker.js)
   with scope "/" and type "module":
    navigator.serviceWorker.register(Path, { scope: "/", type: "module" })
    |
    v
3. Worker install event fires:
    - Opens Core-<INCREMENT>
    - Adds CORE_PRECACHE (empty)
    - Calls self.skipWaiting()
```

### Activation 🚀

```text
4. Worker activate event fires:
    - Deletes every cache not named in CACHE (Core-*, Asset-*)
    - Calls self.clients.claim()
    - Posts { Version: "New" } to each window client when
      CurrentClientVersion !== INCREMENT
    |
    v
5. Worker begins handling fetch events:
    - Navigations: network-first with Core-<INCREMENT> fallback
    - ?Skip=Intercept: cache-first in Asset-<INCREMENT>
    - /Static/Application/*.css: JS module interception
    - /Static/Application/*: cache-first in Asset-<INCREMENT>
    - Other requests: browser default
```

### Update Cycle ⚙️

```text
6. Register.ts waits for navigator.serviceWorker.ready, sets
   sessionStorage.WorkerRegistered = "true", and runs one guarded
   CheckForUpdate per page load:
    - Refuses to run concurrently (UpdateCheckInFlight)
    - Attaches the updatefound listener before Registration.update()
    - The listener logs "Update found" and removes itself
    |
    v
7. New Worker installs in the background and calls skipWaiting()
    |
    v
8. New Worker activates:
    - Takes over from the previous Worker
    - Deletes caches not in CACHE
    - Posts { Version: "New" } to window clients
    |
    v
9. If the page is still uncontrolled, Register.ts reloads at most once
   using sessionStorage.WorkerReload; a second pass continues without
   the Worker
```

```mermaid
graph LR
    REG["Sky loads Load -> Policy -> Register"]:::client --> INST["install event<br/>open Core-&lt;INCREMENT&gt;<br/>skipWaiting"]:::worker
    INST --> ACT["activate event<br/>delete other caches<br/>claim clients"]:::worker
    ACT --> FETCH["fetch event<br/>Core network-first<br/>Asset cache-first<br/>CSS interception"]:::worker
    UPD["Register CheckForUpdate<br/>once per page load"]:::client -.-> INST
    classDef client fill:#cce8ff,stroke:#2980b9,stroke-width:2px,color:#003050;
    classDef worker fill:#f0d0ff,stroke:#9b59b6,stroke-width:2px,color:#2c0050;
```

---

## Client Scripts 🧩

[`Worker`][Worker] 🍩 provides client-side scripts for integration.

### `Source/Worker/Register.ts` 📋

Registers the worker at scope `/` with `type: "module"`, applies the Trusted
Types policy, sets session state, runs one update check per page load, and
handles the one-time reload:

```typescript
const Path = typeof window._WORKER === "string" ? window._WORKER : "/Worker.js";
const Scope = "/";

const Registration = await navigator.serviceWorker.register(
	URL as unknown as URL,
	{ scope: Scope, type: "module" },
);

await navigator.serviceWorker.ready;
sessionStorage.setItem("WorkerRegistered", "true");
```

- It uses `window._POLICY_WORKER.WorkerApplication.createScriptURL(Path)` when
  `window.trustedTypes` exists; a missing policy is logged and swallowed.
- It refuses to register on non-HTTP(S) origins (`tauri://`, `file://`) and when
  `navigator.serviceWorker` is absent.
- It sets `sessionStorage.WorkerRegistered` only after
  `navigator.serviceWorker.ready` resolves.
- It runs `CheckForUpdate` once per page load from `Control`. The check refuses
  to run concurrently and attaches `updatefound` before `Registration.update()`.
- It reloads at most once. When the page is neither initially nor newly
  controlled it sets `sessionStorage.WorkerReload` and navigates to `/` or
  reloads; a second pass logs and continues without the worker.

```mermaid
graph LR
    PAGE["Sky page"]:::client --> REG["Register.ts<br/>navigator.serviceWorker.register"]:::worker
    REG --> READY["await navigator.serviceWorker.ready"]:::worker
    READY --> MARK["sessionStorage.WorkerRegistered = true"]:::worker
    READY --> UPD["CheckForUpdate (once per page load)"]:::worker
    READY --> RELOAD["one-time reload via sessionStorage.WorkerReload"]:::worker
    classDef client fill:#cce8ff,stroke:#2980b9,stroke-width:2px,color:#003050;
    classDef worker fill:#f0d0ff,stroke:#9b59b6,stroke-width:2px,color:#2c0050;
```

### `Source/Worker/Policy.ts` 📋

Creates the `WorkerApplication` Trusted Types policy and stores it at
`window._POLICY_WORKER.WorkerApplication`.

- `createScriptURL(input)` accepts only root-relative `.js` / `.mjs` paths with
  no `.` or `..` path segment and returns them unchanged. Anything else throws
  `TypeError`.
- It skips creation with a warning when `window.trustedTypes.createPolicy` is
  unavailable. An already-existing policy is adopted through
  `trustedTypes.getPolicy("WorkerApplication")` when available, otherwise warned
  about, never rethrown.
- It runs before `Source/Worker/Register.ts` reads the policy.

### `Source/Worker/CSS/Load.ts` 📋

Installs `window._LOAD_CSS_WORKER(CSS)`.

- It appends `<link rel="stylesheet" type="text/css">` whose `href` is `CSS`
  with `Skip=Intercept` added (`?` or `&` depending on an existing query).
- It returns early when a link with the same `href` already exists.
- It removes the link when it fails to load (`onerror`); a DOM error is logged
  and swallowed.

---

## Telemetry 📡

Telemetry is OTLP only and development-opt-in. `Source/Worker.ts` imports
`Source/Telemetry/Bridge.ts` only when `__DEV__` is true and calls
`Initialize()`; production bundles drop the bridge.

- `Source/Telemetry/Bridge.ts` re-exports `CaptureEvent`, `CaptureSpan`,
  `Initialize` and `TraceIdentifier`.
- `CaptureSpan` POSTs one `resourceSpans` payload to the collector's
  `/v1/traces` endpoint with millisecond-to-nanosecond timestamps. The status
  code is `2` when the span name contains `error`, else `1`.
- `CaptureEvent` emits a zero-duration span with stringified properties.
  `Initialize` emits `land:worker:session:start`. `TraceIdentifier` caches one
  32-hex-character trace id per worker.
- `Source/Worker.ts` emits `land:worker:install` and `land:worker:activate`
  events when `__DEV__` is true.
- `Source/Telemetry/Bridge/Configuration.ts` reads `Capture`, `Emit` and `Pipe`
  once at module load. `Capture` and `Emit` are enabled unless literally
  `"false"`; `Pipe` defaults to `http://127.0.0.1:4318`, and an empty `Pipe`
  disables sending. Sending also requires `__DEV__`.
- Land's shared telemetry environment sets `Capture=false` and `Emit=false`, so
  telemetry stays off unless explicitly opted in.
- No analytics or tracking; there is no external telemetry service.

---

## Shim Compatibility ⚙️

| Low-Level Shim                | Coverage Shim                   |
| ----------------------------- | ------------------------------- |
| Tier: `TierShim=Own\|Preempt` | Tier: `TierShim=Proxy\|Replace` |
| Engine prototype hooks        | Service routing + audit         |

> This Element supports the [`Land`][Land] 🏞️ deep-shim interception system.
> Gated behind `TierShim` env var (default: `None` - zero overhead).
>
> **Worker shim architecture:** No shim-specific modules - service worker, not
> affected by engine hooks.

---

## Related Documentation 📖

- [Worker README][Worker README] - Element overview
- [DeepDive.md][DeepDive.md] - advanced component details, telemetry, build and
  configuration
- [`Sky`][Sky Architecture] 🌌 - UI layer ([`Worker`][Worker] 🍩 consumer)
- [`Wind`][Wind Architecture] 🍃 - service layer ([`Worker`][Worker] 🍩 integration)
- [`Rest`][Rest Architecture] ⛱️ - compiler that produces `Target/`
- [BuildPipeline][BuildPipeline] - build pipeline
- [Polyfills][Polyfills] - polyfill layers

---

**Project Maintainers:** Source Open
([Source/Open@Editor.Land](mailto:Source/Open@Editor.Land)) |
[GitHub Repository](https://github.com/CodeEditorLand/Worker) |
[Report an Issue](https://github.com/CodeEditorLand/Worker/issues)

---

## Reference Links 🔗

[Air]: https://github.com/CodeEditorLand/Air
[Cache]: https://github.com/CodeEditorLand/Cache
[Cocoon]: https://github.com/CodeEditorLand/Cocoon
[Common]: https://github.com/CodeEditorLand/Common
[Echo]: https://github.com/CodeEditorLand/Echo
[Editor]: https://github.com/DependencyCodeEditorLand/Editor
[Exchange]: https://github.com/CodeEditorLand/Exchange
[Grove]: https://github.com/CodeEditorLand/Grove
[Land]: https://github.com/CodeEditorLand/Land
[Maintain]: https://github.com/CodeEditorLand/Maintain
[Mist]: https://github.com/CodeEditorLand/Mist
[Mountain]: https://github.com/CodeEditorLand/Mountain
[Rest]: https://github.com/CodeEditorLand/Rest
[SideCar]: https://github.com/CodeEditorLand/SideCar
[Sky]: https://github.com/CodeEditorLand/Sky
[Vine]: https://github.com/CodeEditorLand/Vine
[Water]: https://github.com/CodeEditorLand/Water
[Wind]: https://github.com/CodeEditorLand/Wind
[Worker]: https://github.com/CodeEditorLand/Worker
[Worker README]: https://github.com/CodeEditorLand/Worker/blob/Current/README.md
[DeepDive.md]: https://github.com/CodeEditorLand/Worker/blob/Current/Documentation/GitHub/DeepDive.md
[Architecture.md]: https://github.com/CodeEditorLand/Worker/blob/Current/Documentation/GitHub/Architecture.md
[BuildPipeline]: https://github.com/CodeEditorLand/Land/blob/Current/Documentation/GitHub/BuildPipeline.md
[Polyfills]: https://github.com/CodeEditorLand/Land/blob/Current/Documentation/GitHub/Polyfills.md
[Sky Architecture]: https://github.com/CodeEditorLand/Sky/blob/Current/Documentation/GitHub/Architecture.md
[Wind Architecture]: https://github.com/CodeEditorLand/Wind/blob/Current/Documentation/GitHub/Architecture.md
[Rest Architecture]: https://github.com/CodeEditorLand/Rest/blob/Current/Documentation/GitHub/Architecture.md
