# VPS deploy for the backend

The Personal Finance backend can run on the same VPS as Miss Laura, behind the Caddy
that already listens on ports 80 and 443. The frontend stays on Vercel. The database
stays on Neon.

```
Browser -> Vercel (frontend)
Browser -> Caddy (HTTPS, api.zloty.win) -> pf-backend:8080 -> Neon
```

The production image listens on port **8080** (`Dockerfile.prod` exposes 8080 and
`server.port` defaults to `${PORT:8080}`). The VPS Compose file sets `PORT=8080`.

A merge to `main` still builds the images and still calls the Render deploy hook.
The VPS deploy runs only when the repository variable `VPS_ENABLED` is `true`.
Leave that variable unset until the GitHub secrets exist and a first VPS deploy
can be checked. Overlapping runs wait in the `deploy-production` concurrency
group so two deploys cannot start or roll back the same Compose project at once.

## First setup

### 1. Prepare the application directory

The `deploy` user, Docker, the `edge` network and `/opt/edge/sites` already exist
from the Miss Laura setup. Create only the Personal Finance directory, as root:

```bash
mkdir -p /opt/personalfinance/releases
chown deploy:deploy /opt/personalfinance /opt/personalfinance/releases
chmod 755 /opt/personalfinance /opt/personalfinance/releases
```

Point `api.zloty.win` at the VPS with an `A` record before the first VPS deploy,
so Caddy can request the certificate.

### 2. Add the settings in GitHub

Repository > Settings > Secrets and variables > Actions.

| Secret | Value |
| :--- | :--- |
| `VPS_HOST` | VPS hostname or IP |
| `VPS_KNOWN_HOSTS` | The VPS SSH host key line |
| `VPS_SSH_KEY` | Private key for `deploy@` the VPS |
| `BACKEND_ENV` | The whole backend env file, see below |
| `RENDER_BACKEND_DEPLOY_HOOK` | Keep this until the VPS deploy has been verified once |

| Variable | Value |
| :--- | :--- |
| `VPS_ENABLED` | `true`. Add it last: nothing is deployed to the VPS before it is set |

`BACKEND_ENV` needs at least these keys. Write values without quotes. Never commit
this file.

```
DATABASE_URL=
JWT_SECRET=
CORS_ORIGINS=https://personal-finance-v2-eosin.vercel.app,https://zloty.win
```

Add the other production keys the backend already uses (receipt AI, object storage)
when those features must work on the VPS. `CORS_ORIGINS` is a comma-separated list
and must include the Vercel frontend URL and `https://zloty.win`.

### 3. Point the Vercel frontend at the VPS API

Do not change the Vercel project from this repository. After the VPS API is live,
set this Vercel environment variable:

```
VITE_API_BASE_URL=https://api.zloty.win
```

Until that variable is set, the Vite client keeps a same-origin base URL and
Vercel continues to rewrite `/api` to the current Render backend.

### 4. Deploy

Set `VPS_ENABLED` to `true`, then push to `main` or re-run the workflow. The job
builds the backend image, copies the release over SSH, runs `deploy/deploy.sh`,
copies `pf.caddy` to `/opt/edge/sites/pf.caddy`, and reloads Caddy without
restarting it:

```bash
docker exec <caddy container> caddy reload --config /etc/caddy/Caddyfile
```

If `/actuator/health` does not become healthy, the previous release is started
again. Database migrations are not undone by a rollback.

## Looking at the server

```bash
cd /opt/personalfinance/current
docker compose --env-file release.env ps
docker compose --env-file release.env logs --tail 100 backend
```
