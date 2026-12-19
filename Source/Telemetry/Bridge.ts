/**
 * # Worker/Source/Telemetry/Bridge.ts: service-worker PostHog and OTLP capture bridge.
 *
 * @module Worker/Telemetry/Bridge
 *
 * ## Contract
 *
 * - `CaptureEvent(Name, Properties?) -> void`: POSTs one event to `<Beam>/capture/` with `api_key: Authorize`, `distinct_id`, `$trace_id`, and base `$*` properties; `keepalive: true`; failures are swallowed.
 * - `CaptureSpan(Name, StartMs, EndMs, Attributes?) -> void`: POSTs one `resourceSpans` payload to `<Pipe>/v1/traces` with millisecond-to-nanosecond timestamps; status `2` when `Name` contains `error`, else `1`.
 * - `Initialize() -> void`: emits `land:worker:session:start` with `scope` set to `self.location.pathname` or `"unknown"`.
 * - `TraceIdentifier() -> string`: caches one 32-hex-character trace ID per worker from `crypto.getRandomValues`.
 * - `MUST NOT` send when `__DEV__` is false, when `Capture`, `Report`, or `Emit` (per pipe) is the string `"false"`, or when `Authorize` is empty (PostHog only) (mechanism: early return).
 * - Configuration MUST come from `import.meta.env` with defaults `Beam=https://eu.i.posthog.com`, `Pipe=http://127.0.0.1:4318`, `Capture`/`Report`/`Emit` true, `Authorize=""`, `Brand=""`.
 *
 * ## Limits
 *
 * - Does not retry, batch, or report failures; `fetch` promises are discarded.
 * - `Initialize` does not register an error listener; it only captures the session-start event.
 * - Flags are read once at module load and compared only against the literal `"false"`; `0` or `off` count as enabled.
 * - `distinct_id` falls back to the constant `land-dev-worker-shared`; there is no per-install identity.
 * - `CaptureSpan` does not validate `Pipe` or `Authorize`; an empty `Pipe` yields a relative `/v1/traces` fetch.
 */

/** Build-time flag; telemetry sends only when true. */
declare const __DEV__: boolean;

/** Arbitrary PostHog event properties merged into the base payload. */
type Properties = Record<string, unknown>;

/** `import.meta.env` when available, otherwise an empty environment. */
const ImportEnv =
	(typeof import.meta !== "undefined" &&
		(import.meta as unknown as Record<string, unknown>)["env"]) ||
	({} as Record<string, string | undefined>);

/** Read one environment key with a fallback; empty/missing values use the fallback. */
const ReadEnv = (Key: string, Fallback: string): string =>
	((ImportEnv as Record<string, string | undefined>)[Key] as
		string | undefined) ?? Fallback;

/** Master telemetry switch: false only when `Capture` is literally `"false"`. */
const TelemetryCaptureEnabled = ReadEnv("Capture", "true") !== "false";

/** PostHog event switch: capture enabled and `Report` is not `"false"`. */
const PostHogEnabled =
	TelemetryCaptureEnabled && ReadEnv("Report", "true") !== "false";

/** OTLP span switch: capture enabled and `Emit` is not `"false"`. */
const Emit = TelemetryCaptureEnabled && ReadEnv("Emit", "true") !== "false";

/** PostHog API key; an empty key disables `CaptureEvent`. */
const Authorize = ReadEnv("Authorize", "");

/** PostHog ingest base URL. */
const Beam = ReadEnv("Beam", "https://eu.i.posthog.com");

/** OTLP HTTP collector base URL. */
const Pipe = ReadEnv("Pipe", "http://127.0.0.1:4318");

/** Optional distinct-id override; empty falls back to the shared dev id. */
const Brand = ReadEnv("Brand", "");

/** Brand when configured, otherwise the shared dev distinct id. */
const ResolveDistinctIdentifier = (): string => {
	if (Brand.length > 0) return Brand;

	return "land-dev-worker-shared";
};

/** Generate `Bytes` random bytes as lowercase hex via `crypto.getRandomValues`. */
const RandomHex = (Bytes: number): string => {
	const Buf = new Uint8Array(Bytes);

	crypto.getRandomValues(Buf);

	return Array.from(Buf, (B) => B.toString(16).padStart(2, "0")).join("");
};

/** Cached per-worker trace id, created on first use. */
let TraceIdentifierCached: string | undefined;

/** Return the cached 32-hex-character trace id, generating it once. */
export const TraceIdentifier = (): string => {
	if (!TraceIdentifierCached) TraceIdentifierCached = RandomHex(16);

	return TraceIdentifierCached;
};

/** Send one PostHog event when enabled; failures are swallowed. */
export const CaptureEvent = (
	Name: string,

	Properties: Properties = {},
): void => {
	if (!PostHogEnabled || !__DEV__) return;

	if (!Authorize) return;

	const Body = JSON.stringify({
		api_key: Authorize,
		distinct_id: ResolveDistinctIdentifier(),
		event: Name,
		properties: {
			$app: "fiddee",
			$app_version: "0.0.1",
			$build_mode: "debug",
			$component: "worker",
			$tier: "worker",
			$lib: "land-worker-telemetry",
			$trace_id: TraceIdentifier(),
			...Properties,
		},
		timestamp: new Date().toISOString(),
	});

	void fetch(`${Beam}/capture/`, {
		body: Body,
		headers: { "Content-Type": "application/json" },
		keepalive: true,
		method: "POST",
	}).catch(() => {});
};

/** Send one OTLP span when enabled; status is `2` for names containing `error`, else `1`. */
export const CaptureSpan = (
	Name: string,

	StartMs: number,

	EndMs: number,

	Attributes: ReadonlyArray<readonly [string, string]> = [],
): void => {
	if (!Emit || !__DEV__) return;

	const SpanIdentifier = RandomHex(8);

	const TraceIdentifierResolved = TraceIdentifier();

	const StatusCode = Name.includes("error") ? 2 : 1;

	const StartNano = String(BigInt(Math.floor(StartMs)) * 1_000_000n);

	const EndNano = String(BigInt(Math.floor(EndMs)) * 1_000_000n);

	const Body = JSON.stringify({
		resourceSpans: [
			{
				resource: {
					attributes: [
						{
							key: "service.name",
							value: { stringValue: "land-editor-worker" },
						},
						{
							key: "service.version",
							value: { stringValue: "0.0.1" },
						},
						{ key: "land.tier", value: { stringValue: "worker" } },
					],
				},
				scopeSpans: [
					{
						scope: { name: "land.worker", version: "1.0.0" },
						spans: [
							{
								attributes: Attributes.map(([Key, Value]) => ({
									key: Key,
									value: { stringValue: Value },
								})),
								endTimeUnixNano: EndNano,
								kind: 1,
								name: Name,
								spanId: SpanIdentifier,
								startTimeUnixNano: StartNano,
								status: { code: StatusCode },
								traceId: TraceIdentifierResolved,
							},
						],
					},
				],
			},
		],
	});

	void fetch(`${Pipe.replace(/\/$/, "")}/v1/traces`, {
		body: Body,
		headers: { "Content-Type": "application/json" },
		keepalive: true,
		method: "POST",
	}).catch(() => {});
};

/** Emit the worker session-start event with the current pathname or `unknown`. */
export const Initialize = (): void => {
	CaptureEvent("land:worker:session:start", {
		scope:
			typeof self !== "undefined" &&
			(self as { location?: Location }).location
				? (self as { location: Location }).location.pathname
				: "unknown",
	});
};

/** Named capture helpers exported together for default-import callers. */
export default { CaptureEvent, CaptureSpan, Initialize, TraceIdentifier };
