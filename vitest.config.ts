/**
 * # Worker/vitest.config.ts: vitest configuration for the Worker suite
 *
 * @module Worker/vitest.config
 *
 * ## Contract
 *
 * - Defines `__DEV__` as `"false"` and `__INCREMENT__` as `"test"` for every test, so the suite runs the production branch.
 * - Includes only `.test.ts` files under `Test/` recursively.
 * - Pins the transform tsconfig to `./tsconfig.check.json` so Vite's oxc
 *   transform reads the Worker project config instead of failing to resolve the
 *   workspace base (`@playform/build/tsconfig`).
 *
 * ## Limits
 *
 * - Does not configure coverage, environment or path aliases; defaults apply.
 * - Tests outside `Test/` are not collected.
 */

import { defineConfig } from "vitest/config";

export default defineConfig({
	define: {
		__DEV__: "false",

		__INCREMENT__: '"test"',
	},

	test: {
		include: ["Test/**/*.test.ts"],
	},

	tsconfig: "./tsconfig.check.json",
});
