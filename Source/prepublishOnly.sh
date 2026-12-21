#!/usr/bin/env sh
set -e

# Worker is compiled by Rest: the OXC compiler, not esbuild.
#
# The `__DEV__` / `__INCREMENT__` defines this Element's service worker reads
# are passed as `--Define` values (`ResolveDefines` vocabulary in
# `Source/Configuration/ESBuild/Worker.ts`); Rest folds them into the emitted
# JavaScript as literals, so the tree no longer carries bare identifiers.

RestBinary="${RestBinary:-../../Target/debug/Rest}"

if [ ! -x "$RestBinary" ]; then
	printf 'no executable at %s (cargo build -p Rest)\n' "$RestBinary" >&2

	exit 1
fi

On=false

if [ "${NODE_ENV:-}" = "development" ] || [ "${TAURI_ENV_DEBUG:-}" = "true" ]; then
	On=true
fi

Increment="${Increment:-Unversioned}"

if [ "$On" = "true" ]; then
	Increment="DEVELOPMENT-${Increment}"
else
	Increment="PRODUCTION-${Increment}"
fi

# Stage 1: build-time configuration modules (`Source/Configuration/**` ->
# `Configuration/`).
"$RestBinary" Compile \
	--Input Source/Configuration \
	--Output Configuration \
	--Module esmodule \
	--Target esnext \
	--Exclude "node_modules,.d.ts"

# Stage 2: production sources (`Source/**` -> `Target/`), minus the
# configuration tree compiled above.
"$RestBinary" Compile \
	--Input Source \
	--Output Target \
	--Module esmodule \
	--Target esnext \
	--Exclude "node_modules,.d.ts,/test/,/Configuration/" \
	--Define "__DEV__=$On" \
	--Define "__INCREMENT__=\"$Increment\""
