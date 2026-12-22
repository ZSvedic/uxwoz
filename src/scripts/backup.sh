#!/bin/bash
# Pull the hosted app's backup into backups/ at the repo root (git-ignored): the screen cache as JSON, or in public
# mode (UXWOZ_PUBLIC=1) a zip of the screen cache, the people's database and every person's cache file.
# Run by hand from anywhere: src/scripts/backup.sh. On the owner's Mac a launchd job runs it on Mondays at 10:00
# (~/Library/LaunchAgents/com.uxwoz.backup.plist; its output goes to backups/backup.log).
# Each run then deletes copies older than 53 days, also when the new backup failed, but only while a newer copy
# remains: a host that keeps failing never leaves us with nothing. It deletes only with the third line below; without
# it the script says what it would delete.
# It reads these lines from the repo root's .env.local (git-ignored, read by nothing else):
#   UXWOZ_BACKUP_URL=https://<the host's address>
#   UXWOZ_BACKUP_OWNER=<the UXWOZ_OWNER password set on the host>
#   UXWOZ_BACKUP_DELETE_OLD=1
#   UXWOZ_BACKUP_UMAMI=<the service instance ID of Umami's database at Railway>
# With the last one it also saves the database of our visit counts, umami-<date>.dump, over SSH: the database has no
# public address. The key is ~/.ssh/uxwoz_railway_backup, registered at Railway.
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

# 53, not 60: /privacy promises 60 days, and a copy kept at 53 goes a week later, at the next weekly run. It stays longer
# only when runs are missed, or when no backup newer than KEEP_DAYS exists.
KEEP_DAYS=53
# delete_old <name> <endings>: the copies backups/<name>-YYYY-MM-DD-HHMM.<ending> older than KEEP_DAYS by the date in
# their name, while a newer one remains. Any other file stays. A new kind of backup calls it with its own name: delete_old database 'sql|dump'.
delete_old() {
  local cutoff f file day newer=0 old=()
  cutoff=$(date -v-"${KEEP_DAYS}"d +%Y-%m-%d 2>/dev/null || date -d "$KEEP_DAYS days ago" +%Y-%m-%d)
  for f in "$root/backups/$1"-*; do
    file=${f##*/}
    [ -f "$f" ] && [[ "$file" =~ ^$1-([0-9]{4}-[0-9]{2}-[0-9]{2})-[0-9]{4}\.($2)$ ]] || continue
    day=${BASH_REMATCH[1]}
    if [[ "$day" < "$cutoff" ]]; then old+=("$f"); else newer=$((newer + 1)); fi
  done
  [ ${#old[@]} -gt 0 ] || return 0
  if [ "$newer" = 0 ]; then echo "backup: kept ${#old[@]} $1 copies older than $KEEP_DAYS days: there is no newer one"; return 0; fi
  for f in "${old[@]}"; do
    if [ "$(line UXWOZ_BACKUP_DELETE_OLD)" = 1 ]; then rm -f -- "$f"; echo "backup: deleted $f, older than $KEEP_DAYS days"
    else echo "backup: would delete $f, older than $KEEP_DAYS days (put UXWOZ_BACKUP_DELETE_OLD=1 in $conf to delete)"; fi
  done
}

mkdir -p "$root/backups"
base="$root/backups/screen-cache-$(date +%Y-%m-%d-%H%M)"
part="$base.part"
trap 'rm -f "$part"' EXIT
failed=0  # one kind of backup failing does not stop the other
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
  failed=1
else
  mv "$part" "$out"
  echo "$(date '+%Y-%m-%d %H:%M') backup saved: $out ($(wc -c < "$out" | tr -d ' ') bytes)"
fi
delete_old screen-cache 'json|zip'

# Umami's database, in PostgreSQL's own format. Whole: pg_restore, on the server, reads the copy back to its end. Then visit counts older than 2 years go.
umami="$(line UXWOZ_BACKUP_UMAMI)"
if [ -n "$umami" ]; then
  out="$root/backups/umami-$(date +%Y-%m-%d-%H%M).dump"
  part="$out.part"
  on_db() { "${UXWOZ_BACKUP_SSH:-ssh}" -i "$HOME/.ssh/uxwoz_railway_backup" -o IdentitiesOnly=yes -o IdentityAgent=none -o BatchMode=yes -o ConnectTimeout=30 -o ServerAliveInterval=15 "$umami@ssh.railway.com" "$1"; }
  if on_db 'pg_dump -Fc' < /dev/null > "$part" && [ "$(head -c 5 "$part")" = PGDMP ] && on_db 'pg_restore -f /dev/null' < "$part"; then
    mv "$part" "$out"
    echo "$(date '+%Y-%m-%d %H:%M') backup saved: $out ($(wc -c < "$out" | tr -d ' ') bytes)"
    # /privacy promises that visit counts are kept for 2 years.
    old="created_at < now() - interval '2 years'"
    on_db "psql -v ON_ERROR_STOP=1 -q -c \"delete from event_data where $old; delete from website_event where $old; delete from session_data where $old; delete from session where $old\"" < /dev/null \
      || { echo "$(date '+%Y-%m-%d %H:%M') old visit counts NOT deleted" >&2; failed=1; }
  else
    rm -f "$part"
    echo "$(date '+%Y-%m-%d %H:%M') backup FAILED: Umami's database" >&2
    failed=1
  fi
  delete_old umami dump
fi
exit "$failed"
