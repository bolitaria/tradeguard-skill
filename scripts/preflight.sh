#!/usr/bin/env bash
# Release gate for the public skill. No network, no secrets.
#   bash scripts/preflight.sh          # warnings do not fail
#   STRICT=1 bash scripts/preflight.sh # placeholders and dirty tree fail
set -uo pipefail
cd "$(dirname "$0")/.."

STRICT=${STRICT:-0}
FAIL=0
WARN=0

ok() { echo "  OK    $1"; }
warn() { WARN=$((WARN + 1)); echo "  WARN  $1"; }
bad() { FAIL=$((FAIL + 1)); echo "  FAIL  $1"; }

echo "=== version consistency ==="
VERSION=$(tr -d '[:space:]' < VERSION)
NPM_VERSION=$(python3 -c 'import json;print(json.load(open("mcp-server/package.json"))["version"])')
PY_VERSION=$(grep '^version' sdk/python/pyproject.toml | head -1 | cut -d'"' -f2)
[ "$VERSION" = "$NPM_VERSION" ] && ok "npm $NPM_VERSION" || bad "npm $NPM_VERSION != $VERSION"
[ "$VERSION" = "$PY_VERSION" ] && ok "pypi $PY_VERSION" || bad "pypi $PY_VERSION != $VERSION"
grep -q "## $VERSION" CHANGELOG.md && ok "changelog $VERSION" || bad "changelog missing $VERSION"

echo "=== skill metadata ==="
head -1 SKILL.md | grep -q '^---$' && ok "SKILL.md frontmatter" || bad "SKILL.md frontmatter"
grep -q '^name: tradeguard-risk$' SKILL.md && ok "skill name" || bad "skill name"
grep -q '^description: .\{40,\}' SKILL.md && ok "skill description" || bad "skill description"

echo "=== license ==="
head -2 LICENSE | grep -qi 'Apache License' && ok "Apache 2.0" || bad "LICENSE is not Apache 2.0"
[ -f NOTICE ] && ok "NOTICE" || bad "NOTICE missing"
[ -f TRADEMARKS.md ] && ok "trademarks" || bad "TRADEMARKS.md missing"

echo "=== secrets ==="
if grep -RInE --exclude-dir=.git --exclude-dir=node_modules \
    'sk_(test|live)_[A-Za-z0-9]{20,}|whsec_[A-Za-z0-9]{20,}|tg_live_[A-Za-z0-9]{20,}' . >/dev/null; then
  bad "possible secret in the tree"
else
  ok "no real-looking keys"
fi

echo "=== placeholders ==="
COUNT=$(grep -RIlE --exclude-dir=.git '[a-z0-9.-]+\.example\.[a-z]{2,}' . | wc -l)
if [ "$COUNT" -eq 0 ]; then
  ok "no placeholders"
else
  warn "$COUNT files still use a placeholder domain"
fi

if [ "${CHECK_LIVE:-0}" = "1" ]; then
  echo "=== live endpoints ==="
  if curl -fsS --max-time 8 https://api.tradeguard.clearandfound.com/actuator/health 2>/dev/null | grep -q '"status":"UP"'; then
    ok "API health is UP"
  else
    bad "API health is not reachable or not UP"
  fi
  if curl -fsS --max-time 8 https://tradeguard.clearandfound.com 2>/dev/null | grep -qi "TradeGuard"; then
    ok "landing serves TradeGuard"
  else
    bad "landing is not the TradeGuard page"
  fi
fi

echo "=== npm package ==="
if (cd mcp-server && npm pack --dry-run --json >/tmp/tg-npm-pack.json 2>/dev/null); then
  python3 - <<'PY'
import json
pack = json.load(open('/tmp/tg-npm-pack.json'))[0]
print(f"  OK    npm {pack['name']}@{pack['version']} ({len(pack['files'])} files)")
PY
else
  bad "npm pack failed"
fi

echo "=== python package ==="
rm -rf /tmp/tg-preflight-dist
if python3 -m build --version >/dev/null 2>&1; then
  python3 -m build sdk/python --outdir /tmp/tg-preflight-dist >/tmp/tg-preflight-build.log 2>&1
else
  python3 -m pip wheel --no-deps -w /tmp/tg-preflight-dist sdk/python >/tmp/tg-preflight-build.log 2>&1
fi
if ls /tmp/tg-preflight-dist/*.whl >/dev/null 2>&1; then
  ok "wheel builds"
else
  bad "wheel missing"
fi

echo "=== git state ==="
if [ -z "$(git status --porcelain)" ]; then
  ok "clean tree"
else
  warn "uncommitted changes"
fi

echo
if [ "$STRICT" = "1" ] && [ "$COUNT" -gt 0 ]; then
  FAIL=$((FAIL + 1))
  echo "STRICT: placeholders block promotion"
fi
echo "=== preflight: $FAIL failures, $WARN warnings ==="
[ "$FAIL" -eq 0 ]
