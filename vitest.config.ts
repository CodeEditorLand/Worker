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
