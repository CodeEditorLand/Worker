/**
 * # Worker/Test/Configuration.test.ts: pins the ESBuild Worker/Target configuration
 *
 * @module Test/Configuration
 *
 * ## Contract
 *
 * - `On` is true for `NODE_ENV=development` or `TAURI_ENV_DEBUG=true`.
 * - Production options minify, drop `debugger` and `console`, and disable sourcemaps; development options keep them.
 * - `Target` injects `__DEV__` and a `DEVELOPMENT-`/`PRODUCTION-` `__INCREMENT__`, sets browser platform and tree-shaking.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Calls the config factories with an empty `BuildOptions`; it does not run an esbuild build.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

async function LoadWorkerConfig(Env: {
	NODE_ENV?: string;

	TAURI_ENV_DEBUG?: string;

	Clean?: string;
}): Promise<any> {

	vi.stubEnv("NODE_ENV", Env.NODE_ENV ?? "production");

	vi.stubEnv("TAURI_ENV_DEBUG", Env.TAURI_ENV_DEBUG ?? "false");

	vi.stubEnv("Clean", Env.Clean ?? "false");

	vi.resetModules();

	return await import("../Source/Configuration/ESBuild/Worker.ts");
}

async function LoadTargetConfig(Env: {
	NODE_ENV?: string;

	TAURI_ENV_DEBUG?: string;

	Clean?: string;
}): Promise<any> {

	vi.stubEnv("NODE_ENV", Env.NODE_ENV ?? "production");

	vi.stubEnv("TAURI_ENV_DEBUG", Env.TAURI_ENV_DEBUG ?? "false");

	vi.stubEnv("Clean", Env.Clean ?? "false");

	vi.resetModules();

	const Module = await import("../Source/Configuration/ESBuild/Target.ts");

	return await Module.default({} as any);
}

afterEach(() => {
	vi.unstubAllEnvs();

	vi.restoreAllMocks();
});

describe("ESBuild configuration", () => {
	it("uses production options by default", async () => {
		const Module = await LoadWorkerConfig({});

		expect(Module.On).toBe(false);

		expect(Module.default.minify).toBe(true);

		expect(Module.default.drop).toEqual(["debugger"]);

		expect(Module.default.sourcemap).toBe(false);

		expect(Module.default.legalComments).toBe("none");

		const Target = await LoadTargetConfig({});

		expect(Target.define.__DEV__).toBe("false");

		expect(Target.define.__INCREMENT__).toMatch(/^"PRODUCTION-[0-9A-Z]+"$/);

		expect(Target.drop).toEqual(["debugger", "console"]);

		expect(Target.platform).toBe("browser");

		expect(Target.treeShaking).toBe(true);
	});

	it("enables development options for NODE_ENV=development", async () => {
		const Module = await LoadWorkerConfig({ NODE_ENV: "development" });

		expect(Module.On).toBe(true);

		expect(Module.default.minify).toBe(false);

		expect(Module.default.drop).toEqual([]);

		expect(Module.default.sourcemap).toBe(true);

		expect(Module.default.legalComments).toBe("inline");

		const Target = await LoadTargetConfig({ NODE_ENV: "development" });

		expect(Target.define.__DEV__).toBe("true");

		expect(Target.define.__INCREMENT__).toMatch(
			/^"DEVELOPMENT-[0-9A-Z]+"$/,
		);

		expect(Target.drop).toEqual([]);

		expect(Target.treeShaking).toBe(false);
	});

	it("enables development options for TAURI_ENV_DEBUG=true", async () => {
		const Module = await LoadWorkerConfig({ TAURI_ENV_DEBUG: "true" });

		expect(Module.On).toBe(true);

		const Target = await LoadTargetConfig({ TAURI_ENV_DEBUG: "true" });

		expect(Target.define.__DEV__).toBe("true");
	});

	it("reports Clean only when Clean=true", async () => {
		const Off = await LoadWorkerConfig({ Clean: "false" });

		expect(Off.Clean).toBe(false);

		const On = await LoadWorkerConfig({ Clean: "true" });

		expect(On.Clean).toBe(true);
	});
});
