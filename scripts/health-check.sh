#!/usr/bin/env bash
# Read-only check of the live site. Needs only bash and curl.
# Usage: bash scripts/health-check.sh [base-url]
# Exit code: 0 = healthy (warnings allowed), 1 = something is broken.
BASE="${1:-https://www.hyrdjobfinder.com}"
BASE="${BASE%/}"
MAX_SYNC_AGE_HOURS="${MAX_SYNC_AGE_HOURS:-6}"
PAGES=(/ /login /register /jobs /companies /support /find /robots.txt /sitemap.xml)

TMP="$(mktemp -d)" || exit 1
# Work inside TMP with relative paths: Windows curl can't open /tmp/... paths.
cd "$TMP" || exit 1
trap 'cd /; rm -rf "$TMP"' EXIT
failed=0
ok()   { echo "OK    $*"; }
warn() { echo "WARN  $*"; }
fail() { echo "FAIL  $*"; failed=1; }

echo "Checking $BASE at $(date -u +%Y-%m-%dT%H:%M:%SZ)"

# One retry, so a single network blip isn't reported as an outage.
get() { # name url
  curl -sS -m 20 --retry 1 --retry-delay 3 -D "$1.head" -w '%{http_code} %{time_total}' "$2" \
    > "$1.out" 2> "$1.err"
}
i=0
for p in "${PAGES[@]}"; do get "page$i" "$BASE$p" & i=$((i + 1)); done
get api "$BASE/api/jobs?limit=100" &
wait

# Railway's edge answers with this header when no running app is behind the domain.
if grep -qi '^x-railway-fallback: true' "page0.head" 2>/dev/null; then
  fail "Railway has no running app behind $BASE (\"Application not found\")."
  echo "      Check in Railway: plan/billing, whether the web service is running,"
  echo "      and whether this domain is still attached to it."
  exit 1
fi

i=0
for p in "${PAGES[@]}"; do
  result="$(tail -n 1 "page$i.out")"
  # curl writes "<code> <seconds>" straight after the body, so take the end.
  stat="$(grep -oE '[0-9]{3} [0-9]+\.[0-9]+$' <<< "$result")"
  code="${stat%% *}"; secs="${stat##* }"
  if [ "$code" != 200 ]; then
    fail "$p returned ${code:-no response} $(head -n 1 "page$i.err")"
  elif [ "${secs%%.*}" -ge 5 ]; then
    warn "$p is slow: ${secs}s"
  else
    ok "$p (${secs}s)"
  fi
  i=$((i + 1))
done

# The jobs API proves the database works; lastSeenAt proves the sync is running.
if ! grep -qE '200 [0-9.]+$' "api.out"; then
  fail "/api/jobs did not return 200, so the database may be unreachable"
else
  newest="$(grep -oE '"lastSeenAt":"[^"]+"' "api.out" | cut -d'"' -f4 | sort | tail -n 1)"
  cutoff="$(date -u -d "$MAX_SYNC_AGE_HOURS hours ago" +%Y-%m-%dT%H:%M:%S)"
  if [ -z "$newest" ]; then
    fail "/api/jobs works but has no jobs (database empty, or volume not mounted?)"
  elif [[ "$newest" < "$cutoff" ]]; then
    fail "job sync looks stalled: newest job was last seen $newest"
  else
    ok "/api/jobs has jobs, last synced $newest"
  fi
fi

[ "$failed" = 0 ] && echo "RESULT: healthy" || echo "RESULT: broken"
exit "$failed"
