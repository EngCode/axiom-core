# AGENTS.md — Axiom Core Agent Handbook

> **Read this file before changing anything.** It has the rules and the current state of the project.
> How the code works is in the docs under `docs/`. Read the page for the part you are about to change.
> The detailed coding conventions are in `.agents/skills/axiom-core/SKILL.md`.

- **Last updated:** 2026-12-05
- **Axiom project:** Axiom Core (`AXI`)
- **Branches:**
  - `main` is the stable line and the working branch (latest tagged release `v0.3.12`).
  - `staging` is kept as the previous promotion line.
  - `codex/*` feature branches were retired; work now happens on `main`.
- **Maintainer:** Abdullah Ramadan

---

## 1. What this project is

Axiom Core is Abdullah Ramadan's local-first project and task manager. Personal works offline without an account. Team is an opt-in shared workspace with server-owned data and role-based access.

**One frontend.** Personal desktop, Team desktop and hosted Team share React, the design tokens and domain components. Each workspace owns its data, permissions and mutations.

**Personal** is the local-first workspace: projects, tasks, milestones, calendar, notes, nested documents, a local media Library, shortcuts, search, and a local automation API. **Team** adds shared records and role-based access over a separate localhost service.

| Item | Value |
| --- | --- |
| App name | Axiom Core |
| Version | 0.3.12 |
| Frontend | React 19 + TypeScript + Vite + Tailwind 4 |
| Desktop | Tauri 2 (Rust) |
| Database | SQLite (Personal) |
| Team service | Node 24 (`team/server.mjs`, `node:sqlite`) |
| Text domain / prefix | `axiom` / `AXI` |
| Project key | `AXI` |

## 2. Where to read before you change something

| You are changing… | Read |
| --- | --- |
| anything, the first time | `docs/project-structure.md`, `docs/architecture.md` |
| routes, workspace switching, shell | `src/App.tsx`, `src/pages/`, `src/components/app-shell.tsx`, `src/components/sidebar.tsx` |
| shared UI and design tokens | `src/components/`, `src/components/ui.tsx`, `src/index.css` |
| Personal state and task/project actions | `src/lib/store.tsx`, `src/lib/types.ts`, `src/lib/derive.ts` |
| native commands, SQLite, desktop lifecycle | `src-tauri/src/lib.rs`, `src-tauri/src/data/` |
| Team client and localhost service | `src/lib/team/team-api.ts`, `src/pages/team.tsx`, `team/server.mjs` |
| Library (media) | `docs/pages/library.md`, `docs/features/media-library.md`, `docs/resources/LIBRARY.md` |
| a build script, CI, a release | `package.json`, `.github/workflows/` |
| the Local API | `docs/resources/LOCAL-API.md`, `docs/resources/CORE-API.md` |
| product spec | `docs/resources/SPEC.md` |

## 3. Rules

**Build**
- Never hand-edit `dist/` or `src-tauri/target/`. Change `src/` or `src-tauri/src/` and rebuild (`pnpm build`, `cargo build`).
- Commit the rebuilt output only when a release is requested; otherwise leave generated output untracked.

**Scope**
- Work in the requested scope. Preserve existing changes, keep builds and private data out of source changes, and leave release publication or live installation to explicitly requested work.
- Keep Personal search, shortcuts and writes in the Personal scope. Team writes go through its API, which enforces membership and roles. A UI permission check controls what is shown, while the server makes the authorization decision.

**UI and components**
- Extend the closest existing pattern. Put project cards, task boards, list rows and comparable form behavior in shared components. Let route code supply records and actions through typed props.
- Keep related UI in its feature folder under `src/components/`. Use `issues/` for Personal issue composition, `tasks/` for shared task controls, and `team/` for Team-specific views and adapters.
- Keep route state and composition in `src/pages/`. Put feature-specific contracts, persistence and processing in the matching `src/lib/` folder. Keep Team schema changes in `team/db.mjs` and authorization and mutations in the matching handler.
- Keep the Phenix-style comment landmarks used in this repository. Use an ordered `Reference By Comment` header for substantial files and intent comments such as `//=== > Resolve Saved Workspace < ===//`. Match the neighboring file for naming, indentation and comment syntax.

**Data and compatibility**
- Favor short, readable functions, clear names, early guards, and existing dependencies. Preserve API and data compatibility, including existing SQLite records and Team task revisions.
- Library scans auto-detect genres from genre-named folders; a scan root can override this with a genre level (0 = auto). Rebuilds preserve manually edited genres.

**Security**
- Personal data stays local. Do not exfiltrate tokens or credentials. Keep the Local API token in process memory only.

**What to avoid**
- Abstractions and design patterns for their own sake.
- Breaking an API without a migration path.
- Editing generated files by hand.
- Delegating large batches of work to subagents without a clear plan.

## 4. Verification checklist

Before saying a change is done:

- [ ] `pnpm typecheck` for frontend changes.
- [ ] `pnpm build` for frontend changes.
- [ ] `pnpm test:team` for Team service changes.
- [ ] `cargo test --manifest-path src-tauri/Cargo.toml --lib` for relevant native changes.
- [ ] Test browser and desktop behavior when it differs. Use a separately identified desktop QA build with disposable data and a separate WebView profile. Use mouse input in WebView2 for pointer-drag changes. Keep the installed app and its personal workspace available.
- [ ] No generated file edited by hand.
- [ ] Update the Axiom task with what changed, the commits and how it was verified.
- [ ] A fix the maintainer must test goes to the **Testing QA** status, not done, with a QA note.

## 5. Open debt, decisions and gotchas

### Known bugs and debt (open tasks)

None open.

### Planned features (new)

| Area | Issue | Task |
| --- | --- | --- |
| i18n | Multi-language support (under assessment — see `docs/features/i18n.md`) | AXI-303 |

### Team feature parity (planned)

| Feature | Task |
| --- | --- |
| Team saved views and filters | AXI-307 |
| Team task labels | AXI-308 |
| Team task dependencies | AXI-309 |
| Team project colour, status and archive | AXI-310 |
| Team recurring tasks and reminders | AXI-311 |
| Team writing templates and internal links | AXI-312 |
| Team time tracking | AXI-313 |
| Team project cost | AXI-314 |

See `docs/features/team-parity.md` for the gap inventory and delivery order.

### Shipped in v0.3.12

| Feature | Task |
| --- | --- |
| Two-column task details dialog | AXI-306 |
| Project cost tracking (manual estimated/actual) | AXI-304 |
| Time tracker for projects and issues | AXI-305 |
| Documentation, README screenshots and AGENTS.md refresh | AXI-299 |

### Shipped in v0.3.11 (was recommended)

| Feature | Task |
| --- | --- |
| Saved issue views (Personal) | AXI-293 |
| Recurring tasks and local reminders | AXI-294 |
| Writing templates and internal links | AXI-295 |
| Task dependencies and project planning | AXI-296 |

### Gotchas

- **Genre detection** only matches folder names in `GENRE_BUCKETS` (minus generic collection terms). Use the genre level override on a scan root for non-standard folder names.
- **Rebuilds** preserve manually edited genres via `COALESCE`; a cleared genre (empty) may be re-filled by a scanned genre.
- **Item ids** come from the scanner's grouping identity (`kind:category:slug`), so a normal rescan updates rows instead of duplicating them. Category overrides do not change the id.
- **WebView2** is required for the desktop app; the installer embeds the bootstrapper.
- **Team service** uses Node 24 (`node:sqlite`); do not run its tests under another Node version.

## 6. Work queue (Axiom, open only)

Work happens on `main`, with `staging` kept as the previous promotion line. Releases: bump the version, update the changelog, push the tag `v<version>`.

- **Testing QA (awaiting maintainer):** none.
- **Todo:** AXI-303 (i18n assessment — decision pending).
- **Backlog:** AXI-307, AXI-308, AXI-309, AXI-310, AXI-311, AXI-312, AXI-313, AXI-314.

Tasks are read and updated through the Axiom Core Local API (the `axiom-core` agent skill): list the AXI tasks, set a task to `in_progress` when you start, and add a note on what changed, the commits and how it was verified.

**Testing QA.** A finished fix or feature that the maintainer has to test is not set to `done`. Move it to the custom status **Testing QA** (`status: in_progress` plus the `workflowStatusId` of "Testing QA" from `GET /v1/workflow-statuses`); only the maintainer moves it to done. Add a QA note linked to the task (`POST /v1/notes` with `taskId`, title `QA AXI-xxx : how to test`, tag `qa`) with what changed, how to test, and expected result.

## 7. Ask the maintainer first

- the spacing scale or breakpoint names;
- renaming classes, functions, options or block names;
- removing backward compatibility or a migration path;
- the database schema or custom tables;
- changing the installer/update channel;
- the icon or brand assets.

## 8. Working style expected by the maintainer

- Be direct: say what was done, what failed and what is next.
- Don't stall silently. If something is blocked, say so and move on.
- Do the work directly, and say what you deferred.
- Give exact file paths and real diffs.
- Verify syntax after every change.
- Follow the surrounding code; don't add a new pattern where one exists.
- Phenix is a long-term personal project: reliability matters more than speed.

*End of handbook.*