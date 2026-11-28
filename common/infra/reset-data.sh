#!/usr/bin/env bash
source "$(dirname "$0")/config.sh"

bash "$ROOT/common/infra/scale-test.sh" stop || true
bash "$ROOT/common/infra/run-floci.sh" stop || true
rm -f "$ROOT"/.data/bdo.sqlite "$ROOT"/.data/bdo.sqlite-* "$ROOT"/.data/bdo-replica-*.sqlite*
echo "Local SQLite data reset. Start again with: bash common/infra/run-floci.sh"
