# Worker - TypeScript Service Worker Element

[Worker][Worker] 🍩 provides the service worker runtime for CodeEditorLand: it
caches the workbench shell and `/Static/Application/*` assets, intercepts CSS
module requests into a JavaScript module that loads a `<link>`, and provides
navigation fallback.

Refer to [Architecture.md][Architecture.md] for the layer map and
[DeepDive.md][DeepDive.md] for module-level details.

---

## Table of Contents 📑

1. [Current shape](#current-shape)
2. [Source map](#source-map)
3. [Boundaries](#boundaries)
4. [Shim Compatibility](#shim-compatibility)
5. [Related Documentation](#related-documentation)

---

## Current shape 🧭

- **Two caches per build increment.** `Source/Worker.ts` names caches
  `Core-<INCREMENT>` and `Asset-<INCREMENT>` from the `__INCREMENT__` define;
  activation deletes every cache not in `CACHE`.
- **Network-first navigations.** The `fetch` handler serves
  `request.mode === "navigate"` network-first with a `Core-<INCREMENT>` fallback
  and a `503` text response when both fail.
- **Cache-first assets.** `/Static/Application/*` requests are served from
  `Asset-<INCREMENT>`; `Skip=Intercept` requests are cache-first in the same
  cache.
- **CSS interception.** `/Static/Application/*.css` without `Skip=Intercept` is
  answered with `window._LOAD_CSS_WORKER('<path>'); export default {};`;
  `Source/Worker/CSS/Load.ts` appends `<link rel="stylesheet" type="text/css">`
  with `Skip=Intercept`.
- **Trusted Types policy.** `Source/Worker/Policy.ts` creates
  `WorkerApplication` on `window._POLICY_WORKER.WorkerApplication`;
  `Source/Worker/Register.ts` uses `createScriptURL` when `window.trustedTypes`
  exists.
- **Registration.** `Source/Worker/Register.ts` registers `window._WORKER`
  (default `/Worker.js`) at the scope root with `type: "module"`, sets
  `sessionStorage.WorkerRegistered` after `ready`, reloads at most once through
  `sessionStorage.WorkerReload`, and runs one guarded `CheckForUpdate` per page
  load.
- **Telemetry.** OTLP only, development-opt-in; `Source/Worker.ts` imports
  `Source/Telemetry/Bridge.ts` only when `__DEV__` is true.
- **Build scripts.** Worker keeps `Source/Run.sh` (delegates to the compile) and
  `Source/prepublishOnly.sh` (`Rest Compile --Input Source --Output Target`);
  [Maintain][Maintain] 💪🏻 owns the build/update/format CLI.

## Source map 🗺️

| Path                                         | Role                                                                                       |
| -------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `Source/Worker.ts`                           | Service worker entry: install, activate, fetch and message handlers; lazy telemetry import |
| `Source/Worker/Policy.ts`                    | Creates the `WorkerApplication` Trusted Types policy                                       |
| `Source/Worker/Policy/WorkerApplication.ts`  | Policy shape (`createScriptURL`)                                                           |
| `Source/Worker/CSS/Load.ts`                  | Installs `window._LOAD_CSS_WORKER`; appends and dedupes `<link>` elements                  |
| `Source/Worker/Register.ts`                  | Registers the worker, applies Trusted Types, handles the one-time reload and update check  |
| `Source/Telemetry/Bridge.ts`                 | OTLP bridge barrel (`CaptureEvent`, `CaptureSpan`, `Initialize`, `TraceIdentifier`)        |
| `Source/Telemetry/Bridge/Configuration.ts`   | `Capture`, `Emit` and `Pipe` configuration read once at module load                        |
| `Source/Telemetry/Bridge/CaptureEvent.ts`    | Zero-duration OTLP span for a named event                                                  |
| `Source/Telemetry/Bridge/CaptureSpan.ts`     | One `resourceSpans` POST with millisecond-to-nanosecond timestamps                         |
| `Source/Telemetry/Bridge/Initialize.ts`      | Emits the `land:worker:session:start` span                                                 |
| `Source/Telemetry/Bridge/NowMs.ts`           | `performance.now()` or `Date.now()` clock                                                  |
| `Source/Telemetry/Bridge/RandomHex.ts`       | Lowercase random hex bytes via `crypto.getRandomValues`                                    |
| `Source/Telemetry/Bridge/TraceIdentifier.ts` | One cached 32-hex-character trace id per worker                                            |
| `Source/Export.ts`                           | Export dialect and payload contracts                                                       |
| `Source/prepublishOnly.sh`                   | `Rest Compile` from `Source` to `Target`                                                   |
| `Source/Run.sh`                              | Dev loop delegating to `Source/prepublishOnly.sh`                                          |

## Boundaries 🚧

- [`Sky`][Sky] 🌌 owns registration: it loads the Worker's compiled CSS loader,
  Trusted Types policy and registration scripts in that order, and sets
  `window._WORKER` with `BASE_REMOTE`. The sources are
  `Source/Worker/CSS/Load.ts`, `Source/Worker/Policy.ts` and
  `Source/Worker/Register.ts`.
- [`Rest`][Rest] ⛱️ owns compilation: `Rest Compile` (OXC) compiles `Source/` to
  `Target/` and folds `__DEV__` and `__INCREMENT__`; [Worker][Worker] 🍩 has no
  runtime dependencies.
- [Mountain][Mountain] ⛰️ and [`Sky`][Sky] 🌌 serve the `/Static/Application/*`
  tree that Worker caches; [Worker][Worker] 🍩 does not generate assets.
- [Worker][Worker] 🍩 does not handle requests outside navigations,
  `Skip=Intercept` and `/Static/Application/*`; it leaves them to the browser.
- Telemetry is OTLP only and development-opt-in; there is no analytics or
  tracking.
- The service worker scope is `/`; one worker per origin serves every
  [`Sky`][Sky] 🌌 page on that origin.

## Shim Compatibility ⚙️

| 🟠 Low-Level Shim             | 🔵 Coverage Shim                |
| ----------------------------- | ------------------------------- |
| Tier: `TierShim=Own\|Preempt` | Tier: `TierShim=Proxy\|Replace` |
| Engine prototype hooks        | Service routing + audit         |

> [Worker][Worker] 🍩 has no shim-specific modules. It is a service worker, so
> it is not affected by engine hooks. `TierShim` selects no interception in this
> Element (default: `None` - zero overhead).

## Related Documentation 📖

- [Architecture.md][Architecture.md] - caching, CSS interception, lifecycle and
  client scripts
- [DeepDive.md][DeepDive.md] - advanced component details, telemetry, build and
  configuration
- [`Sky`][Sky] 🌌 - UI layer ([Worker][Worker] 🍩 consumer)
- [`Wind`][Wind] 🍃 - service layer ([Worker][Worker] 🍩 integration)
- [`Rest`][Rest] ⛱️ - compiler that produces `Target/`
- [BuildPipeline][BuildPipeline] - build pipeline
- [Polyfills][Polyfills] - polyfill layers

---

**Project Maintainers:** Source Open
([Source/Open@Editor.Land](mailto:Source/Open@Editor.Land)) |
[GitHub Repository](https://github.com/CodeEditorLand/Worker) |
[Report an Issue](https://github.com/CodeEditorLand/Worker/issues)

---

## Reference Links 🔗

[Air]:
	https://github.com/CodeEditorLand/Air/blob/Current/Documentation/GitHub/README.md
[Cache]:
	https://github.com/CodeEditorLand/Cache/blob/Current/Documentation/GitHub/README.md
[Cocoon]:
	https://github.com/CodeEditorLand/Cocoon/blob/Current/Documentation/GitHub/README.md
[Common]:
	https://github.com/CodeEditorLand/Common/blob/Current/Documentation/GitHub/README.md
[Echo]:
	https://github.com/CodeEditorLand/Echo/blob/Current/Documentation/GitHub/README.md
[Editor]: https://github.com/DependencyCodeEditorLand/Editor
[Exchange]:
	https://github.com/CodeEditorLand/Exchange/blob/Current/Documentation/GitHub/README.md
[Grove]:
	https://github.com/CodeEditorLand/Grove/blob/Current/Documentation/GitHub/README.md
[Land]: https://github.com/CodeEditorLand/Land
[Maintain]:
	https://github.com/CodeEditorLand/Maintain/blob/Current/Documentation/GitHub/README.md
[Mist]:
	https://github.com/CodeEditorLand/Mist/blob/Current/Documentation/GitHub/README.md
[Mountain]:
	https://github.com/CodeEditorLand/Mountain/blob/Current/Documentation/GitHub/README.md
[Rest]:
	https://github.com/CodeEditorLand/Rest/blob/Current/Documentation/GitHub/README.md
[SideCar]:
	https://github.com/CodeEditorLand/SideCar/blob/Current/Documentation/GitHub/README.md
[Sky]:
	https://github.com/CodeEditorLand/Sky/blob/Current/Documentation/GitHub/README.md
[Vine]:
	https://github.com/CodeEditorLand/Vine/blob/Current/Documentation/GitHub/README.md
[Water]: https://github.com/CodeEditorLand/Water
[Wind]:
	https://github.com/CodeEditorLand/Wind/blob/Current/Documentation/GitHub/README.md
[Worker]:
	https://github.com/CodeEditorLand/Worker/blob/Current/Documentation/GitHub/README.md
[Architecture.md]:
	https://github.com/CodeEditorLand/Worker/blob/Current/Documentation/GitHub/Architecture.md
[DeepDive.md]:
	https://github.com/CodeEditorLand/Worker/blob/Current/Documentation/GitHub/DeepDive.md
[BuildPipeline]:
	https://github.com/CodeEditorLand/Land/blob/Current/Documentation/GitHub/BuildPipeline.md
[Polyfills]:
	https://github.com/CodeEditorLand/Land/blob/Current/Documentation/GitHub/Polyfills.md
