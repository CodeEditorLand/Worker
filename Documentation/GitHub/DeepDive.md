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
				Worker&#x2001;🍩
			</h3>
		</td>
	</tr>
</table>

---

# [**Worker**][Worker] 🍩&#x2001;Deep Dive & Architecture

[**Worker**][Worker] 🍩 provides the technical foundation for implementing
Service Worker functionality within the Land project. [**Worker**][Worker] 🍩
serves as the performance optimization layer that provides intelligent caching,
dynamic CSS loading, and offline capabilities for web applications.

---

## Table of Contents 📑

1. [Core Architecture Principles](#core-architecture-principles)
2. [Advanced Components](#advanced-components)
3. [CSS Loading Workflow](#css-loading-workflow)
4. [Security](#security)
5. [Integration Patterns](#integration-patterns)
6. [Project Structure](#project-structure)
7. [Ecosystem Integration](#ecosystem-integration)
8. [Service Worker Architecture](#service-worker-architecture)
9. [Telemetry](#telemetry)
10. [Build](#build)
11. [Configuration](#configuration)
12. [Related Documentation](#related-documentation)

---

## Core Architecture Principles 🧭

| Principle                        | Description                                                                                                                                                                                                                                    | Key Components Involved                                       |
| :------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------ |
| **Dynamic Asset Transformation** | Intercept `/Static/Application/*.css` requests and answer with a generated JavaScript module that calls `window._LOAD_CSS_WORKER`; the client loader appends a `<link>` with `?Skip=Intercept` so the Worker serves the actual CSS cache-first | `Source/Worker.ts` fetch handler, `Source/Worker/CSS/Load.ts` |
| **Two-Tier Caching Strategy**    | Distinct caches (`Core-<INCREMENT>`, `Asset-<INCREMENT>`) with specialized strategies (network-first for navigations, cache-first for static assets)                                                                                           | `Source/Worker.ts` install/activate/fetch handlers            |
| **Offline-First Resilience**     | Navigations fall back to `Core-<INCREMENT>` and return a `503` text response when both network and cache fail; asset requests fall back to the network and return `503`/`504` on failure                                                       | `Source/Worker.ts` fetch handler                              |
| **Build-Increment Versioning**   | Cache names include `__INCREMENT__`; activation deletes caches not named in `CACHE`, claims clients and posts `{ Version: "New" }` when the increment changes                                                                                  | `Source/Worker.ts`, `Source/Worker/Register.ts`               |
| **Client-Side Coordination**     | Registers the worker at the scope root, applies the Trusted Types policy, marks session state and reloads at most once when the page stays uncontrolled                                                                                        | `Source/Worker/Register.ts`, `Source/Worker/Policy.ts`        |

---

## Advanced Components 🔬

### 1. Service Worker Bootstrap & Lifecycle Management

- **Role:** Core initialization and version management system.
- **Behavior:**
    - **Install:** opens `Core-<INCREMENT>`, adds `CORE_PRECACHE` (empty by
      design) and calls `self.skipWaiting()`.
    - **Activation:** deletes every cache not named in `CACHE` (`Core-*`,
      `Asset-*`), calls `self.clients.claim()`, and posts `{ Version: "New" }`
      to each window client when `CurrentClientVersion !== INCREMENT`.
    - **Refresh-loop guard:** `CurrentClientVersion` lives in the worker
      instance, so the first activation after a worker start always notifies
      clients; a same-increment activation skips notification.
    - **Update coordination:** `Source/Worker/Register.ts` waits for
      `navigator.serviceWorker.ready`, sets
      `sessionStorage.WorkerRegistered = "true"`, and runs one guarded
      `CheckForUpdate` per page load. The `updatefound` listener logs
      `Update found` and removes itself.
    - **One-time reload:** when the page is neither initially nor newly
      controlled, `Source/Worker/Register.ts` sets `sessionStorage.WorkerReload`
      and navigates to the scope root or reloads; a second pass logs and
      continues without the worker.
    - **Origin guard:** the `message` handler ignores messages whose origin is
      neither `self.location.origin` nor `BASE_REMOTE`.
    - **`BASE_REMOTE`:** read from the `BASE_REMOTE` query parameter of the
      worker URL, else the worker origin; used for logging and message-origin
      checks.
    - **Development gating:** `__DEV__` gates every log call and the telemetry
      bridge; when false they are no-ops and the bridge is never imported.

### 2. Two-Tier Caching Architecture

The caching system uses two named caches per build increment:

```mermaid
graph TB
    subgraph "Caching Strategy Matrix"
        CoreCache["Core-&lt;INCREMENT&gt;<br/>Navigations"]
        AssetCache["Asset-&lt;INCREMENT&gt;<br/>/Static/Application/*<br/>Skip=Intercept"]

        CoreCache --> CoreStrat["Network-First<br/>Fallback to Cache"]
        AssetCache --> AssetStrat["Cache-First<br/>Network Fallback"]
    end

    subgraph "Cache Population"
        Install["install<br/>open Core-&lt;INCREMENT&gt;<br/>CORE_PRECACHE empty"]
        RuntimeCache["Runtime Caching<br/>Fetch Events"]

        Install --> CoreShell["No precache; on-demand caching"]
        RuntimeCache --> DynamicAssets["/Static/Application/* assets"]
        RuntimeCache --> CSSModules["CSS -> JS module"]
    end
```

#### **Core-&lt;INCREMENT&gt; Strategy (Network-First)**

- **Target:** navigation requests (`request.mode === "navigate"`).
- **Rationale:** application structure changes require the latest document for
  compatibility.
- **Implementation:** attempts the network fetch first; a successful
  (`response.ok`) response is returned immediately and a clone is cached in
  `Core-<INCREMENT>` through `Event.waitUntil`. On network failure or a non-OK
  response, the handler matches `Core-<INCREMENT>` and returns the cached
  response, or a `503` text response when neither is available.
- **Cache write:** detached from the response path, so navigation is never
  delayed by a slow or failing cache put; cache failures warn and degrade.

#### **Asset-&lt;INCREMENT&gt; Strategy (Cache-First)**

- **Target:** `/Static/Application/*` assets, `Skip=Intercept` requests and
  CSS-as-JS module responses.
- **Rationale:** performance optimization for frequently accessed static
  content.
- **Implementation:** opens `Asset-<INCREMENT>` and matches the request; a hit
  is returned immediately. On a miss, the handler fetches from the network,
  caches the response when `response.ok`, and returns it. Asset failures return
  `504` when no response arrives or `503` while offline; `Skip=Intercept`
  failures return `500` or `503`.
- **Storage:** no TTL, LRU eviction or size management; caches are replaced per
  build increment and removed by activation.

### 3. Dynamic CSS Loading System Architecture

The CSS loading system transforms JavaScript module imports into CSS loading
through the Worker:

```mermaid
sequenceDiagram
    participant E as JavaScript Module
    participant SW as Service Worker
    participant B as Browser Engine
    participant C as Client Loader

    Note over E,SW: Phase 1: JavaScript Import Interception
    E->>SW: GET /Static/Application/component.css
    SW->>SW: Detect CSS request without Skip=Intercept
    SW->>B: Respond with generated JavaScript module
    B->>C: Execute module, call _LOAD_CSS_WORKER()

    Note over C,B: Phase 2: Standard CSS Loading
    C->>B: Append <link href="...?Skip=Intercept">
    B->>SW: GET /Static/Application/component.css?Skip=Intercept
    SW->>B: Serve actual CSS content (cache-first)
    B->>B: Apply styles to document
```

#### **Technical Implementation Details**

**Phase 1: JavaScript Module Generation**

```javascript
// Service Worker generates this response for CSS requests
const jsModule = `
window._LOAD_CSS_WORKER('/Static/Application/component.css');
export default {};
`;
```

The generated module is cached in `Asset-<INCREMENT>` under the original CSS
request URL.

**Phase 2: Client-Side CSS Loading Coordination**

- **URL Modification Protocol:** `Source/Worker/CSS/Load.ts` appends
  `Skip=Intercept` using `?` when the URL has no query and `&` when it already
  has one.
- **Cache Key Management:** the CSS-as-JS response is stored under the original
  CSS URL; the actual CSS content is stored under the `Skip=Intercept` URL in
  `Asset-<INCREMENT>`.
- **Error Recovery:** a failed `<link>` removes itself; failed `Skip=Intercept`
  fetches return `500` or `503`.
- **Deduplication:** `_LOAD_CSS_WORKER` returns early when a link with the same
  `href` already exists.

### 4. Performance and Resilience Techniques

#### **On-Demand Caching**

- No assets are precached: `CORE_PRECACHE` is empty and the runtime fetch
  handler caches assets on first request.
- CSS-as-JS module responses are cached once per CSS URL.

#### **Detached Cache Writes**

- Navigation cache writes run inside `Event.waitUntil` and are not awaited
  before the response is returned.
- Cache failures warn and fall back to the network response or a `5xx` response;
  the fetch handler never throws.

#### **Build-Increment Cache Rotation**

- Cache names embed `__INCREMENT__`; a new build opens new `Core-` and `Asset-`
  caches and activation deletes every cache not named in `CACHE`.
- No content hashing, TTL or LRU eviction is implemented.

#### **Development-Only Instrumentation**

- `__DEV__` gates logging and the lazy telemetry import; production bundles drop
  the OTLP bridge.
- `Source/Worker.ts` emits `land:worker:install` and `land:worker:activate`
  events when `__DEV__` is true.

---

## CSS Loading Workflow 🎨

### **CSS Loading Process**

The two-phase CSS loading system ensures deterministic style application without
infinite interception loops.

**Process Overview:**

1. Let `CSS_URL` = original CSS file path.
2. Let `JS_MODULE` = generated JavaScript response containing
   `_LOAD_CSS_WORKER(CSS_URL)`.
3. Let `MODIFIED_URL` = `CSS_URL + "?Skip=Intercept"` (or `&Skip=Intercept` when
   `CSS_URL` already has a query).

**Phase 1: Initial Interception**

- Browser requests: `GET CSS_URL` (a module import).
- Service Worker matches `Path.startsWith("/Static/Application/")` and
  `Path.endsWith(".css")`, with no `Skip=Intercept` parameter.
- **Condition:** URL lacks `?Skip=Intercept` parameter.
- **Action:** returns a cached JS module or creates and caches one in
  `Asset-<INCREMENT>`.
- **Cache:** stores `JS_MODULE` under key `CSS_URL`.

**Phase 2: Standard Loading**

- `JS_MODULE` executes `_LOAD_CSS_WORKER(CSS_URL)`.
- Client appends `<link rel="stylesheet" type="text/css" href="MODIFIED_URL">`.
- Browser requests: `GET MODIFIED_URL`.
- Service Worker matches the `Skip=Intercept` branch before CSS interception.
- **Condition:** URL contains `?Skip=Intercept` parameter.
- **Action:** cache-first from `Asset-<INCREMENT>`; on a miss, fetches the
  network and caches a successful response.
- **Cache:** stores CSS content under key `MODIFIED_URL`.

**Termination Guarantee:** The `?Skip=Intercept` parameter is checked before the
CSS interception branch, so the CSS request does not re-enter the JS generation
logic and the system reaches a fixed point.

### **Behavioral Characteristics**

| Characteristic     | Behavior                                                                                       |
| :----------------- | :--------------------------------------------------------------------------------------------- |
| Navigation         | Network-first with `Core-<INCREMENT>` fallback; cache write detached through `Event.waitUntil` |
| Static assets      | Cache-first in `Asset-<INCREMENT>`; network on miss; `504`/`503` on failure                    |
| CSS interception   | JS module cached once per CSS URL; `_LOAD_CSS_WORKER` deduplicates `<link>` elements           |
| Offline navigation | Cached response from `Core-<INCREMENT>` or a `503` text response                               |
| Cache rotation     | Per build increment; caches not named in `CACHE` are deleted on activation                     |
| Telemetry and logs | Development-only; production drops the OTLP bridge and log calls are no-ops                    |

---

## Security 🛡️

### **Content Security Implementation**

- **Trusted Types:** `Source/Worker/Policy.ts` creates the `WorkerApplication`
  policy on `window._POLICY_WORKER.WorkerApplication`. `createScriptURL` accepts
  only root-relative `.js`/`.mjs` paths matching
  `^\/[^\\:/][^\\:]*\.(js|mjs)(\?.*)?$` and returns them unchanged; anything
  else throws `TypeError`.
- **Registration:** `Source/Worker/Register.ts` uses
  `window._POLICY_WORKER.WorkerApplication.createScriptURL(Path)` when
  `window.trustedTypes` exists. A missing policy is logged and swallowed, and
  the worker is not registered.
- **CSP:** [`Sky`][Sky] 🌌's shared policy declares `trusted-types` including
  `WorkerApplication`, matching the policy name this Element creates.
- **Policy limits:** the policy creates only `createScriptURL`; it accepts any
  root-relative `.js`/`.mjs` path, including `..` segments.

### **Origin and Message Handling**

- The `message` handler ignores any message whose origin is neither
  `self.location.origin` nor `BASE_REMOTE`.
- The fetch handler ignores requests for the worker script itself and non-GET
  requests; unhandled paths are left to the browser.
- Cache names are isolated per `__INCREMENT__`; activation deletes caches not
  named in `CACHE`.

### **Privacy Preservation**

- **No tracking:** the service worker has no analytics or tracking and no
  external telemetry service.
- **OTLP only:** telemetry is development-opt-in; `Source/Worker.ts` imports
  `Source/Telemetry/Bridge.ts` only when `__DEV__` is true, so production
  bundles carry no telemetry.
- **Data minimization:** the Worker caches only resources requested through its
  fetch handlers and stores nothing outside Cache Storage (no IndexedDB or other
  persistence).

---

## Integration Patterns 🔗

### **[`Sky`][Sky] 🌌 Registration**

[`Sky`][Sky] 🌌 loads the Worker scripts in a fixed order:

1. `Source/Worker/CSS/Load.ts` installs `window._LOAD_CSS_WORKER`.
2. `Source/Worker/Policy.ts` creates the `WorkerApplication` policy.
3. `Source/Worker/Register.ts` registers the worker using that policy.

In `Bundle=true` profiles, [`Sky`][Sky] 🌌 imports `Target/Worker/CSS/Load.js`,
`Target/Worker/Policy.js` and `Target/Worker/Register.js` as package imports; in
other profiles, the shell pages load /Worker/CSS/Load.js, /Worker/Policy.js and
/Worker/Register.js as separate static scripts. Reordering breaks worker
registration under Trusted Types enforcement.

[`Sky`][Sky] 🌌's shell pages set `window._WORKER` to
/Worker.js?BASE_REMOTE=<origin>; the Worker reads `BASE_REMOTE` for logging and
message-origin checks.

### **Shared Origin Scope**

The worker registers at the scope root, so one worker per origin serves every
[`Sky`][Sky] 🌌 page on that origin:

```mermaid
graph LR
    subgraph "Sky pages on one origin"
        P1["Shell page 1"]
        P2["Shell page 2"]
        P3["Shell page 3"]
    end

    P1 --> Worker["Service Worker<br/>scope /"]
    P2 --> Worker
    P3 --> Worker
    Worker --> Cache["Core-&lt;INCREMENT&gt;<br/>Asset-&lt;INCREMENT&gt;"]
```

### **Progressive Enhancement Strategy**

- **Level 1:** Basic functionality without a Service Worker.
- **Level 2:** Registration and on-demand caching of navigations and static
  assets.
- **Level 3:** CSS interception through `_LOAD_CSS_WORKER` and `Skip=Intercept`.
- **Level 4:** Offline navigation fallback through `Core-<INCREMENT>`.

---

## Project Structure 📁

```text
Worker/
├── Source/
│   ├── Worker.ts                 # Main Service Worker implementation
│   ├── Worker/
│   │   ├── Policy.ts             # Trusted Types WorkerApplication policy
│   │   ├── Policy/
│   │   │   └── WorkerApplication.ts
│   │   ├── CSS/
│   │   │   └── Load.ts           # Client-side CSS link loader
│   │   └── Register.ts           # Registration and update management
│   ├── Telemetry/
│   │   ├── Bridge.ts             # OTLP bridge barrel
│   │   └── Bridge/
│   │       ├── Configuration.ts
│   │       ├── CaptureEvent.ts
│   │       ├── CaptureSpan.ts
│   │       ├── Initialize.ts
│   │       ├── NowMs.ts
│   │       ├── RandomHex.ts
│   │       └── TraceIdentifier.ts
│   ├── Export.ts                 # Export dialect and payload contracts
│   ├── prepublishOnly.sh         # Rest Compile Source -> Target
│   └── Run.sh                    # Dev loop (same compile)
├── Test/                         # Vitest suites
└── Documentation/
    └── GitHub/
        ├── Architecture.md
        ├── DeepDive.md           # This comprehensive technical guide
        └── README.md
```

---

## Ecosystem Integration 🌐

Worker serves as the performance optimization layer for web applications in the
Land ecosystem:

```mermaid
graph TD
    subgraph "Sky Layer"
        UI["Shell pages / Workbench layouts"]
        REG["Worker/CSS/Load.js + Policy.js + Register.js"]
    end

    subgraph "Worker"
        SW["Service Worker<br/>scope /"]
        CACHE["Core-&lt;INCREMENT&gt;<br/>Asset-&lt;INCREMENT&gt;"]
    end

    subgraph "Host"
        REST["Rest compiled tree<br/>/Static/Application/*"]
        MOUNTAIN["Mountain<br/>app origin + events"]
    end

    UI --> REG --> SW --> CACHE
    SW -->|"network-first navigation"| MOUNTAIN
    SW -->|"cache-first /Static/Application/*"| REST
    MOUNTAIN --> UI
```

[`Worker`][Worker] 🍩 does not own assets or events: [`Sky`][Sky] 🌌 registers it,
[`Rest`][Rest] ⛱️ supplies the compiled `/Static/Application/*` tree that it
caches, and [`Mountain`][Mountain] ⛰️ serves the application origin.
[`Worker`][Worker] 🍩 is independent of the active route; the same worker serves
every [`Sky`][Sky] 🌌 shell on the origin.

---

## Service Worker Architecture 🏗️

```mermaid
graph TD
    subgraph "Worker Service Layer"
        ServiceWorker["Source/Worker.ts<br/>install / activate / fetch / message"]
        CacheSystem["Cache Storage<br/>Core-&lt;INCREMENT&gt; / Asset-&lt;INCREMENT&gt;"]
        Interception["Fetch Interception<br/>navigation / Skip=Intercept / CSS / assets"]
        CSSLoading["Source/Worker/CSS/Load.ts<br/>_LOAD_CSS_WORKER"]

        ServiceWorker --> CacheSystem
        ServiceWorker --> Interception
        Interception --> CSSLoading
    end

    subgraph "Client Integration"
        LoadJS["Source/Worker/CSS/Load.ts"]
        RegisterJS["Source/Worker/Register.ts"]
        PolicyJS["Source/Worker/Policy.ts"]
        Browser["Browser Environment"]

        LoadJS --> Browser
        RegisterJS --> Browser
        PolicyJS --> RegisterJS
        Browser --> ServiceWorker
    end

    subgraph "Caching Strategies"
        CoreCache["Core-&lt;INCREMENT&gt;<br/>Network-First Strategy"]
        AssetCache["Asset-&lt;INCREMENT&gt;<br/>Cache-First Strategy"]

        CacheSystem --> CoreCache
        CacheSystem --> AssetCache
    end
```

#### Service Worker Integration Table

| Component         | Worker Integration                     | Caching Strategy                | Notes                                           |
| :---------------- | :------------------------------------- | :------------------------------ | :---------------------------------------------- |
| Application shell | `Core-<INCREMENT>`                     | Network-first                   | Cache fallback; `503` text when both fail       |
| Static assets     | `Asset-<INCREMENT>`                    | Cache-first                     | `/Static/Application/*`; `504`/`503` on failure |
| CSS files         | CSS interception + `Asset-<INCREMENT>` | JS module, then cache-first CSS | `Skip=Intercept`                                |
| `Skip=Intercept`  | `Asset-<INCREMENT>`                    | Cache-first                     | Actual CSS or asset content                     |
| Other requests    | None                                   | Browser default                 | Fetch handler returns without `respondWith`     |

### Component Block Map

```mermaid
graph TB
    subgraph "Worker Architecture Blocks"
        ServiceWorker["Source/Worker.ts<br/>Main Implementation"]
        CacheSystem["Cache Storage<br/>Core-&lt;INCREMENT&gt; / Asset-&lt;INCREMENT&gt;"]
        Interception["Fetch Interception<br/>Request Handling"]
        ClientScripts["Client Scripts<br/>Register.ts / Policy.ts / CSS/Load.ts"]
    end

    subgraph "External Dependencies"
        Browser["Browser APIs"]
        WebApp["Sky pages"]
        Network["Application origin"]
    end

    Browser --> ServiceWorker
    WebApp --> ClientScripts
    Network --> CacheSystem

    ServiceWorker --> CacheSystem
    ServiceWorker --> Interception
    Interception --> ClientScripts
```

### CSS Loading Patterns

```mermaid
sequenceDiagram
    participant Browser as Browser
    participant ServiceWorker as Service Worker
    participant ClientScripts as CSS/Load.ts
    participant Network as Network

    Browser->>ServiceWorker: GET /Static/Application/component.css
    ServiceWorker->>ServiceWorker: Detect CSS request without Skip=Intercept
    ServiceWorker->>Browser: Respond with generated JavaScript module
    Browser->>ClientScripts: Execute module, call _LOAD_CSS_WORKER
    ClientScripts->>Browser: Append <link href="...?Skip=Intercept">
    Browser->>ServiceWorker: GET /Static/Application/component.css?Skip=Intercept
    ServiceWorker->>Network: Fetch on cache miss in Asset-&lt;INCREMENT&gt;
    Network->>ServiceWorker: Return CSS
    ServiceWorker->>Browser: Serve CSS content
```

### Behavioral Characteristics

| Aspect                | Behavior                                                                 |
| :-------------------- | :----------------------------------------------------------------------- |
| Navigation offline    | `Core-<INCREMENT>` fallback, then a `503` text response                  |
| Static asset offline  | Cache hit when previously cached; otherwise `503` or `504`               |
| CSS load              | JS module -> `<link>` -> `Skip=Intercept` cache-first                    |
| Cache growth          | Per-increment caches; no TTL or eviction; removed on the next activation |
| Production telemetry  | None; the OTLP bridge is not imported when `__DEV__` is false            |
| Development telemetry | OTLP spans to the collector /v1/traces endpoint                          |

---

## Telemetry 📡

Telemetry is OTLP only and development-opt-in.

- `Source/Worker.ts` lazily imports `Source/Telemetry/Bridge.ts` only when
  `__DEV__` is true and calls `Initialize()`.
- `Source/Telemetry/Bridge.ts` re-exports `CaptureEvent`, `CaptureSpan`,
  `Initialize` and `TraceIdentifier`.
- `CaptureSpan(Name, StartMs, EndMs, Attributes?)` POSTs one `resourceSpans`
  payload to the collector's /v1/traces endpoint with millisecond-to-nanosecond
  timestamps; status code is `2` when `Name` contains `error`, else `1`.
- `CaptureEvent(Name, Properties?)` emits a zero-duration OTLP span named `Name`
  with stringified properties.
- `Initialize()` emits `land:worker:session:start` with `scope` set to
  `self.location.pathname` or `"unknown"`.
- `TraceIdentifier()` caches one 32-hex-character trace id per worker.
- `Source/Worker.ts` emits `land:worker:install` and `land:worker:activate`
  events when `__DEV__` is true.
- `Source/Telemetry/Bridge/Configuration.ts` reads `Capture`, `Emit` and `Pipe`
  once at module load. `Capture` and `Emit` are enabled unless literally
  `"false"`; `Pipe` defaults to `http://127.0.0.1:4318`; an empty `Pipe`
  disables sending. Sending also requires `__DEV__`.
- Land's shared telemetry environment sets `Capture=false` and `Emit=false`, so
  telemetry stays off unless explicitly opted in.
- The bridge does not retry, batch or report failures; `fetch` promises are
  discarded.

---

## Build 🔧

- `pnpm prepublishOnly` runs `sh Source/prepublishOnly.sh`: it sources the
  shared [`Rest`][Rest] ⛱️ binary resolver, resolves the [`Rest`][Rest] ⛱️
  binary, and runs
  `Rest Compile --Input Source --Output Target --Module esmodule --Target esnext --Exclude "node_modules,.d.ts,/test/"`.
- `Rest Compile` is the OXC compiler. It folds the `__DEV__` and `__INCREMENT__`
  provider values into the emitted JavaScript as literals, so `Target/` carries
  no bare identifiers.
- `pnpm Run` runs `sh Source/Run.sh`, which delegates to the same
  `Source/prepublishOnly.sh` compile.
- `Source/Run.sh` and `Source/prepublishOnly.sh` are [`Worker`][Worker] 🍩's own
  scripts; [`Maintain`][Maintain] 💪🏻 owns the build/update/format CLI.
- `pnpm test` runs `vitest --run` over the suites in `Test/`
  (`Test/Worker.test.ts`, `Test/Register.test.ts`, `Test/Load.test.ts`,
  `Test/Policy.test.ts`, `Test/Telemetry.test.ts`, `Test/Telemetry.Dev.test.ts`,
  `Test/Boundary.test.ts`).
- `pnpm type-check` runs `tsc --noEmit -p tsconfig.check.json`.
- `package.json` declares no runtime dependencies; development dependencies
  include `@codeeditorland/rest`, `@types/serviceworker`, `@types/trusted-types`
  and `vitest`.

---

## Configuration ⚙️

| Variable         | Default                  | Description                                                                   |
| :--------------- | :----------------------- | :---------------------------------------------------------------------------- |
| `__DEV__`        | folded by `Rest Compile` | Build-time define; true in development builds, false in production            |
| `__INCREMENT__`  | `"Initial"`              | Build-time define used in `Core-`/`Asset-` cache names and log prefixes       |
| `Capture`        | enabled unless `"false"` | Master telemetry switch in `Source/Telemetry/Bridge/Configuration.ts`         |
| `Emit`           | enabled unless `"false"` | OTLP emit switch                                                              |
| `Pipe`           | `http://127.0.0.1:4318`  | OTLP/HTTP collector base URL; an empty value disables sending                 |
| `BASE_REMOTE`    | worker origin            | Query parameter of the worker URL; used for logging and message-origin checks |
| `window._WORKER` | `/Worker.js`             | Worker script path read by `Source/Worker/Register.ts`                        |
| `TierShim`       | `None`                   | Shim-layer selector; [`Worker`][Worker] 🍩 has no shim-specific modules         |

---

## Related Documentation 📖

- [Architecture.md][Architecture.md] - caching, CSS interception, lifecycle
  and client scripts
- [`Sky`][Sky Architecture] 🌌 -
  UI layer ([`Worker`][Worker] 🍩 consumer)
- [`Wind`][Wind Architecture] 🍃 -
  Service layer ([`Worker`][Worker] 🍩 integration)
- [`Rest`][Rest Architecture] ⛱️ -
  Compiler that produces `Target/`
- [BuildPipeline][BuildPipeline] -
  Build pipeline
- [Polyfills][Polyfills] -
  Polyfill layers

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
[Architecture.md]: https://github.com/CodeEditorLand/Worker/blob/Current/Documentation/GitHub/Architecture.md
[DeepDive.md]: https://github.com/CodeEditorLand/Worker/blob/Current/Documentation/GitHub/DeepDive.md
[BuildPipeline]: https://github.com/CodeEditorLand/Land/blob/Current/Documentation/GitHub/BuildPipeline.md
[Polyfills]: https://github.com/CodeEditorLand/Land/blob/Current/Documentation/GitHub/Polyfills.md
[Sky Architecture]: https://github.com/CodeEditorLand/Sky/blob/Current/Documentation/GitHub/Architecture.md
[Wind Architecture]: https://github.com/CodeEditorLand/Wind/blob/Current/Documentation/GitHub/Architecture.md
[Rest Architecture]: https://github.com/CodeEditorLand/Rest/blob/Current/Documentation/GitHub/Architecture.md
