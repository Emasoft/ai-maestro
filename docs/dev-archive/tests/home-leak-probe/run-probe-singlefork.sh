#!/bin/bash
set -euo pipefail
cd ~/ai-maestro
bash scripts/with-node.sh yarn vitest run --config tests_dev/home-leak-probe/vitest.probe.config.ts --maxWorkers 1
