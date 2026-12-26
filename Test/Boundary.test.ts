/**
 * # Worker/Test/Boundary.test.ts: product-plane boundary gate.
 *
 * @module Test/Boundary
 *
 * ## Contract
 *
 * - `Source and Configuration contain no research/driver artifact references`:
 *   after stripping comments, no `.ts`/`.js` file under `Source/**` or
 *   `Configuration/**` mentions `Keys.json`, `Keys.rs`, `Research/`,
 *   `ResearchKeys`, `Policy.json`, `Schema.json`, `Dictionary.json`,
 *   `Protocol.json`, `Shortcuts.json`, `Classification.json` or
 *   `RouteState.json`.
 * - `no research keys or local classification ledger files`: none of
 *   `Keys.json`, `Keys.rs`, `Classification.json`, `RouteState.json` exists under
 *   `Source/**` or `Configuration/**`.
 * - `package.json declares no research, keys or Water dependency`: dependency
 *   and devDependency names exclude research/keys/water packages.
 * - `README declares the product plane`: README carries `Product plane`.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Reads the repository tree at test time; it does not inspect compiled output
 *   under `Target/` or `node_modules/`.
 * - Comment stripping is lexical (`/* ... *\/` and whole-line `//`); an inline
 *   trailing `//` comment is not stripped.
 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const Here = path.dirname(fileURLToPath(import.meta.url));

const Root = path.resolve(Here, "..");

const Forbidden = [
	"Keys.json",

	"Keys.rs",

	"Research/",

	"ResearchKeys",

	"Policy.json",

	"Schema.json",

	"Dictionary.json",

	"Protocol.json",

	"Shortcuts.json",

	"Classification.json",

	"RouteState.json",
];

const ForbiddenFiles = [
	"Keys.json",

	"Keys.rs",

	"Classification.json",

	"RouteState.json",
];

function Walk(Dir: string, Extensions: string[]): string[] {

	if (!fs.existsSync(Dir)) return [];

	const Out: string[] = [];

	for (const Entry of fs
		.readdirSync(Dir, { withFileTypes: true })
		.sort((Left, Right) =>
			Left.name < Right.name ? -1 : Left.name > Right.name ? 1 : 0,
		)) {
		if (Entry.name === "node_modules" || Entry.name === "Target") continue;

		const Full = path.join(Dir, Entry.name);

		if (Entry.isDirectory()) {
			Out.push(...Walk(Full, Extensions));
		} else if (
			Extensions.some((Extension) => Entry.name.endsWith(Extension))
		) {
			Out.push(Full);
		}
	}

	return Out;
}

function Relative(File: string): string {

	return path.relative(Root, File).replace(/\\/g, "/");
}

describe("Worker product-plane boundary", () => {
	it("Source and Configuration contain no research/driver artifact references", () => {
		const Files = [
			...Walk(path.join(Root, "Source"), [".ts", ".js"]),

			...Walk(path.join(Root, "Configuration"), [".ts", ".js"]),
		];

		expect(Files.length).toBeGreaterThan(0);

		const Hits: string[] = [];

		for (const File of Files) {
			const Code = ((Text: string): string => {
				return Text.replace(/\/\*[\s\S]*?\*\//g, "").replace(
					/^\s*\/\/.*$/gm,

					"",
				);
			})(fs.readFileSync(File, "utf8"));

			for (const Token of Forbidden) {
				if (Code.includes(Token)) {
					Hits.push(`${Relative(File)}:${Token}`);
				}
			}
		}

		expect(Hits).toEqual([]);
	});

	it("no research keys or local classification ledger files", () => {
		expect(
			[
				...Walk(path.join(Root, "Source"), [""]),

				...Walk(path.join(Root, "Configuration"), [""]),
			]
				.filter((File) => ForbiddenFiles.includes(path.basename(File)))
				.map(Relative),
		).toEqual([]);
	});

	it("package.json declares no research, keys or Water dependency", () => {
		const Manifest = JSON.parse(
			fs.readFileSync(path.join(Root, "package.json"), "utf8"),
		) as {
			dependencies?: Record<string, string>;

			devDependencies?: Record<string, string>;
		};

		expect(
			[
				...Object.keys(Manifest.dependencies ?? {}),

				...Object.keys(Manifest.devDependencies ?? {}),
			].filter((Name) =>
				/(^|[/-])(research|keys|water)([/-]|$)|ResearchKeys/i.test(
					Name,
				),
			),
		).toEqual([]);
	});

	it("README declares the product plane", () => {
		expect(fs.readFileSync(path.join(Root, "README.md"), "utf8")).toContain(
			"Product plane",
		);
	});
});
