# Altera Corp Digital Signage

Self-hosted digital signage for Ubuntu: modern dashboard, realtime push, and Android 12+ player APK.

## Components

- `apps/web` — Next.js dashboard + REST API + WebSocket hub
- `apps/android` — Kotlin / Compose kiosk player (minSdk 31)
- `docker-compose.yml` — Postgres + web (+ optional Caddy)
- `scripts/setup-ubuntu.sh` — one-shot Ubuntu host setup

## Ubuntu quick start

```bash
cd /path/to/signage
sudo bash scripts/setup-ubuntu.sh
```

Then open `PUBLIC_BASE_URL` from `.env` (defaults to your LAN IP on port **80**).

Default login:

- Email: `rami@g-tech.tech`
- Password: set via `ADMIN_PASSWORD` in `.env` (editable later in **Users**)

Change these in `.env` before production use.

### Branding

Dashboard → **Branding**: set company/product name, accent colors, and upload square logo, full wordmark, and favicon. Changes apply to login, dashboard, and download pages.

### Public access (anywhere)

Public hostname: **http://digital.g-tech.tech:2070**

Set `PUBLIC_BASE_URL=http://digital.g-tech.tech:2070` in `.env` (APK download links, QR codes, and session cookies use this). LAN access on `http://192.168.1.71` can still work when you are on the same network.

### Optional local HTTPS / port 80

```bash
docker compose --profile proxy up -d
```

## Workflow

1. Dashboard → **Screens** → Add screen → note pairing code  
2. Dashboard → **Downloads** → upload/build the Signcast Player APK (or download latest)  
3. Install APK on Android 12+ phone/TV → IP + port `80` + pairing code  
4. Upload media → create playlist → assign to screen → **Push now**  
5. Use **Stop playing** on a screen (or **Stop** on the player) to blank it; **Push now** resumes  
6. When you publish a newer APK in **Downloads**, players can detect and download the update

## Deploy updates from GitHub

On the Ubuntu server:

```bash
export SIGNAGE_GIT_URL=https://github.com/<owner>/<repo>.git
export SIGNAGE_GIT_BRANCH=feature/apk-downloads
sudo bash /opt/signage/scripts/deploy-from-github.sh
```

Or after the repo is cloned once:

```bash
cd /opt/signage
sudo SIGNAGE_GIT_BRANCH=feature/apk-downloads bash scripts/deploy-from-github.sh
```

## Android APK

Open `apps/android` in Android Studio, or:

```bash
cd apps/android
./gradlew assembleDebug
```

APK output: `apps/android/app/build/outputs/apk/debug/app-debug.apk`

On the player, set **IP address** and **Port** for your Ubuntu host (not `localhost`). Example: `192.168.1.71` and `80`. Emulators can use `10.0.2.2` / `80` to reach the host machine. Tap status text during playback to reopen settings and change IP/port anytime.

## Local web development (without Docker)

Needs PostgreSQL and:

```bash
cd apps/web
cp ../../.env.example .env.local
# set DATABASE_URL=postgresql://signage:signage_secret@localhost:5432/signage
npm install
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```

## API overview

| Area | Endpoints |
|------|-----------|
| Auth | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Screens | `GET/POST /api/screens`, `PATCH/DELETE /api/screens/:id`, `POST /api/screens/:id/assign` |
| Media | `GET/POST /api/media`, `DELETE /api/media/:id` |
| Playlists | `GET/POST /api/playlists`, `GET/PUT/DELETE /api/playlists/:id` |
| Device | `POST /api/device/pair`, `GET /api/device/playlist`, `GET /api/device/media/:id` |
| Realtime | `WS /ws` (`dashboard_hello`, `screen_hello`, `heartbeat`, `playlist`) |
