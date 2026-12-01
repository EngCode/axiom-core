# Axiom Core

**A private, local-first workspace for independent work.**

Axiom Core is a desktop app for freelancers and individuals who need one place for projects,
tasks, notes, documents and a personal media library — without an account, a subscription or a
browser tab. Your work lives in SQLite on your machine.

![Axiom Core dashboard](docs/assets/screens/preview-dashboard.png)

> **Status:** Personal beta with an opt-in Team pilot. Axiom Core v0.3.0 adds Local API support for
> creating projects, managing notes and documents, and running the five mini tools.

## Why it exists

Most tools are built for teams and rented by the seat. A freelancer needs fewer features, used
deeply:

- **One workspace, not five tabs.** Client projects, task lists, notes, briefs and the media you
  already own sit beside each other.
- **Local first.** No account, no sync service, no telemetry. Close the app and nothing leaves.
- **Made for a desktop.** Tray-first, global quick capture, real windows and a keyboard-first
  command palette.
- **Yours to change.** Themes, identity, backgrounds and data live in the repo and on disk.

## What is inside

| Area | What it does |
| --- | --- |
| **Dashboard** | Greeting, open/overdue stats, focus list, quick add, project progress, weekly chart, activity |
| **Projects** | Colour-coded cards, target dates, progress, detail workspace, archive/restore, delete with item choices |
| **Tasks** | Nested subtasks, checklists, attachments, rich descriptions, hierarchy-aware drag sorting, context menus |
| **Milestones** | Due dates, status, linked tasks and completion rollup inside a project |
| **Documents** | Folder tree, child pages, rich-text editor, project/task links, search, deep links |
| **Notes** | Folder tree, rich-text notes, tags, pinning, project and task links |
| **Library** | One entry per series, Movies/Series → English/Arabic/Anime categories, poster grid, search and filters, rebuild with backup |
| **User / themes** | Profile, Classic/Paper/Terminal, local or per-page backgrounds, help, data reset |
| **Tools** | Local image resize, conversion, tint, palette extraction and WCAG contrast |
| **Command palette** | `⌘K` / `Ctrl+K` to navigate, search or create |

## Desktop experience

- **Tray first** — *Quick capture*, *Open Axiom Core*, *Quit*. Closing the window destroys it; the
  app stays in the tray.
- **Global quick capture** — `Ctrl+Alt+Space` opens a 560×152 frameless capture window with an
  Inbox/project picker.
- **Single instance** — a second launch focuses the running app.
- **Offline** — the release binary serves embedded assets; no dev server needed.

## Stack

React 19 · TypeScript · Vite 8 · Tailwind CSS 4 (CSS-first tokens) · React Router 7 ·
lucide-react · Tauri 2 · Rust · SQLite (WAL, bundled).

No UI kit, no state library, no icon package beyond lucide. State is a typed reducer; persistence
is a snapshot into SQLite with a localStorage cache.

## Getting started

Requires Node **20.19+** (or 22.12+), pnpm, Rust and the Tauri prerequisites.

```bash
pnpm install
pnpm dev          # http://localhost:5273
pnpm typecheck
pnpm build
```

Desktop shell:

```bash
pnpm dev                                         # terminal 1 — Vite on 5273
cargo run --manifest-path src-tauri/Cargo.toml   # terminal 2
```

Release:

```bash
pnpm build
cargo build --release --features custom-protocol --manifest-path src-tauri/Cargo.toml
```

### Reclaim local build space

With local builds stopped, run `cargo clean --manifest-path src-tauri/Cargo.toml` from the repository root. Save any installers you want to keep from the Cargo target's bundle directories first. A Windows cleanup removed 20.9 GiB of Cargo output and left about 0.65 GiB in the workspace before rebuilding. The next Rust build recompiles dependencies and takes longer than an incremental build.

## Install

Installers are published on **[GitHub Releases](https://github.com/EngCode/axiom-core/releases)** —
they are not committed to the repository.

| Platform | Download |
| --- | --- |
| Windows x64 | NSIS `.exe` — per-user, no admin prompt; MSI for a machine-wide/admin install |
| Linux x64 | `.deb` |
| macOS (Apple Silicon / Intel) | `.dmg` |

- **Signed when the release secrets are set** — the publisher name appears in the SmartScreen
  prompt. Unsigned local builds may ask for *More info → Run anyway*; macOS Gatekeeper may require
  right-click → **Open**.
- **Updates install in place** from **User → Updates**. The update preserves the
  database, notes, posters and library index are preserved. Linux ships a `.deb` only, and its
  update asks for elevation before installing the package.
- First launch copies the bundled workspace seed, so the Axiom Core project and docs are already
  there.
- Data stays in the platform app-data folder (`%APPDATA%\com.axiom.core\axiom.db` on Windows);
  uninstalling does not delete it.
- Tagged releases are built by CI for all three platforms. See
  [installer.md](docs/features/installer.md) for signing, the update channel, local build commands
  and the test checklist.

### Environment overrides

| Variable | Effect |
| --- | --- |
| `AXIOM_START_HIDDEN=1` | Start in the tray without opening a window |
| `AXIOM_DISABLE_GLOBAL_SHORTCUT=1` | Skip the system-wide quick-capture shortcut for a separate QA instance |
| `AXIOM_DATA_DIR=<path>` | Put `axiom.db` somewhere other than AppData |
| `AXIOM_WEBVIEW_DATA_DIR=<path>` | Keep the WebView2 profile outside AppData |

## Your data

- **SQLite** at `%APPDATA%\com.axiom.core\axiom.db`; WAL mode, versioned schema.
- **localStorage** cache (`axiom.state.v1`) for instant start and cross-window sync.
- Library copies store a path **relative to the volume**, never a drive letter.
- **Reset demo data** restores the seed workspace. Deleting `axiom.db` while the app is closed
  resets everything.
- No sync, no export yet — planned.

## Connect AI agents

The Personal Local API lets agents find projects and tasks, create projects, update tasks, manage
notes and documents, run the five mini tools, and read the media Library. Use Axiom Core **v0.3.0
or later** for the full set of routes. Run the agent on the same computer as the desktop app.

### Install the Codex skill

1. Install Axiom Core and Node.js 24. Open Axiom Core and enable **User → Local API → Enabled**.
2. In a terminal with the Codex CLI, run these commands. If you already have a checkout, start in
   its root and run the two `codex plugin` commands.

   ```bash
   git clone https://github.com/EngCode/axiom-core.git
   cd axiom-core
   codex plugin marketplace add .
   codex plugin add axiom-core@axiom-core-tools
   ```

3. Run `codex plugin list --marketplace axiom-core-tools` to check that **Axiom Core** is installed
   and enabled. Keep the checkout as the source for this local marketplace.
4. Start a local Codex chat and try this prompt.

   > Use `$axiom-core:axiom-core-local` to summarize the open tasks in my Axiom Core project.

On a standard Windows installation, the skill's client can read the API port and token from
Axiom's desktop settings with your authorization. For other setups, supply `AXIOM_LOCAL_API_TOKEN`
and, if needed, `AXIOM_LOCAL_API_PORT` to the local executor. Keep the token out of prompts,
command arguments, and committed files.

### Connect another agent or HTTP client

Give the agent the [complete skill folder](plugins/axiom-core/skills/axiom-core-local), including
its script and reference files, or configure its HTTP client directly. Use the port shown in
**User → Local API** (`47615` by default) and send the token in the `Authorization: Bearer <token>`
header. You can check the connection with `GET http://127.0.0.1:47615/v1/health`, which requires
no token. The [Local API guide](docs/resources/LOCAL-API.md) lists the routes and payloads.

## Documentation

The app ships its own offline documentation (`/docs`), and the source lives in `docs/`:

- [Documentation index](docs/README.md)
- [Project structure](docs/project-structure.md)
- [Architecture](docs/architecture.md)
- [Core API](docs/resources/CORE-API.md)
- [Design system](docs/resources/DESIGN.md)
- [Product spec](docs/resources/SPEC.md)

![Documentation inside the app](docs/assets/screens/preview-docs.png)

## Structure

```
src/
├── components/   shell, sidebar, topbar, primitives, issues, documents, context menus
├── lib/          types, store, derive, actions, core API, appearance, themes
├── pages/        dashboard, issues, projects, project detail, notes, documents, library, tools, settings
├── App.tsx       providers, routes, overlays
└── index.css     design tokens and base styles
src-tauri/        Rust shell, SQLite, tray, scanner, commands
docs/             in-app documentation and assets
```

## Roadmap

1. **Personal workflow.** Improve Today and Upcoming, saved views, and search across tasks, notes, and documents.
2. **Team access pilot.** Add distinct accounts, workspace membership, Admin/Member/Viewer roles, and a three-client localhost acceptance test.
3. **Shared work.** Connect a project and task board to the team server. Add assignees, comments, activity by person, and record revisions before expanding to shared notes and files.
4. **Company deployment.** Enable explicit project sharing, choose project visibility rules, and package a server with HTTPS, invitations, backups, and recovery.
5. **Personal continuity.** Add private hosted workspaces and a mobile companion for quick capture, due tasks, and updates. Evaluate offline team editing after the pilot.

The local workspace remains available without an account. The Library and tools backlog remains lower priority. See the [Team pilot](docs/features/team-pilot.md) and [product spec](docs/resources/SPEC.md).
