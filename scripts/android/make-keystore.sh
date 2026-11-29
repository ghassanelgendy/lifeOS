#!/usr/bin/env bash
# Creates the release signing keystore and its properties file, outside git:
#   $LIFEOS_KEYSTORE_PROPERTIES (default $TOOLCHAIN/secrets/keystore.properties)
#   lifeos-release.keystore next to it
# The password is random and never printed or passed on a command line. Existing files are never
# overwritten: a new key could not update an app signed with the old one.
set -euo pipefail
set +x # tracing would print the password
umask 077
TOOLCHAIN="${TOOLCHAIN:-/mnt/data/toolchain}"
. "$TOOLCHAIN/env.sh"
PROPS="${LIFEOS_KEYSTORE_PROPERTIES:-$TOOLCHAIN/secrets/keystore.properties}"
DIR=$(dirname "$PROPS")
STORE="$DIR/lifeos-release.keystore"
ALIAS=lifeos

if [ -e "$PROPS" ] && [ -e "$STORE" ]; then
  echo "[make-keystore] already set up: $PROPS (nothing changed)"
  exit 0
fi
if [ -e "$PROPS" ] || [ -e "$STORE" ]; then
  echo "[make-keystore] FAILED: only one of $PROPS and $STORE exists; restore the other from backup" >&2
  exit 1
fi

mkdir -p "$DIR"
# PKCS12 uses one password for the store and the key.
LIFEOS_STORE_PASSWORD=$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9')
[ "${#LIFEOS_STORE_PASSWORD}" -ge 32 ] || { echo "[make-keystore] FAILED: could not generate a password" >&2; exit 1; }
export LIFEOS_STORE_PASSWORD

DONE=0
trap '[ "$DONE" = 1 ] || rm -f "$STORE" "$PROPS.tmp"' EXIT
keytool -genkeypair -keystore "$STORE" -storetype PKCS12 -alias "$ALIAS" \
  -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=lifeOS" \
  -storepass:env LIFEOS_STORE_PASSWORD -keypass:env LIFEOS_STORE_PASSWORD >/dev/null 2>&1 \
  || { echo "[make-keystore] FAILED: keytool could not create the keystore" >&2; exit 1; }
# printf is a shell builtin, so the password never shows up in the process list.
printf 'storeFile=%s\nstorePassword=%s\nkeyAlias=%s\nkeyPassword=%s\n' \
  lifeos-release.keystore "$LIFEOS_STORE_PASSWORD" "$ALIAS" "$LIFEOS_STORE_PASSWORD" >"$PROPS.tmp"
mv "$PROPS.tmp" "$PROPS"
DONE=1
unset LIFEOS_STORE_PASSWORD
echo "[make-keystore] created $STORE and $PROPS"
echo "[make-keystore] back up BOTH files somewhere safe (see loop/APPROVALS.md)"
