/**
 * # Worker/Test/Policy.test.ts: pins the WorkerApplication Trusted Types policy
 *
 * @module Test/Policy
 *
 * ## Contract
 *
 * - Creates policy `WorkerApplication` when `window.trustedTypes.createPolicy` exists and stores it at `window._POLICY_WORKER.WorkerApplication`.
 * - `createScriptURL` accepts root-relative `.js`/`.mjs` URLs (with optional query) and rejects everything else with `TypeError`.
 * - Skips creation without throwing when Trusted Types is unavailable.
 * - Reuses an existing policy, and treats an `already exists` `TypeError` as a warning rather than a failure.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Runs the production branch (`__DEV__` is `false` in `vitest.config.ts`).
 */

import { afterEach, describe, expect, it, vi } from "vitest";

async function LoadPolicy(
	TrustedTypes?: unknown,

	InitialPolicy?: unknown,
): Promise<any> {

	const Window: any = {
		_POLICY_WORKER:
			InitialPolicy !== undefined
				? { WorkerApplication: InitialPolicy }

				: undefined,
	};

	if (TrustedTypes !== undefined) Window.trustedTypes = TrustedTypes;

	vi.stubGlobal("window", Window);

	vi.resetModules();

	await import("../Source/Worker/Policy.js");

	return Window;
}

afterEach(() => {
	vi.unstubAllGlobals();

	vi.restoreAllMocks();
});

describe("WorkerApplication policy", () => {
	it("creates and stores the policy with a createScriptURL validator", async () => {
		const CreatePolicy = vi.fn((Name: string, Rules: any) => ({
			createScriptURL: Rules.createScriptURL,

			name: Name,
		}));

		const Window = await LoadPolicy({ createPolicy: CreatePolicy });

		expect(CreatePolicy).toHaveBeenCalledWith(
			"WorkerApplication",

			expect.objectContaining({ createScriptURL: expect.any(Function) }),
		);

		const Policy = Window._POLICY_WORKER.WorkerApplication;

		expect(Policy).toBeDefined();

		expect(Policy.name).toBe("WorkerApplication");

		for (const Url of [
			"/Worker.js",

			"/Worker.mjs",

			"/nested/Worker.js",

			"/Worker.js?BASE_REMOTE=x",

			"/Worker.mjs?a=1&b=2",
		]) {
			expect(Policy.createScriptURL(Url)).toBe(Url);
		}
	});

	it("rejects non-root-relative and non-JavaScript URLs with TypeError", async () => {
		const Window = await LoadPolicy({
			createPolicy: (Name: string, Rules: any) => ({
				createScriptURL: Rules.createScriptURL,

				name: Name,
			}),
		});

		const Policy = Window._POLICY_WORKER.WorkerApplication;

		for (const Url of [
			"https://evil.test/Worker.js",

			"//evil.test/Worker.js",

			"Worker.js",

			"/Worker.ts",

			"/Worker.js.map",

			"/a\\b.js",

			"/a:b.js",

			"",

			"/.js",
		]) {
			expect(() => Policy.createScriptURL(Url)).toThrow(TypeError);
		}
	});

	it("skips creation without throwing when Trusted Types is unavailable", async () => {
		const Window = await LoadPolicy(undefined);

		expect(Window._POLICY_WORKER).toEqual({});

		expect(Window._POLICY_WORKER.WorkerApplication).toBeUndefined();
	});

	it("does not call createPolicy when a policy is already initialized", async () => {
		const Existing = {
			createScriptURL: vi.fn(),
			name: "WorkerApplication",
		};

		const CreatePolicy = vi.fn();

		const Window = await LoadPolicy(
			{ createPolicy: CreatePolicy },

			Existing,
		);

		expect(CreatePolicy).not.toHaveBeenCalled();

		expect(Window._POLICY_WORKER.WorkerApplication).toBe(Existing);
	});

	it("swallows an already-exists TypeError from createPolicy", async () => {
		const CreatePolicy = vi.fn(() => {
			throw new TypeError(
				"Failed to execute 'createPolicy': A policy with the name WorkerApplication already exists.",
			);
		});

		const Window = await LoadPolicy({ createPolicy: CreatePolicy });

		expect(CreatePolicy).toHaveBeenCalledTimes(1);

		expect(Window._POLICY_WORKER.WorkerApplication).toBeUndefined();
	});

	it("swallows other createPolicy failures", async () => {
		const CreatePolicy = vi.fn(() => {
			throw new Error("policy creation failed");
		});

		const Window = await LoadPolicy({ createPolicy: CreatePolicy });

		expect(Window._POLICY_WORKER.WorkerApplication).toBeUndefined();
	});
});
