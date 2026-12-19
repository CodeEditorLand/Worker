/**
 * # Worker/vitest.config.ts: vitest configuration for the Worker suite
 *
 * @module Worker/vitest.config
 *
 * ## Contract
 *
 * - Defines `__DEV__` as `"false"` and `__INCREMENT__` as `"test"` for every test, so the suite runs the production branch.
 * - Includes only `.test.ts` files under `Test/` recursively.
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
});
