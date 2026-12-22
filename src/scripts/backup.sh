#!/bin/bash
# Pull the hosted app's backup into backups/ at the repo root (git-ignored): the screen cache as JSON, or in public
# mode (UXWOZ_PUBLIC=1) a zip of the screen cache, the people's database and every person's cache file.
# Run by hand from anywhere: src/scripts/backup.sh. On the owner's Mac a launchd job runs it on Mondays at 10:00
# (~/Library/LaunchAgents/com.uxwoz.backup.plist; its output goes to backups/backup.log).
# After a good backup, copies older than 53 days go, so none outlives the 60 days /privacy promises: only with the third line below; without
# it the script says what it would delete and deletes nothing.
# It reads these lines from the repo root's .env.local (git-ignored, read by nothing else):
#   UXWOZ_BACKUP_URL=https://<the host's address>
#   UXWOZ_BACKUP_OWNER=<the UXWOZ_OWNER password set on the host>
#   UXWOZ_BACKUP_DELETE_OLD=1
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
root="$(cd "$(dirname "$0")/../.." && pwd)"
conf="$root/.env.local"
umask 077  # a backup holds every share token: readable by the owner only
# A value as written in .env.local: no line ending, no quotes around it.
line() { [ -f "$conf" ] && grep -E "^$1=" "$conf" | tail -1 | cut -d= -f2- | tr -d '\r' | sed -E 's/^"(.*)"$/\1/; s/^'"'"'(.*)'"'"'$/\1/' || true; }
url="${UXWOZ_BACKUP_URL:-$(line UXWOZ_BACKUP_URL)}"
owner="${UXWOZ_BACKUP_OWNER:-$(line UXWOZ_BACKUP_OWNER)}"
[ -n "$url" ] && [ -n "$owner" ] || { echo "backup: put UXWOZ_BACKUP_URL and UXWOZ_BACKUP_OWNER in $conf" >&2; exit 1; }

# 53, not 60: the script runs weekly, so a copy kept at 53 days goes at 60 at the latest, as /privacy promises.
KEEP_DAYS=53
# delete_old <name> <endings>: the copies backups/<name>-YYYY-MM-DD-HHMM.<ending> older than KEEP_DAYS by the date in
# their name. Any other file stays. A new kind of backup calls it with its own name: delete_old database 'sql|dump'.
delete_old() {
  local cutoff f file day old=()
  cutoff=$(date -v-"${KEEP_DAYS}"d +%Y-%m-%d 2>/dev/null || date -d "$KEEP_DAYS days ago" +%Y-%m-%d)
  for f in "$root/backups/$1"-*; do
    file=${f##*/}
    [ -f "$f" ] && [[ "$file" =~ ^$1-([0-9]{4}-[0-9]{2}-[0-9]{2})-[0-9]{4}\.($2)$ ]] || continue
    day=${BASH_REMATCH[1]}
    if [[ "$day" < "$cutoff" ]]; then old+=("$f"); fi
  done
  [ ${#old[@]} -gt 0 ] || return 0
  for f in "${old[@]}"; do
    if [ "$(line UXWOZ_BACKUP_DELETE_OLD)" = 1 ]; then rm -f -- "$f"; echo "backup: deleted $f, older than $KEEP_DAYS days"
    else echo "backup: would delete $f, older than $KEEP_DAYS days (put UXWOZ_BACKUP_DELETE_OLD=1 in $conf to delete)"; fi
  done
}

mkdir -p "$root/backups"
base="$root/backups/screen-cache-$(date +%Y-%m-%d-%H%M)"
part="$base.part"
trap 'rm -f "$part"' EXIT
# The password goes in a header read from stdin, so it never shows in the process list or the address.
# curl's config file treats \ and " as special inside quotes: escape them.
esc=${owner//\\/\\\\}; esc=${esc//\"/\\\"}
code=$(printf 'header = "Cookie: uxwoz_owner=%s"\n' "$esc" | curl -sS -m 300 -K - -o "$part" -w '%{http_code}' "${url%/}/api/backup") || code=000
# Whole: a JSON file starts with { and ends with }; a zip starts with PK and ends with its directory's last record.
out=""
if [ "$code" = 200 ] && [ "$(head -c 1 "$part")" = "{" ] && [ "$(tail -c 1 "$part")" = "}" ]; then out="$base.json"
elif [ "$code" = 200 ] && [ "$(head -c 2 "$part")" = "PK" ] && [ "$(tail -c 22 "$part" | head -c 4 | od -An -tx1 | tr -d ' \n')" = "504b0506" ]; then out="$base.zip"
fi
if [ -z "$out" ]; then
  rm -f "$part"
  echo "$(date '+%Y-%m-%d %H:%M') backup FAILED: HTTP $code from ${url%/}/api/backup" >&2
  exit 1
fi
mv "$part" "$out"
echo "$(date '+%Y-%m-%d %H:%M') backup saved: $out ($(wc -c < "$out" | tr -d ' ') bytes)"
delete_old screen-cache 'json|zip'
