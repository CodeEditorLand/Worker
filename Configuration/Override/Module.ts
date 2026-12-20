/**
 * # Worker::Override::Module: authored override rows for generated surfaces
 *
 * ## Contract
 *
 * - `OverrideRow`: one authored override row keyed by an exact generated `SurfaceID`.
 * - `OVERRIDES`: authored override rows; empty until legacy hand tables are wrapped.
 * - `FindOverride(<Surface>) -> OverrideRow | undefined`: lookup by generated surface ID.
 * - `ResolveSurface(<Surface>) -> ResolvedSurface | undefined`: joins a generated
 *   `SurfaceRow` with its override defaults (`Provider = "Passthrough"`,
 *   `State = "Generated"` when no override exists).
 *
 * ## Limits
 *
 * - Scaffold only: no legacy hand table is wrapped yet and no parity fixture
 *   exercises the resolved rows.
 */
import { FindSurface } from "../Generated/SurfaceTable.js";

import type {
	SurfaceID,
	SurfaceRow,
} from "../Generated/SurfaceTable.js";

/** One authored override row keyed by an exact generated surface ID. */
export interface OverrideRow {

	readonly surface: SurfaceID;

	readonly provider: string;

	readonly state: string;
}

/** Authored override rows; empty until legacy hand tables are wrapped. */
export const OVERRIDES: readonly OverrideRow[] = [];

/** One generated surface resolved with its override defaults. */
export interface ResolvedSurface {

	readonly entry: SurfaceRow;

	readonly provider: string;

	readonly state: string;
}

/** Finds the authored override row for a generated surface ID, if any. */
export function FindOverride(Surface: SurfaceID): OverrideRow | undefined {

	return OVERRIDES.find((Row) => Row.surface === Surface);
}

/** Resolves a generated surface ID with its override defaults, or undefined. */
export function ResolveSurface(Surface: SurfaceID): ResolvedSurface | undefined {

	const Entry = FindSurface(Surface);

	if (Entry === undefined) {
		return undefined;
	}

	const Override = FindOverride(Surface);

	return {
		entry: Entry,

		provider: Override?.provider ?? "Passthrough",

		state: Override?.state ?? "Generated",
	};
}
