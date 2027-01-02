/**
 * # Worker/vitest.config.ts: vitest configuration for the Worker suite
 *
 * @module Worker/vitest.config
 *
 * ## Contract
 *
 * - Defines `__DEV__` as `"false"` and `__INCREMENT__` as `"test"` for every test, so the suite runs the production branch.
 * - Includes only `.test.ts` files under `Test/` recursively.
 * - Resolves `@codeeditorland/common/Target/Function` to the authored Common TypeScript source so tests do not depend on a built `Common/Target` tree.
 * - Pins the transform tsconfig to `./tsconfig.check.json` so Vite's oxc
 *   transform reads the Worker project config instead of discovering the
 *   workspace-level `jsconfig.json`.
 *
 * ## Limits
 *
 * - Does not configure coverage, environment or other path aliases; defaults apply.
 * - Tests outside `Test/` are not collected.
 */

import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
	define: {
		__DEV__: "false",

		__INCREMENT__: '"test"',
	},

	resolve: {
		alias: {
			"@codeeditorland/common/Target/Function": fileURLToPath(
				new URL("../Common/TypeScript/Function", import.meta.url),
			),
		},
	},

	test: {
		include: ["Test/**/*.test.ts"],
	},

	tsconfig: "./tsconfig.check.json",
});
