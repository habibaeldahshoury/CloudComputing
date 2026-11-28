#!/usr/bin/env bash
source "$(dirname "$0")/config.sh"
load_state
ensure_secrets
cd "$ROOT" || exit 1

aws_f s3 mb "s3://bdo-web" >/dev/null 2>&1 || true
node common/infra/scripts/build-web.js >/dev/null || exit 1
aws_f s3 cp "dist/web/index.html" "s3://bdo-web/index.html" --content-type "text/html; charset=utf-8" >/dev/null
aws_f s3 cp "dist/web" "s3://bdo-web" --recursive --exclude "*" --include "*.css" --content-type "text/css; charset=utf-8" >/dev/null
aws_f s3 cp "dist/web" "s3://bdo-web" --recursive --exclude "*" --include "*.js" --content-type "text/javascript; charset=utf-8" >/dev/null

TMP_CONFIG=".data/deploy-config.js"
mkdir -p "$(dirname "$TMP_CONFIG")"
cat > "$TMP_CONFIG" <<EOF
window.BDO = {
  services: {
    drive: "$API_URL",
    donor: "$API_URL",
    booking: "$API_URL"
  },
  turnstileSiteKey: "${TURNSTILE_SITE_KEY:-}",
  appName: "BloodLink"
};
EOF
aws_f s3 cp "$TMP_CONFIG" "s3://bdo-web/common/frontend/js/config.js" --content-type "text/javascript; charset=utf-8" >/dev/null

aws_f s3api put-bucket-policy --bucket bdo-web --policy "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Principal\":\"*\",\"Action\":\"s3:GetObject\",\"Resource\":\"arn:aws:s3:::bdo-web/*\"}]}" >/dev/null 2>&1 || true
aws_f s3api put-bucket-website --bucket bdo-web \
  --website-configuration '{"IndexDocument":{"Suffix":"index.html"},"ErrorDocument":{"Key":"index.html"}}' >/dev/null 2>&1 || true

echo "Website deployed: $FLOCI_URL/bdo-web/index.html"
echo "API:              $API_URL"
