#!/usr/bin/env bash
if [ "${BASH_SOURCE[0]}" != "$0" ]; then _bdo_saved_opts="$(set +o)"; fi

source "$(dirname "${BASH_SOURCE[0]}")/config.sh"
load_state

export API_ID="${API_ID:-}"
export API_URL="${API_URL:-}"

if [ "${BASH_SOURCE[0]}" != "$0" ]; then
  eval "$_bdo_saved_opts"
  unset _bdo_saved_opts
  echo "Restored API_ID=$API_ID and API_URL=$API_URL in this shell."
else
  echo "export API_ID='$API_ID'"
  echo "export API_URL='$API_URL'"
fi
