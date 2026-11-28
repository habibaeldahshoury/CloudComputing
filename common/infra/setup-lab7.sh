#!/usr/bin/env bash
source "$(dirname "$0")/config.sh"

echo "== Checking Floci =="
curl -fsS "$FLOCI_URL/_floci/health" >/dev/null || { echo "Start Floci with bash common/infra/setup-all.sh first"; exit 1; }

cd "$ROOT" || exit 1
npm run zip:all
npm run workers:bundle

echo "== API Gateway and routes =="
bash "$ROOT/common/infra/gateway.sh"

echo "== Redeploy services with the API Gateway URL =="
bash "$ROOT/habiba-drive/infra/drive.sh"
bash "$ROOT/tasneem-donor/infra/donor.sh"
bash "$ROOT/hala-booking/infra/booking.sh"

echo "== Publish website to S3 =="
bash "$ROOT/common/infra/frontend.sh"

echo "== Saved variables =="
bash "$ROOT/common/infra/lab7-vars.sh"

echo "== Deployment checks =="
bash "$ROOT/common/infra/check-lab7.sh"
