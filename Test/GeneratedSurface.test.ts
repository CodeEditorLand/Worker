/**
 * # Worker/Test/GeneratedSurface.test.ts: pins the generated surface tree
 *
 * @module GeneratedSurface Tests
 *
 * ## Contract
 *
 * - Proves the generated `Configuration/Generated/SurfaceTable.ts` registry
 *   indexes every shared row and the authored override scaffold resolves a
 *   generated ID with `Passthrough`/`Generated` defaults.
 *
 * ## Limits
 *
 * - Reads the generated tree on disk; it does not invoke `Water Emit`.
 * - Does not assert the exact row count so the shared table can grow.
 */

import { describe, expect, it } from "vitest";

import {
	FindSurface,
	SURFACE_BY_ID,
	SURFACE_IDS,
	SURFACE_TABLE,
} from "../Configuration/Generated/SurfaceTable.js";
import { OVERRIDES, ResolveSurface } from "../Configuration/Override/Module.js";

/** Suite proving the generated surface registry and override scaffold agree. */
describe("GeneratedSurface", () => {
	/** Asserts every generated row is reachable through the typed registry. */
	it("registers every shared surface row", () => {
		expect(SURFACE_TABLE.length).toBeGreaterThan(0);

		expect(SURFACE_IDS.length).toBe(SURFACE_TABLE.length);

		for (const Row of SURFACE_TABLE) {
			expect(FindSurface(Row.id)).toBe(Row);

			expect(SURFACE_BY_ID[Row.id]).toBe(Row);
		}
	});

	/** Asserts the override scaffold resolves a generated ID with defaults. */
	it("resolves a generated surface with override defaults", () => {
		const First = SURFACE_TABLE[0];

		expect(First).toBeDefined();

		if (First === undefined) {
			return;
		}

		const Resolved = ResolveSurface(First.id);

		expect(Resolved?.entry).toBe(First);

		expect(Resolved?.provider).toBe("Passthrough");

		expect(Resolved?.state).toBe("Generated");

		expect(OVERRIDES).toEqual([]);
	});
});
