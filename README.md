# MyChores for Home Assistant

Kids tick off chores to earn Wi-Fi. MyChores switches each child's Wi-Fi on or
off through Home Assistant entities, so it works with any router Home Assistant
supports. Children can also send the robot vacuum to their room, and unlock
their PC once they've earned it.

> **Later:** features removed in Phase 1 (live log, child's history and more) are listed in [LATER.md](LATER.md),
> with notes on bringing each back through Home Assistant.

## Screenshots

| A child's day | Parent overview | Choosing entities | Wi-Fi and queue |
| --- | --- | --- | --- |
| <img src="docs/screenshots/child-dashboard.png" width="200" alt="A child's dashboard with chores ticked and Wi-Fi on"> | <img src="docs/screenshots/admin-overview.png" width="200" alt="Parent overview with chores waiting to be checked"> | <img src="docs/screenshots/admin-family-edit-child.png" width="200" alt="Choosing a child's Home Assistant entities"> | <img src="docs/screenshots/admin-wifi-and-queue.png" width="200" alt="Each child's Home Assistant switches and the change queue"> |

More, including first-run setup, the vacuum, PC unlock, every parent screen and the
entities it adds to Home Assistant: [docs/SCREENSHOTS.md](docs/SCREENSHOTS.md).

## Layout

| Path | What it is |
| --- | --- |
| `repository.yaml` | Makes this repo installable as a Home Assistant add-on repository |
| `mychores/` | The add-on: `config.yaml`, `Dockerfile`, run script, docs, icons |
| `app/` | The Next.js app (web UI, API and background jobs in one process) |
| `docker-compose.example.yml` | Running without Home Assistant Supervisor |
| `.github/workflows/` | Multi-arch image build to GHCR |
| `scripts/make-local-addon.ps1` | Builds a folder to copy into Home Assistant's `/addons` share to install as a local add-on |

Installing and using the add-on is described in [mychores/DOCS.md](mychores/DOCS.md).

## Repository

[github.com/idarkside/HA-MyChores](https://github.com/idarkside/HA-MyChores).
Images are published as `ghcr.io/idarkside/amd64-addon-mychores` and
`ghcr.io/idarkside/aarch64-addon-mychores`.

## Releasing

1. Bump `version` in `mychores/config.yaml` and add an entry to
   `mychores/CHANGELOG.md`.
2. Push to `main`. The **Build** workflow runs the tests, lints the add-on and
   builds `amd64` and `aarch64` images on native runners. It then pushes them to
   GHCR as `ghcr.io/idarkside/<arch>-addon-mychores:<version>` (and `:latest`).
   Pull requests build without pushing.
3. The first time, make both packages public on GitHub (your profile >
   **Packages** > the package > **Package settings** > **Change visibility**),
   so Home Assistant can pull them.

Home Assistant offers the update once `config.yaml`'s new version is on
`main` and its images exist. So push the version bump only together with the
code it releases.

## Building the add-on image

The Dockerfile's build context is the repository root:

```powershell
docker build -f mychores/Dockerfile --build-arg BUILD_FROM=ghcr.io/home-assistant/amd64-base:3.21 -t mychores-addon .
```

To try it on a Home Assistant before prebuilt images exist, run
`scripts\make-local-addon.ps1`. Then copy `build\local-addon\mychores_dev` into
the `addons` share and install **MyChores (local build)** from the add-on
store's Local add-ons section. The Supervisor builds it on the Home Assistant
machine.

## Developing the app

```powershell
cd app
npm install
npm run dev
```

The app needs a MySQL/MariaDB database (`MYSQL_HOST`, `MYSQL_PORT`,
`MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`). Use a throwaway local
database for development. Secrets are generated on first start into
`DATA_DIR` (default `app/data/`, which git ignores).

Outside the add-on, Home Assistant is reached with `HA_URL` and `HA_TOKEN`.
For development, run the mock instead of a real Home Assistant:
`npm run mock-ha` (port 8123, token `dev`).

```powershell
npm run typecheck
npm run build
```

Tests use the mock Home Assistant and a throwaway MariaDB on port 33306.
The integration tests are skipped if that database isn't running, and they
refuse to run unless the database's name contains "test".

```powershell
docker run -d --rm --name mychores-test-db -e MARIADB_ROOT_PASSWORD=testroot -e MARIADB_DATABASE=mychores_test -e MARIADB_USER=mychores -e MARIADB_PASSWORD=testpass -p 127.0.0.1:33306:3306 mariadb:11
```

```powershell
npm test
```
