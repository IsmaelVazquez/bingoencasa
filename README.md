# BingoEnCasa.es

Play 90-ball bingo with paper cards or invite friends to play on their phones. One browser runs the draw. Open it on a laptop, a TV or a shared screen.

| Mode | How to play |
| --- | --- |
| **Classic** | Print numbered cards from the home page or use your own. Start the caller, adjust the pace and check a line or bingo by card number or by hand. |
| **Party** | Create a private room and share the QR code or invitation link. Players join with a nickname. Their cards update as numbers are drawn. Players tap twice to claim a prize and the host reviews the claim. |

The app follows the first English or Spanish entry in the browser's language preferences. It defaults to Spanish if neither is listed. Use the **ES / EN** menu to save a choice in this browser or select **Automatic** to follow the browser again. Switching languages keeps the current game open. The caller uses speech synthesis when the browser supports it. Available voices depend on the device.

## Run locally

The backend uses Symfony 8.2, PHP 8.6 and PostgreSQL 18. Vite builds the React 19 host screen and the Tailwind CSS 4 styles shared with Twig. Use pnpm for all frontend commands.

### Docker Compose

Install Docker with Compose. Run the following commands from the repository root in a fresh checkout. If you already have a `.env` file, keep it and compare it with [.env.example](.env.example).

Docker Compose binds Nginx and Vite to **10.10.10.1** by default. To work on this machine only, set `BINGO_DEV_IP=127.0.0.1` in `.env` before starting Compose. Open the app using that exact IP on port 8163. Vite allows cross-origin requests only from that web origin and uses port 5175 for live reload.

```sh
cp .env.example .env
docker compose up -d --build
docker compose exec php composer install
docker compose exec php php bin/console doctrine:migrations:migrate --no-interaction
docker compose exec php php bin/console app:init-pool
```

The Vite service installs the locked frontend dependencies and starts the development server. The pool command prepares 300 rooms and 2,000 card templates by default. Run it on a new database before creating rooms or printing cards.

| Service | Default address |
| --- | --- |
| Web app | [http://10.10.10.1:8163](http://10.10.10.1:8163) |
| Vite | [http://10.10.10.1:5175](http://10.10.10.1:5175) |
| PostgreSQL from the host | `127.0.0.1:54320` |
| PostgreSQL from PHP | `db:5432` |

For a phone test, open the host screen using an address reachable from the phone. The QR code uses that origin. A link pointing at localhost will open the phone itself. To test without a live Vite server, stop the `vite` service and build the assets with `docker compose run --rm --no-deps vite sh -c 'npm install -g --allow-scripts=pnpm pnpm@12.26.0 && pnpm install --frozen-lockfile && pnpm build'`.

To access the optional admin panel, run `docker compose exec php php bin/console app:create-admin` and sign in at `/admin/login`. Use `docker compose logs -f php vite nginx` to investigate startup issues and `docker compose down` to stop the stack while keeping database data. Node 26 does not ship Corepack, so the Vite service installs the pnpm version pinned in `package.json` with npm.

### Local toolchain

Install PHP 8.6 with intl, pdo_pgsql, zip, mbstring and XML support, Composer 2, PostgreSQL 18, Node.js 26+ and the pnpm version pinned in [package.json](package.json). Copy the environment template and set `DATABASE_URL` to your local PostgreSQL connection. Use a dedicated database and a unique `APP_SECRET`.

```sh
composer install
pnpm install --frozen-lockfile
php bin/console doctrine:database:create --if-not-exists
php bin/console doctrine:migrations:migrate --no-interaction
php bin/console app:init-pool
pnpm build
php -S 127.0.0.1:8000 -t public
```

Open [the app](http://127.0.0.1:8000). For live reload, run `pnpm dev` in another terminal. Vite listens on `127.0.0.1:5173` and allows cross-origin requests from `http://127.0.0.1:8000` and `http://localhost:8000`.

## Verify a change

Run `pnpm build` for a production frontend build. For the PHP suite, Doctrine appends `_test` to the database name. Use an isolated local database. The concurrency tests start separate PHP processes against PostgreSQL.

```sh
docker compose exec -e APP_ENV=test php php bin/console doctrine:database:create --if-not-exists
docker compose exec -e APP_ENV=test php php bin/console doctrine:migrations:migrate --no-interaction
docker compose exec -e APP_ENV=test -e XDEBUG_MODE=off php php bin/phpunit
```

For a quick browser check, use separate browser profiles for the host and player. Start at `/`, join through `/fiesta/unirse`, draw a few balls and review a claim. Rotate the player screen, check the board on a short laptop display and switch languages during play.

## Where to make changes

| Area | Source |
| --- | --- |
| Host, caller, board and printing | [App.jsx](assets/react/App.jsx) |
| Player screens | [Party templates](templates/fiesta/) and [player logic](assets/player.js) |
| Admin and sign-in | [Admin templates](templates/admin/) and [security templates](templates/security/) |
| Language detection and English translations | [Language preferences](assets/language.js) and [English strings](assets/english.js) |
| Layout and themes | [Styles](assets/styles/) |
| HTTP endpoints and game logic | [Controllers](src/Controller/) and [services](src/Service/) |
| Database and tests | [Migrations](migrations/) and [tests](tests/) |

The [Capacitor bridge](assets/native.js) adds native features such as haptics and deep links when running inside a supported WebView. This repository contains the web application and [bridge configuration](capacitor.config.json). The native platform projects are separate. The player pages require a running Symfony server.

## Production

[docker-compose.prod.yml](docker-compose.prod.yml) builds the PHP and Nginx targets from [docker/Dockerfile.prod](docker/Dockerfile.prod). Provide an external PostgreSQL 18 instance, its Docker network name in `POSTGRES_NETWORK`, a complete `DATABASE_URL` and a private `APP_SECRET`. Route HTTPS traffic to the `web` service on port 80. The production stack expects a reverse proxy and publishes no host ports.

The PHP entrypoint waits for PostgreSQL, runs migrations, initializes the pool and warms the cache. On each start, `app:init-pool` adds only what is missing to reach 300 rooms and 2,000 card templates. It counts resources already in use and preserves active games. A PostgreSQL advisory lock serializes initialization when multiple containers start together.

After deployment, check `/api/estado`. A fresh installation should report 300 total rooms and 300 available rooms. Sessions live in PostgreSQL so connected players can survive container restarts.

### Browser security

The host and player pages provide a session token in `meta[name="fiesta-csrf"]`. Use [fiestaPost](assets/fiestaApi.js) for game updates. It sends the token in the `X-CSRF-Token` header. The join form includes a hidden token. The admin panel uses a separate token. Refresh pages opened before this update to load the new client and tokens.

Admin sign-in allows five failed attempts per account and IP address in 15 minutes. A separate limit of 25 applies across accounts from the same address. Keep the reverse proxy configured to forward the client IP and HTTPS scheme.

The production Nginx configuration sets HSTS for 30 days on the current host and restricts scripts to the same origin. Put new scripts and event handlers in the Vite entries. Check the QR invitation, card printing and admin controls after changing the content security policy.

### Maintenance

Configure database backups and scheduled tasks separately in your hosting environment. Deploying the application does not create these schedules.

| Maintenance command in the PHP container | When to run it |
| --- | --- |
| `php bin/console app:rooms:release-stale --hours=12` | Schedule hourly in Coolify with `0 * * * *` to return abandoned rooms to the pool. |
| `php bin/console app:pool:regenerate-cards` | Refresh unused templates after changing the generator. Run again when active games have finished. |

Avoid `app:init-pool --force` on a live installation. It deletes existing pool data.

## License

[GNU Affero General Public License v3.0 or later](LICENSE)
