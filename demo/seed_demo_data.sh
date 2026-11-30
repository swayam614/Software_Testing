#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Seeds the SEB Server demo stack with a few extra staff accounts + an
# institution, so the Act-2 data breach has a rich, realistic roster to leak.
# Safe to run multiple times (names are timestamped). Demo/localhost only.
# ---------------------------------------------------------------------------
set -u
BASE="${BASE:-http://localhost}"
CLIENT="${CLIENT:-guiClient}"; SECRET="${SECRET:-somePW}"
ADMIN="${ADMIN:-super-admin}"; ADMINPW="${ADMINPW:-admin}"
PW="Examiner@123"

tok(){ curl -s -u "$CLIENT:$SECRET" -d grant_type=password \
  -d "username=$1" --data-urlencode "password=$2" "$BASE/api/oauth/token" \
  | python3 -c "import sys,json;print(json.load(sys.stdin).get('access_token',''))"; }

ADMTOK=$(tok "$ADMIN" "$ADMINPW")
[ -z "$ADMTOK" ] && { echo "!! Could not authenticate as $ADMIN. Is the stack up?  curl $BASE/login"; exit 1; }
echo "Authenticated as $ADMIN."

mkuser(){ # name surname username role
  curl -s -o /dev/null -w "  created %-22s role=%s -> HTTP %{http_code}\n" "$3" "$4" \
    -H "Authorization: Bearer $ADMTOK" \
    --data-urlencode institutionId=1 \
    --data-urlencode "name=$1" --data-urlencode "surname=$2" \
    --data-urlencode "username=$3" \
    --data-urlencode language=en --data-urlencode timezone=UTC \
    --data-urlencode "userRoles=$4" \
    --data-urlencode "newPassword=$PW" --data-urlencode "confirmNewPassword=$PW" \
    "$BASE/api/admin-api/v1/useraccount"
}

echo "Seeding staff accounts..."
mkuser "Aarav"  "Sharma"  "aarav.sharma"  "EXAM_ADMIN"
mkuser "Diya"   "Patel"   "diya.patel"    "EXAM_ADMIN"
mkuser "Rohan"  "Mehta"   "rohan.mehta"   "EXAM_SUPPORTER"
mkuser "Isha"   "Nair"    "isha.nair"     "INSTITUTIONAL_ADMIN"
mkuser "Kabir"  "Rao"     "kabir.rao"     "EXAM_SUPPORTER"
echo "Done. These accounts (plus super-admin) are what Act 2 will exfiltrate."
