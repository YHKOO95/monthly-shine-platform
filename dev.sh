#!/usr/bin/env bash
set -euo pipefail

if ! command -v node >/dev/null 2>&1; then
  echo 'Node.js 22.12 이상을 설치한 뒤 ./dev.sh를 다시 실행해 주세요.' >&2
  exit 1
fi

exec node "$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)/scripts/dev.mjs" "$@"
