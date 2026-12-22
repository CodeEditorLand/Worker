#!/usr/bin/env sh
set -e

# Worker is compiled by Rest: the OXC compiler, not esbuild.
#
# The `__DEV__` / `__INCREMENT__` defines this Element's service worker reads
# are passed as `--Define` values (`ResolveDefines` vocabulary); Rest folds
# them into the emitted JavaScript as literals, so the tree no longer carries
# bare identifiers.

RestBinary="${RestBinary:-}"

if [ -z "$RestBinary" ]; then
	Candidate="$(command -v Rest 2>/dev/null || true)"

	if [ -n "$Candidate" ] && [ -f "$Candidate" ]; then
		RestBinary="Rest"
	elif [ -x ../../Target/debug/Rest ]; then
		RestBinary="../../Target/debug/Rest"
	elif [ -x ../../Target/debug/Rest.exe ]; then
		RestBinary="../../Target/debug/Rest.exe"
	elif [ -x ../../Target/release/Rest ]; then
		RestBinary="../../Target/release/Rest"
	elif [ -x ../../Target/release/Rest.exe ]; then
		RestBinary="../../Target/release/Rest.exe"
	fi
fi

if [ -z "$RestBinary" ] || ! command -v "$RestBinary" >/dev/null 2>&1; then
	printf 'no Rest executable found (cargo build -p Rest, or set RestBinary)\n' >&2

	exit 1
fi

On=false

if [ "${NODE_ENV:-}" != "production" ] || [ "${TAURI_ENV_DEBUG:-}" = "true" ]; then
	On=true
fi

# Cache busting: the canonical `__INCREMENT__` shape (prefix, supplied digest
# or fallback) lives in Wind's Configuration/Increment.js. Rest Watch passes
# the Rest-tree digest as `Increment`; direct turbo/Tauri builds pass nothing
# and the CLI falls back to a fresh development stamp.
Increment="$(node "$(dirname "$0")/../../Wind/Source/Configuration/Increment.CLI.js")"

# Worker has no build-time configuration tree: `Source/**` is the whole
# input, compiled to `Target/` with the `__DEV__` / `__INCREMENT__` defines.
"$RestBinary" Compile \
	--Input Source \
	--Output Target \
	--Module esmodule \
	--Target esnext \
	--Exclude "node_modules,.d.ts,/test/" \
	--Define "__DEV__=$On" \
	--Define "__INCREMENT__=\"$Increment\""
