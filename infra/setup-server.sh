#!/usr/bin/env bash
# Put Litter online on a Linux server. Installs Docker first on Ubuntu 24.04.
#
#   sudo bash infra/setup-server.sh [domain]     (default: litter.social)
#
# Before running it: DNS A records for the domain and www must point at this
# server, and ports 80 and 443 must be open. Caddy gets the HTTPS certificate.
# Safe to run again (for example to update): an existing .env is kept.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
domain="${1:-litter.social}"

if ! docker compose version >/dev/null 2>&1; then
  if [ "$(id -u)" = 0 ] && command -v apt-get >/dev/null; then
    echo "Installing Docker..."
    apt-get update -q
    DEBIAN_FRONTEND=noninteractive apt-get install -yq docker.io docker-compose-v2
  else
    echo "Docker with the compose plugin is required: https://docs.docker.com/engine/install/" >&2
    exit 1
  fi
fi

# Oracle's Ubuntu images end their INPUT chain with a REJECT rule, so web
# traffic needs explicit rules ahead of it. Other hosts are left alone.
if [ "$(id -u)" = 0 ] && iptables -S INPUT 2>/dev/null | grep -q -- '-j REJECT'; then
  for port in 80 443; do
    iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null ||
      iptables -I INPUT 1 -p tcp --dport "$port" -j ACCEPT
  done
  if command -v netfilter-persistent >/dev/null; then netfilter-persistent save; fi
fi

if [ -f .env ]; then
  echo "Keeping the existing .env"
else
  secret() { openssl rand -hex 32; }
  db_password="$(secret)"
  umask 077
  sed \
    -e "s|litter\.social|$domain|g" \
    -e "s|^SESSION_SECRET=.*|SESSION_SECRET=$(secret)|" \
    -e "s|^CSRF_SECRET=.*|CSRF_SECRET=$(secret)|" \
    -e "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$db_password|" \
    -e "s|^DATABASE_URL=.*|DATABASE_URL=postgresql://litter:$db_password@postgres:5432/litter?schema=public|" \
    -e "s|^STORAGE_ACCESS_KEY=.*|STORAGE_ACCESS_KEY=litter|" \
    -e "s|^STORAGE_SECRET_KEY=.*|STORAGE_SECRET_KEY=$(secret)|" \
    .env.example > .env.tmp
  mv .env.tmp .env
  echo "Wrote .env with new random secrets. Keep a private backup of it."
fi

docker compose --profile edge up -d --build
cat <<DONE

Litter is starting at https://$domain
Create your administrator account with:
  docker compose exec api node apps/api/dist/cli/create-admin.js <username> <email> <password>
DONE
