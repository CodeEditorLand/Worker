#!/usr/bin/env bash
set -e

# Worker is compiled by Rest: the OXC compiler, not esbuild.
#
# Rest Compile folds the implicit `__DEV__` / `__INCREMENT__` provider values
# (`Common::Build::Dev` / `Common::Build::Increment`) into the emitted
# JavaScript as literals, so the tree carries no bare identifiers.

ScriptDir="$(CDPATH= cd -- "$(dirname "$0")" && pwd)"

. "$ScriptDir/../../Common/Source/RestBinary.source"

RestBinary="$(Resolve_Rest "$ScriptDir")"

# Worker has no build-time configuration tree: `Source/**` is the whole
# input, compiled to `Target/`; Rest Compile adds the provider-owned globals.
"$RestBinary" Compile \
	--Input Source \
	--Output Target \
	--Module esmodule \
	--Target esnext \
	--Exclude "node_modules,.d.ts,/test/"
