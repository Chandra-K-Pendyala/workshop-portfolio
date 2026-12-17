# Deploying the portfolio

This guide covers setting up, running and updating the portfolio on your own Linux server with Docker.

## What runs

- One container, `web`: an unprivileged nginx serving the built static site. It listens on 127.0.0.1:3030 on the server only (container port 8080), with a read-only filesystem and all Linux capabilities dropped.
- An optional second container, `cloudflared` (Compose profile `tunnel`): the Cloudflare Tunnel connector that brings visitors in. No ports are opened on the router.
- There is no database. The only secret is the tunnel token, kept in `.env` next to `compose.yml`.
- Both services carry the label that tells Watchtower to leave them alone; updates go through `scripts/deploy.sh`.

## Two repositories

- The engine repo (public): the code, the Blender scripts and the exported 3D models. It builds on its own with the sample profile in `content.example/`.
- The content repo (private): the real profile (`content/site.ts`, `meta.json`, images and `resume.pdf`). It is cloned into `./content` inside the engine folder, and the build uses it when `content/site.ts` exists.

## Prerequisites

- A Linux server with Docker Engine, Docker Compose v2, git, and curl installed.
- A domain on Cloudflare with DNS managed by Cloudflare.
- Access to Cloudflare Zero Trust.

## Step 1: Get the engine

Create the installation directory and clone the public engine repository.

```sh
sudo mkdir -p /opt/portfolio && sudo chown "$USER" /opt/portfolio
git clone https://github.com/<you>/<engine-repo>.git /opt/portfolio
```

## Step 2: Get the private content

Create an SSH key that can only read the private content repository.

```sh
ssh-keygen -t ed25519 -f ~/.ssh/portfolio-content -N "" -C portfolio-content
```

Add the public key `~/.ssh/portfolio-content.pub` to your content repo on GitHub:
- Go to Settings → Deploy keys → Add deploy key.
- Paste the contents of the file.
- Leave "Allow write access" unticked.

Configure SSH for this specific host in `~/.ssh/config`:

```text
Host github-portfolio-content
  HostName github.com
  User git
  IdentityFile ~/.ssh/portfolio-content
  IdentitiesOnly yes
```

Clone the private content repository into the engine folder:

```sh
git clone git@github-portfolio-content:<you>/<content-repo>.git /opt/portfolio/content
```

## Step 3: Build and start

Run the deployment script to build the image, start services, and verify health.

```sh
/opt/portfolio/scripts/deploy.sh
```

This script:
- Builds the Docker image.
- Starts the `web` container.
- Waits until the service is healthy.
- Checks `http://127.0.0.1:3030/healthz` and the home page.
- Prints the status.
- Stops with an error if `content/site.ts` is missing.

## Step 4: The Cloudflare Tunnel

Set up the tunnel to expose the site without opening router ports.

### Configure the tunnel in Cloudflare Zero Trust

1. Go to Networks → Tunnels → Create a tunnel → Cloudflared.
2. Name it `portfolio`.
3. Copy the token from the install command (the long string after `--token`). Do not run the install command yourself.

### Configure the environment on the server

Copy the example environment file and set permissions:

```sh
cp /opt/portfolio/production.env.example /opt/portfolio/.env
chmod 600 /opt/portfolio/.env
```

Edit `/opt/portfolio/.env` to include your tunnel token:

```text
CLOUDFLARE_TUNNEL_TOKEN=<your-token>
```

### Start the connector

Run the deployment script again. It will detect the token and start the `cloudflared` container.

```sh
/opt/portfolio/scripts/deploy.sh
```

### Configure routes in Cloudflare Zero Trust

1. Go to your tunnel's Routes (published application) tab.
2. Add `<your-domain>` with the service `http://web:8080`.
3. The connector reaches the site by its Compose service name.

## Step 5: Check from outside

Verify the connection and security headers.

```sh
curl -sI https://<your-domain>/ | grep -i -e "^HTTP" -e content-security-policy
```

Open the following URLs in a browser:
- `https://<your-domain>/`
- `https://<your-domain>/lab/` (the playground runs a simulated deployment)
- `https://<your-domain>/nope/` (should show the not-found page)

## Updating

Pull updates from both repositories and redeploy.

```sh
git -C /opt/portfolio pull --ff-only
git -C /opt/portfolio/content pull --ff-only
/opt/portfolio/scripts/deploy.sh
```

## Rolling back

To revert to a previous state:

1. In `/opt/portfolio` or `/opt/portfolio/content`, run `git log --oneline` to find the previous commit.
2. Run `git checkout <commit>`.
3. Run `/opt/portfolio/scripts/deploy.sh`.
4. Return to main with `git checkout main`.

## Notes

- The page itself is always revalidated. Files in `/assets/` have content hashes and are cached for a year. Model files in `/models/` carry a content hash in their URL and are cached for 30 days. Pictures in `/media/` (posters and icons) keep stable names and are cached for a day. A new release shows up on the next page load.
- The résumé PDF is printed on a development machine from the built site with `npm run build && npm run resume` and committed to the content repo. The share card `og.jpg` is made the same way with `npm run og`. It never contains a phone number or address.

## Logs

View logs for the web service:

```sh
docker compose -f /opt/portfolio/compose.yml logs --tail 50 web
```

## Troubleshooting

- If Cloudflare shows 502, check that the route's service is `http://web:8080` and that `cloudflared` is running: `docker compose -f /opt/portfolio/compose.yml --profile tunnel ps`.
- If deploy.sh says the site did not become healthy, read `docker compose -f /opt/portfolio/compose.yml logs web`.
- If port 3030 is already taken on the server, change the left side of `127.0.0.1:3030:8080` in `compose.yml` and the two curl lines in `scripts/deploy.sh`.
