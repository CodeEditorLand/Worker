#!/usr/bin/env sh
set -e

# Worker is compiled by Rest: the OXC compiler, not esbuild.
#
# Rest Compile folds the implicit `__DEV__` / `__INCREMENT__` provider values
# (`Common::Build::Dev` / `Common::Build::Increment`) into the emitted
# JavaScript as literals, so the tree carries no bare identifiers.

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

# Worker has no build-time configuration tree: `Source/**` is the whole
# input, compiled to `Target/`; Rest Compile adds the provider-owned globals.
"$RestBinary" Compile \
	--Input Source \
	--Output Target \
	--Module esmodule \
	--Target esnext \
	--Exclude "node_modules,.d.ts,/test/"
