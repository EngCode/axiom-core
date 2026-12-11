# Axiom Core

**A local-first desktop workspace for people who own their work from brief to delivery.**

Plan projects, track tasks and milestones, and keep notes and documents with the work.
Personal runs offline without an account and stores your workspace in SQLite on your computer.
Team is an opt-in collaboration pilot with separate accounts and shared records.

[Download Axiom Core](https://github.com/EngCode/axiom-core/releases/latest) ·
[Connect AI agents](#connect-ai-agents) ·
[Try the Team pilot](#try-the-team-pilot) ·
[Develop from source](#develop-from-source)

![Axiom Core dashboard in Classic showing task metrics, the Focus queue, and tool shortcuts](docs/assets/screens/dashboard-classic.webp)

## Workspace

Use **Calendar** to scan the month in Compact view, then switch to Detailed view for the week.
Open a project from the sidebar to get to its issues, calendar, milestones, or documents.
The toolbar search opens the command palette for pages, issues, notes, and actions.

![Compact Calendar showing scheduled work and project filters](docs/assets/screens/preview-calendar.webp)

Start with **Classic**, or choose Graphite, Paper, or Mist in **Appearance**. The live preview
shows changes to the theme and background before you leave settings.

![Appearance showing the Classic theme and live workspace preview](docs/assets/screens/preview-appearance.webp)

| Classic | Graphite | Paper | Mist |
| --- | --- | --- | --- |
| ![Dashboard in Classic](docs/assets/screens/dashboard-classic.webp) | ![Dashboard in Graphite](docs/assets/screens/dashboard-graphite.webp) | ![Dashboard in Paper](docs/assets/screens/dashboard-paper.webp) | ![Dashboard in Mist](docs/assets/screens/dashboard-mist.webp) |

Open **User settings** from the sidebar to edit your profile, back up your workspace, manage the Local API, or check for updates.

![User settings showing profile and workspace controls alongside appearance, updates, and Local API](docs/assets/screens/preview-settings.png)

## Install and update

Choose the installer for your platform from the [latest GitHub release](https://github.com/EngCode/axiom-core/releases/latest).

| Platform | Installer |
| --- | --- |
| Windows x64 | NSIS `.exe` for a per-user installation, or `.msi` for a machine-wide installation |
| Linux x64 | `.deb` package |
| macOS | `.dmg` for Apple Silicon or Intel |

The first launch opens a sample workspace you can explore. For an existing installation, open
**User → Updates → Check for updates**. Updates install in place and preserve your workspace.
Linux may ask for elevation to install the package. See the [installer guide](docs/features/installer.md)
for signing, troubleshooting and platform details.

## Landing site and documentation

Run `pnpm dev:site` for the landing page and its searchable documentation, or `pnpm build:site`
to generate the static site in `dist-site/`. Use `pnpm preview:site` to preview that output.
The site and the desktop documentation reader both use the Markdown files in `docs/`.

To publish on GitHub Pages, choose **GitHub Actions** in the repository’s **Settings → Pages**,
then run **Publish website** on `main` from the Actions tab. The workflow uploads only the
static site and is independent of the desktop release workflow.

## What you can do in Personal

| Area | Available now |
| --- | --- |
| Projects | Write a brief, set a target date, track milestones and progress, and archive completed projects. |
| Tasks | Switch between a board and list, set custom statuses, filter, sort and save views, use subtasks, checklists, attachments, recurring tasks and task dependencies. |
| Calendar | Review dated tasks, milestones and project targets in a compact month or detailed week view. |
| Notes and documents | Write with rich text, organize content in folders, link it to projects or tasks, nest document pages, and reuse note templates with backlinks. |
| Dashboard | Review open and overdue tasks, project progress, and recent activity. |
| Library | Index local media across volumes, browse categories and genres, and track watch progress. |
| Mini tools | Resize, convert and tint images, extract palettes, and check WCAG contrast. Image tools support batch workflows and presets where applicable. |

Press **Ctrl+K** or **⌘K** for the command palette. Use **Ctrl+Alt+Space** in the desktop app for
quick capture. On Windows, drag the integrated title bar to move the window. Closing the main
window leaves Axiom running in the tray. See the
[keyboard guide](docs/features/keyboard.md) for more shortcuts.

### Back up and move your workspace

Use **User → Backup & restore** to export a folder containing the SQLite database, Library
covers, and task attachments. Importing a backup prepares it for the next restart and keeps a
pre-import copy of the current workspace. The backup contains the Library catalog. Keep copies of
your media files separately. On Windows, the default database is
`%APPDATA%\com.axiom.core\axiom.db`. See the [backup guide](docs/features/backup.md) for migration
between computers.

## Connect AI agents

Use Axiom Core **v0.3.0 or later** for the expanded Personal Local API. Agents can read projects
and tasks, create projects, create or update tasks, manage notes and documents, run the mini tools,
and read the Library. Keep Axiom running on the same computer as the agent and enable the API in
**User → Local API**. Axiom Core 0.3.1 adds discovery and assignment of custom task board columns.

### Install the Codex skill

You need Node.js 24 and the Codex CLI. Run the following commands, or run only the two
`codex plugin` commands from an existing checkout.

```bash
git clone https://github.com/EngCode/axiom-core.git
cd axiom-core
codex plugin marketplace add .
codex plugin add axiom-core@axiom-core-tools
```

Run `codex plugin list --marketplace axiom-core-tools` to verify that the plugin is installed and
enabled. Keep the checkout as the source of the local marketplace. Try this prompt in a local Codex chat.

> Use `$axiom-core:axiom-core-local` to summarize the open tasks in my Axiom Core project.

On a standard Windows installation, the bundled client can read the port and token from the
desktop settings with your authorization. For other setups, supply `AXIOM_LOCAL_API_TOKEN` and,
if needed, `AXIOM_LOCAL_API_PORT` to the local executor. Keep the token out of prompts, command
arguments, and committed files.

### Connect another agent or HTTP client

Give another agent the [complete skill folder](plugins/axiom-core/skills/axiom-core-local) with
its scripts and references. You can also use an HTTP client directly. Check the port in
**User → Local API** and send the token in the `Authorization: Bearer <token>` header for data
requests. The health check on the default port needs no token.

```bash
curl http://127.0.0.1:47615/v1/health
```

The [Local API guide](docs/resources/LOCAL-API.md) covers routes, payloads, and image limits.

## Try the Team pilot

Team supports shared projects, assigned tasks, boards, notes, and documents. Admins manage
membership, Members can edit, and Viewers have read access. Team stores its own data on the local
pilot service. Your Personal workspace remains separate.

With Node.js 24 and pnpm installed, run these commands from the repository root.

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm team:pilot
```

Open [Team sign-in](http://127.0.0.1:47616/team) in a browser or select **Team** in the desktop app
and enter `http://127.0.0.1:47616`. The first launch writes test credentials to
`.axiom-data/team-pilot/credentials.json`. Use separate browser profiles to test multiple roles.
The pilot listens on loopback. See the [Team pilot guide](docs/features/team-pilot.md) for
role checks, coverage, and remaining work.

## Develop from source

Use Node.js 24 for the frontend, Team service, and agent tools. Install pnpm, stable Rust, and the
platform prerequisites listed in the [installer guide](docs/features/installer.md).

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Vite serves the frontend at `http://localhost:5273`. To run the desktop shell with hot reload,
stop the standalone Vite server and run `pnpm tauri dev`. Use a separate QA identifier ending in
`.qa`, data directory, and WebView profile when testing alongside your installed app. Follow
[AGENTS.md](AGENTS.md) for the isolation and verification conventions.

```bash
pnpm typecheck
pnpm build
pnpm test:team
cargo test --manifest-path src-tauri/Cargo.toml --lib
```

Run `pnpm build:win`, `pnpm build:linux`, or `pnpm build:mac` on the corresponding platform to
package an installer. To reclaim native build space, stop local builds, save any installers you
want to keep from the Cargo bundle directories, and run
`cargo clean --manifest-path src-tauri/Cargo.toml`. The next native build recompiles dependencies.

### Repository map

| Path | Responsibility |
| --- | --- |
| `src/pages/` | React route state and screen composition |
| `src/components/` | Shared controls and components grouped by feature |
| `src/lib/` | Personal and Team state, API clients, media utilities, and tool processing |
| `src-tauri/` | Tauri shell, Personal SQLite, backups, updater, and Local API |
| `team/` | Local Team HTTP service, SQLite schema, and role-checked handlers |
| `plugins/axiom-core/` | Codex plugin and portable agent skill |
| `docs/` | In-app documentation, feature guides, and product specifications |

Start with the [documentation index](docs/README.md), [project structure](docs/project-structure.md),
and [architecture](docs/architecture.md).

## Roadmap

- **Personal** · Improve Today and Upcoming, saved views, and search across the workspace.
- **Team** · Add stable task keys, more task workflows, milestones, and shared attachments.
  Company deployment needs HTTPS, invitations, and a backup and recovery workflow.
- **Across desktops** · Explore optional [Personal sync](docs/features/personal-sync.md).

See the [product spec](docs/resources/SPEC.md) for broader direction.
