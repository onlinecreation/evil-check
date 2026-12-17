#!/usr/bin/env bash
# Builds the signed Google Play bundle: android/app/build/outputs/bundle/release/app-release.aab
#
# The keystore password is asked for interactively and passed to Gradle through the environment
# only: it is never written to disk or to the repository.
#
#   EVILCHECK_KEYSTORE   keystore path (default: OnlineCreation.keystore at the repository root)
#   EVILCHECK_KEY_ALIAS  key alias (default: onlinecreation)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# In a git worktree the keystore usually sits next to the main checkout, not in the worktree.
MAIN_ROOT="$(cd "$(git rev-parse --git-common-dir)/.." && pwd)"
KEYSTORE="${EVILCHECK_KEYSTORE:-}"
if [[ -z "$KEYSTORE" ]]; then
  for candidate in "$ROOT/OnlineCreation.keystore" "$MAIN_ROOT/OnlineCreation.keystore"; do
    [[ -f "$candidate" ]] && KEYSTORE="$candidate" && break
  done
fi
[[ -n "$KEYSTORE" && -f "$KEYSTORE" ]] || { echo "Keystore not found. Set EVILCHECK_KEYSTORE." >&2; exit 1; }

# AGP 8.13 / Gradle 8.14 want JDK 21.
if JDK21="$(/usr/libexec/java_home -v 21 2>/dev/null)"; then export JAVA_HOME="$JDK21"; fi

echo "Keystore: $KEYSTORE (alias ${EVILCHECK_KEY_ALIAS:-onlinecreation})"
read -r -s -p "Keystore password: " EVILCHECK_STORE_PASSWORD; echo
export EVILCHECK_KEYSTORE="$KEYSTORE" EVILCHECK_STORE_PASSWORD

npm run build
npx cap sync android
(cd android && ./gradlew --quiet bundleRelease)
unset EVILCHECK_STORE_PASSWORD

AAB="android/app/build/outputs/bundle/release/app-release.aab"
echo
echo "Built $AAB"
keytool -printcert -jarfile "$AAB" | grep -E "Owner|SHA256" || true
