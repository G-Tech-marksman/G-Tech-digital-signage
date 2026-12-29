#!/usr/bin/env bash
set -euo pipefail

# Deploy Signcast from GitHub onto the Ubuntu host.
# Usage:
#   sudo bash scripts/deploy-from-github.sh
#   sudo bash scripts/deploy-from-github.sh feature/apk-downloads

REPO_URL="${SIGNAGE_GIT_URL:-}"
BRANCH="${1:-${SIGNAGE_GIT_BRANCH:-feature/apk-downloads}}"
ROOT="${SIGNAGE_ROOT:-/opt/signage}"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run as root: sudo bash scripts/deploy-from-github.sh"
  exit 1
fi

if [[ -z "$REPO_URL" ]]; then
  if [[ -d "$ROOT/.git" ]]; then
    REPO_URL="$(git -C "$ROOT" remote get-url origin)"
  else
    echo "Set SIGNAGE_GIT_URL=https://github.com/<owner>/<repo>.git"
    exit 1
  fi
fi

apt-get update -y
apt-get install -y git ca-certificates curl

if [[ ! -d "$ROOT/.git" ]]; then
  rm -rf "$ROOT"
  git clone --branch "$BRANCH" "$REPO_URL" "$ROOT"
else
  cd "$ROOT"
  git remote set-url origin "$REPO_URL"
  git fetch origin
  git checkout "$BRANCH"
  git pull --ff-only origin "$BRANCH"
fi

cd "$ROOT"
mkdir -p /var/signage/media /var/signage/apks

if [[ ! -f .env ]]; then
  cp .env.example .env
  LAN_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
  if [[ -n "${LAN_IP:-}" ]]; then
    sed -i "s|^PUBLIC_BASE_URL=.*|PUBLIC_BASE_URL=http://${LAN_IP}|" .env
  fi
  JWT="$(openssl rand -hex 32)"
  sed -i "s|^JWT_SECRET=.*|JWT_SECRET=${JWT}|" .env
fi

if ! command -v docker >/dev/null 2>&1; then
  bash scripts/setup-ubuntu.sh
else
  docker compose up -d --build
fi

echo "Deployed branch $BRANCH from $REPO_URL"
docker compose ps
