import type { BuildOptions } from "esbuild";

export const On = (await import("./Worker.js")).On;

/**
 * @module ESBuild
 *
 */
export default async (Current: BuildOptions): Promise<BuildOptions> =>
	(await import("deepmerge-ts")).deepmerge<[BuildOptions, BuildOptions]>(
		(await import("./Worker.js")).default,

		{
			define: {
				__DEV__: On ? "true" : "false",

				__INCREMENT__: `"${`${On ? "DEVELOPMENT" : "PRODUCTION"}-${(await import("ulid")).ulid()}`}"`,
			},

			drop: On ? [] : ["debugger", "console"],

			entryPoints: (
				await import("@playform/build/Target/Function/Entry.js")
			).default(Current, ["Source/Configuration/*"]),

			logOverride: { "suspicious-logical-operator": "silent" },

			outbase: "Source",

			outdir: "Target",

			platform: "browser",

			treeShaking: !On,
		},
	);
