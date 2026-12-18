#!/usr/bin/env bash
# Build the plugin, copy it into a vault and reload it in Obsidian.
#
#   npm run install-vault                       # default vault
#   npm run install-vault -- "/path/to/vault"   # another vault
#   OBSIDIAN_VAULT="/path/to/vault" npm run install-vault
set -euo pipefail

cd "$(dirname "$0")/.."

VAULT="${1:-${OBSIDIAN_VAULT:-$HOME/Documents/Obsidian remote vault}}"
ID="$(node -p 'require("./manifest.json").id')"
DEST="$VAULT/.obsidian/plugins/$ID"

if [[ ! -d "$VAULT/.obsidian" ]]; then
	echo "Not an Obsidian vault: $VAULT" >&2
	exit 1
fi

npm run build
mkdir -p "$DEST"
cp main.js manifest.json styles.css "$DEST/"
echo "Copied to $DEST"

# Reload the plugin if the Obsidian CLI is available and Obsidian is running.
if command -v obsidian >/dev/null && obsidian vault="$(basename "$VAULT")" plugin:reload id="$ID" 2>/dev/null; then
	echo "Reloaded $ID in Obsidian"
else
	echo "Couldn't reload automatically: reload the plugin in Obsidian by hand"
fi
