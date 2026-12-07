#!/bin/sh
set -eu
cd "$(git rev-parse --show-toplevel)"
chmod +x .githooks/pre-push
git config --local core.hooksPath .githooks
git config --local --get core.hooksPath
