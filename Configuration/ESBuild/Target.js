export const On = (await import("./Worker.js")).On;

export default async (Current) => (await import("deepmerge-ts")).deepmerge((await import("./Worker.js")).default, {
	define: {
		__DEV__: On ? "true" : "false",
		__INCREMENT__: `"${`${On ? "DEVELOPMENT" : "PRODUCTION"}-${(await import("ulid")).ulid()}`}"`
	},
	drop: On ? [] : ["console"],
	entryPoints: (await import("@playform/build/Target/Function/Entry.js")).default(Current, ["Source/Configuration/*"]),
	logOverride: { "suspicious-logical-operator": "silent" },
	outbase: "Source",
	outdir: "Target",
	platform: "browser",
	treeShaking: !On
});
