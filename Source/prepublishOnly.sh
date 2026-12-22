#!/usr/bin/env sh
set -e

# Worker is compiled by Rest: the OXC compiler, not esbuild.
#
# The `__DEV__` define is passed as a `--Define` value; Rest Compile folds it
# and the implicit `__INCREMENT__` from `Common::Build::Increment` into the
# emitted JavaScript as literals, so the tree carries no bare identifiers.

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

# Worker has no build-time configuration tree: `Source/**` is the whole
# input, compiled to `Target/` with the `__DEV__` define; Rest Compile adds
# the canonical `__INCREMENT__` provider value.
"$RestBinary" Compile \
	--Input Source \
	--Output Target \
	--Module esmodule \
	--Target esnext \
	--Exclude "node_modules,.d.ts,/test/" \
	--Define "__DEV__=$On"
