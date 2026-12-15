#!/usr/bin/env bash

Build "Source/Configuration/**/*.ts" \
	--ESBuild Source/Configuration/ESBuild/Worker.ts

# One pass, with the compiler that honours this Element's defines.
#
# `Compiler=Rest` is the tree-wide default and it is faster, but Rest has no
# `--define`, and this Element's config injects `__DEV__` and `__INCREMENT__`.
# A Rest-compiled tree therefore ships the bare identifiers: the service worker
# threw `ReferenceError: Can't find variable: __INCREMENT__` at registration and
# never installed, while every asset still served 200. A tree that differs by
# its declared defines is not this Element's output, so the defines win and the
# compiler follows them.
#
# When Rest gains `--define`, the `Compiler=Rest` branch returns here and the
# two compilers agree again; until then a divergence is not an optimisation.
Build "Source/**/*.ts" \
	--ESBuild Configuration/ESBuild/Target.js
