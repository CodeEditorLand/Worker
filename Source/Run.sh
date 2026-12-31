#!/usr/bin/env bash
set -e

# Dev loop: the same Rest compile as `prepublishOnly.sh` (no esbuild).
exec sh "$(dirname "$0")/prepublishOnly.sh"
