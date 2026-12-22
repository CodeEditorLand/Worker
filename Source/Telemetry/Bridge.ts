/**
 * # Worker/Source/Telemetry/Bridge.ts: service-worker OTLP capture bridge.
 *
 * @module Worker/Telemetry/Bridge
 *
 * ## Contract
 *
 * - `CaptureEvent(Name, Properties?) -> void`: emits a zero-duration OTLP span named `Name` with `Properties` stringified as attributes.
 * - `CaptureSpan(Name, StartMs, EndMs, Attributes?) -> void`: POSTs one `resourceSpans` payload to `<Pipe>/v1/traces` with millisecond-to-nanosecond timestamps; status `2` when `Name` contains `error`, else `1`.
 * - `Initialize() -> void`: emits `land:worker:session:start` with `scope` set to `self.location.pathname` or `"unknown"`.
 * - `TraceIdentifier() -> string`: caches one 32-hex-character trace ID per worker from `crypto.getRandomValues`.
 * - `MUST NOT` send when `__DEV__` is false, when `Capture` or `Emit` is the string `"false"`, or when `Pipe` is empty (mechanism: early return).
 * - Configuration MUST come from `import.meta.env` with defaults `Pipe=http://127.0.0.1:4318`, `Capture`/`Emit` true.
 *
 * ## Limits
 *
 * - Does not retry, batch, or report failures; `fetch` promises are discarded.
 * - `Initialize` does not register an error listener; it only captures the session-start span.
 * - Flags are read once at module load and compared only against the literal `"false"`; `0` or `off` count as enabled.
 * - An empty `Pipe` disables sending; `Pipe` is otherwise not validated and is used as-is with a trailing slash trimmed.
 */

/** Build-time flag; telemetry sends only when true. */
declare const __DEV__: boolean;

/** Arbitrary event properties merged into span attributes. */
type Properties = Record<string, unknown>;

/** `import.meta.env` when available, otherwise an empty environment. */
const ImportEnv =
	(typeof import.meta !== "undefined" &&
		(import.meta as unknown as Record<string, unknown>)["env"]) ||
	({} as Record<string, string | undefined>);

/** Read one environment key with a fallback; missing values use the fallback, empty values are preserved. */
const ReadEnv = (Key: string, Fallback: string): string =>
	((ImportEnv as Record<string, string | undefined>)[Key] as
		string | undefined) ?? Fallback;

/** Master telemetry switch: false only when `Capture` is literally `"false"`. */
const TelemetryCaptureEnabled = ReadEnv("Capture", "true") !== "false";

/** OTLP span switch: capture enabled and `Emit` is not `"false"`. */
const Emit = TelemetryCaptureEnabled && ReadEnv("Emit", "true") !== "false";

/** OTLP HTTP collector base URL. */
const Pipe = ReadEnv("Pipe", "http://127.0.0.1:4318");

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

/** Current wall-clock time in milliseconds for a span timestamp. */
const NowMs = (): number =>
	typeof performance !== "undefined" && typeof performance.now === "function"
		? performance.now()

		: Date.now();

/** Emit one OTLP span for a named event with optional attributes. */
export const CaptureEvent = (
	Name: string,

	Properties: Properties = {},
): void => {

	if (!Emit || !__DEV__ || Pipe === "") return;

	const Attributes: Array<readonly [string, string]> = Object.entries(
		Properties,
	).map(([Key, Value]) => [Key, String(Value)] as const);

	const At = NowMs();

	CaptureSpan(Name, At, At, Attributes);
};

/** Send one OTLP span when enabled; status is `2` for names containing `error`, else `1`. */
export const CaptureSpan = (
	Name: string,

	StartMs: number,

	EndMs: number,

	Attributes: ReadonlyArray<readonly [string, string]> = [],
): void => {

	if (!Emit || !__DEV__ || Pipe === "") return;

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

/** Emit the worker session-start span with the current pathname or `unknown`. */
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
