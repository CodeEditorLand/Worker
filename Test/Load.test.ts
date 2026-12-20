/**
 * # Worker/Test/Load.test.ts: pins the window._LOAD_CSS_WORKER stylesheet loader
 *
 * @module Test/Load
 *
 * ## Contract
 *
 * - `window._LOAD_CSS_WORKER(CSS)` appends a `<link rel="stylesheet" type="text/css">` whose href adds `Skip=Intercept` with `?` or `&`.
 * - Does not append a duplicate link for the same href.
 * - Removes the link when it fails to load and swallows DOM errors.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Uses a minimal fake document; it does not exercise a real browser DOM.
 * - Runs the production branch (`__DEV__` is `false` in `vitest.config.ts`).
 */

import { afterEach, describe, expect, it, vi } from "vitest";

async function LoadCss(): Promise<{
	window: any;

	links: any[];

	querySelector: ReturnType<typeof vi.fn>;

	createElement: ReturnType<typeof vi.fn>;

	appendChild: ReturnType<typeof vi.fn>;
}> {
	const Links: any[] = [];

	const QuerySelector = vi.fn((Selector: string) => {
		const Prefix = 'link[href="';

		const Suffix = '"]';

		if (!Selector.startsWith(Prefix) || !Selector.endsWith(Suffix)) return null;

		const Raw = Selector.slice(Prefix.length, -Suffix.length);

		const Value = Raw.replace(/\\(.)/g, "$1");

		return Links.find((Link) => Link.href === Value) ?? null;
	});

	const CreateElement = vi.fn((Tag: string) => {
		const Link: any = {
			tagName: Tag,

			rel: "",

			type: "",

			href: "",

			onerror: null,

			onload: null,

			removed: false,

			remove: vi.fn(() => {
				Link.removed = true;

				const Index = Links.indexOf(Link);

				if (Index >= 0) Links.splice(Index, 1);
			}),
		};

		return Link;
	});

	const AppendChild = vi.fn((Node: any) => {
		Links.push(Node);
	});

	const Document = {
		querySelector: QuerySelector,

		createElement: CreateElement,

		head: { appendChild: AppendChild },
	};

	const Window: any = {};

	vi.stubGlobal("window", Window);

	vi.stubGlobal("document", Document);

	vi.resetModules();

	await import("../Source/Worker/CSS/Load.js");

	return {
		window: Window,

		links: Links,

		querySelector: QuerySelector,

		createElement: CreateElement,

		appendChild: AppendChild,
	};
}

afterEach(() => {
	vi.unstubAllGlobals();

	vi.restoreAllMocks();
});

describe("window._LOAD_CSS_WORKER", () => {
	it("appends a stylesheet link with Skip=Intercept and dedupes it", async () => {
		const Harness = await LoadCss();

		expect(Harness.window._LOAD_CSS_WORKER).toBeTypeOf("function");

		Harness.window._LOAD_CSS_WORKER("/Static/Application/theme.css");

		expect(Harness.createElement).toHaveBeenCalledWith("link");

		expect(Harness.links).toHaveLength(1);

		const Link = Harness.links[0];

		expect(Link.rel).toBe("stylesheet");

		expect(Link.type).toBe("text/css");

		expect(Link.href).toBe(
			"/Static/Application/theme.css?Skip=Intercept",
		);

		expect(Harness.appendChild).toHaveBeenCalledWith(Link);

		Harness.window._LOAD_CSS_WORKER("/Static/Application/theme.css");

		expect(Harness.createElement).toHaveBeenCalledTimes(1);

		expect(Harness.appendChild).toHaveBeenCalledTimes(1);

		expect(Harness.links).toHaveLength(1);
	});

	it("uses & when the CSS URL already has a query", async () => {
		const Harness = await LoadCss();

		Harness.window._LOAD_CSS_WORKER("/Static/Application/theme.css?v=1");

		expect(Harness.links[0].href).toBe(
			"/Static/Application/theme.css?v=1&Skip=Intercept",
		);
	});

	it("removes the link when it fails to load", async () => {
		const Harness = await LoadCss();

		Harness.window._LOAD_CSS_WORKER("/Static/Application/theme.css");

		const Link = Harness.links[0];

		Link.onerror(new Error("load failed"));

		expect(Link.remove).toHaveBeenCalledTimes(1);

		expect(Link.removed).toBe(true);

		expect(Harness.links).toHaveLength(0);
	});

	it("does not remove the link when it loads", async () => {
		const Harness = await LoadCss();

		Harness.window._LOAD_CSS_WORKER("/Static/Application/theme.css");

		const Link = Harness.links[0];

		Link.onload();

		expect(Link.remove).not.toHaveBeenCalled();

		expect(Harness.links).toHaveLength(1);
	});

	it("escapes quotes and backslashes in the duplicate selector", async () => {
		const Harness = await LoadCss();

		Harness.window._LOAD_CSS_WORKER('/Static/Application/a".css');

		expect(Harness.querySelector).toHaveBeenCalledWith(
			'link[href="/Static/Application/a\\".css?Skip=Intercept"]',
		);

		Harness.window._LOAD_CSS_WORKER('/Static/Application/a".css');

		expect(Harness.links).toHaveLength(1);

		expect(Harness.appendChild).toHaveBeenCalledTimes(1);
	});

	it("swallows DOM errors without appending a link", async () => {
		const Harness = await LoadCss();

		Harness.querySelector.mockImplementation(() => {
			throw new Error("bad selector");
		});

		expect(() =>
			Harness.window._LOAD_CSS_WORKER("/Static/Application/theme.css"),
		).not.toThrow();

		expect(Harness.createElement).not.toHaveBeenCalled();

		expect(Harness.appendChild).not.toHaveBeenCalled();
	});
});
