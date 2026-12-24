#!/bin/sh
exec node --experimental-transform-types --no-warnings "$(dirname "$0")/../tests/probe.ts" "$@"
