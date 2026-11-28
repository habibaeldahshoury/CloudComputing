#!/usr/bin/env bash
source "$(dirname "$0")/config.sh"

echo "==> Checking Floci"
curl -fsS "$FLOCI_URL/_floci/health" >/dev/null 2>&1 || { echo "Floci is not running. Start Docker Desktop and: docker compose -f common/infra/floci/docker-compose.yml up -d"; exit 1; }

echo "==> Bundling Lambda and Worker packages"
npm run zip:all
npm run workers:bundle

echo "==> API Gateway"
bash "$ROOT/common/infra/gateway.sh"

echo "==> Student 1: Drive Management"
bash "$ROOT/habiba-drive/infra/drive.sh"

echo "==> Student 2: Donor and Eligibility"
bash "$ROOT/tasneem-donor/infra/donor.sh"

echo "==> Student 3: Booking and Reminder"
bash "$ROOT/hala-booking/infra/booking.sh"

echo "==> Website on S3"
bash "$ROOT/common/infra/frontend.sh"

echo "==> Verification"
bash "$ROOT/common/infra/check.sh"
