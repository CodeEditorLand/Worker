#!/usr/bin/env bash

Build "Source/Configuration/**/*.ts" \
	--ESBuild Source/Configuration/ESBuild/Worker.ts

# The per-file pass. `outbase: Source` and a glob of entry points mean this is a
# module tree, not a bundle, so Rest can compile it - but Rest has no `--define`
# yet, and this Element's config injects `__DEV__` and `__INCREMENT__`. Until
# that exists, `Compiler=Rest` produces a tree that differs by those defines.
case "${Compiler:-esbuild}" in
Rest)
	RestBinary="${RestBinary:-../../Target/debug/Rest}"

	if [ ! -x "$RestBinary" ]; then
		printf 'Compiler=Rest but no executable at %s (cargo build -p Rest)\n' "$RestBinary" >&2

		exit 1
	fi

	"$RestBinary" compile \
		--input Source \
		--output Target \
		--module esmodule \
		--target esnext \
		--Exclude "node_modules,.d.ts,/test/,/Configuration/"
	;;

*)
	Build "Source/**/*.ts" \
		--ESBuild Configuration/ESBuild/Target.js
	;;
esac
