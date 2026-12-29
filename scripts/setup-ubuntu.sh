#!/usr/bin/env bash
set -euo pipefail

echo "==> Digital Signage Ubuntu setup"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run as root: sudo bash scripts/setup-ubuntu.sh"
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y ca-certificates curl gnupg ufw

if ! command -v docker >/dev/null 2>&1; then
  echo "==> Installing Docker"
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
    $(. /etc/os-release && echo \"$VERSION_CODENAME\") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi

MEDIA_DIR=/var/signage/media
mkdir -p "$MEDIA_DIR"
chmod 755 /var/signage
chmod 755 "$MEDIA_DIR"

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_DIR"

if [[ ! -f .env ]]; then
  cp .env.example .env
  # Try to detect primary LAN IP
  LAN_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
  if [[ -n "${LAN_IP:-}" ]]; then
    sed -i "s|PUBLIC_BASE_URL=.*|PUBLIC_BASE_URL=http://${LAN_IP}|" .env
  fi
  JWT="$(openssl rand -hex 32)"
  sed -i "s|JWT_SECRET=.*|JWT_SECRET=${JWT}|" .env
  echo "==> Created .env (edit ADMIN_PASSWORD before production use)"
fi

ufw allow 22/tcp || true
ufw allow 80/tcp || true
ufw allow 443/tcp || true
ufw allow 3000/tcp || true

echo "==> Starting stack"
docker compose up -d --build

echo ""
echo "Dashboard: open PUBLIC_BASE_URL from .env (port 80)"
echo "Default login: rami@g-tech.tech (set ADMIN_EMAIL / ADMIN_PASSWORD in .env)"
echo "Done."
