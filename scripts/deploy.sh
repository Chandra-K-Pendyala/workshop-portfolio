#!/bin/sh
# Builds and starts the portfolio from the commits that are checked out (DEPLOY.md).
# Run it on the server, from anywhere:
#   /opt/portfolio/scripts/deploy.sh
# It does not pull: update the engine repo and ./content first (DEPLOY.md, "Updating").
set -eu
cd "$(dirname "$0")/.."

if [ ! -f content/site.ts ]; then
  echo "No content/site.ts here: clone the private content repo into ./content first (DEPLOY.md, step 2)." >&2
  exit 1
fi

ENGINE=$(git rev-parse --short HEAD)
CONTENT=$(git -C content rev-parse --short HEAD 2>/dev/null || echo unknown)
echo "Deploying engine $ENGINE with content $CONTENT"

docker compose build --pull
if ! docker compose up -d --wait web; then
  echo "The site did not become healthy. Recent logs:" >&2
  docker compose logs --tail 40 web >&2
  exit 1
fi

# The tunnel connector starts once its token is in .env (DEPLOY.md, step 4).
if [ -f .env ] && grep -q '^CLOUDFLARE_TUNNEL_TOKEN=..*' .env; then
  docker compose --profile tunnel up -d cloudflared
fi

curl -fsS http://127.0.0.1:3030/healthz > /dev/null
curl -fsS -o /dev/null http://127.0.0.1:3030/
docker compose --profile tunnel ps -a --format 'table {{.Service}}\t{{.Status}}'
echo "Deployed engine $ENGINE with content $CONTENT: the site answers on http://127.0.0.1:3030."
