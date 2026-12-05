# AGENTS.md — Axiom Core Agent Handbook

Read this before changing Axiom Core. Use the [Axiom Core coding skill](.agents/skills/axiom-core/SKILL.md) for implementation details.

## Project and scope

Axiom Core is Abdullah Ramadan’s local-first project and task manager. Personal works offline without an account. Team is an opt-in shared workspace with server-owned data and role-based access. The Axiom tracker project key is `AXI`.

- **One frontend.** Personal desktop, Team desktop and hosted Team share React, the design tokens and domain components. Each workspace owns its data, permissions and mutations.
- **Read the code to establish current behavior.** Use `package.json`, Tauri configuration and the release workflow for current commands and packaging. Use the [product spec](docs/resources/SPEC.md) and the active Axiom backlog for direction.
- **Work in the requested scope.** Preserve existing changes, keep builds and private data out of source changes, and leave release publication or live installation to explicitly requested work.

## Repository map

| Area | Start here |
| --- | --- |
| Routes, workspace switching and shell | `src/App.tsx`, `src/pages/`, `src/components/app-shell.tsx`, `src/components/sidebar.tsx` |
| Shared UI and design tokens | `src/components/`, `src/components/ui.tsx`, `src/index.css` |
| Personal state and task/project actions | `src/lib/store.tsx`, `src/lib/types.ts`, `src/lib/derive.ts` |
| Native commands, SQLite and desktop lifecycle | `src-tauri/src/lib.rs`, `src-tauri/src/data/` |
| Team client and localhost service | `src/lib/team/team-api.ts`, `src/pages/team.tsx`, `team/server.mjs` |
| Product and developer documentation | [Project structure](docs/project-structure.md), [architecture](docs/architecture.md), [Team pilot](docs/features/team-pilot.md) |

## How we work

- Extend the closest existing pattern. Put project cards, task boards, list rows and comparable form behavior in shared components. Let route code supply records and actions through typed props.
- Keep related UI in its feature folder under `src/components/`. Use `issues/` for Personal issue composition, `tasks/` for shared task controls, and `team/` for Team-specific views and adapters.
- Keep route state and composition in `src/pages/`. Put feature-specific contracts, persistence and processing in the matching `src/lib/` folder. Keep Team schema changes in `team/db.mjs` and authorization and mutations in the matching handler.
- Keep the Phenix-style comment landmarks used in this repository. Use an ordered `Reference By Comment` header for substantial files and intent comments such as `//===> Resolve Saved Workspace <===//`. Match the neighboring file for naming, indentation and comment syntax.
- Favor short, readable functions, clear names, early guards, and existing dependencies. Preserve API and data compatibility, including existing SQLite records and Team task revisions.
- Keep Personal search, shortcuts and writes in the Personal scope. Team writes go through its API, which enforces membership and roles. A UI permission check controls what is shown, while the server makes the authorization decision.
- Library scans auto-detect genres from genre-named folders; a scan root can override this with a genre level (0 = auto). Rebuilds preserve manually edited genres.
- Treat `dist/`, `src-tauri/target/` and installers as generated output. Preserve local databases, profiles, backups and credentials. The desktop’s loopback API serves local automation. The Team service is a separate pilot.

- Before using UI SDK, follow the `ui-sdk` skill if it is installed and read `node_modules/@ui-sdk/react/docs/llms.txt`. To build a new component, also search `node_modules/@ui-sdk/react/docs/core.md` by heading and read `node_modules/@ui-sdk/react/docs/rendering.md`.

## Verification and tracking

Commit each completed task separately. Push verified work to `staging` and promote it to `main` through a pull request. Keep `main` and `staging` as the permanent branches.

Choose the checks that exercise the changed behavior. Run `pnpm typecheck` and `pnpm build` for frontend changes, `pnpm test:team` for Team service changes, and `cargo test --manifest-path src-tauri/Cargo.toml --lib` for relevant native changes. The Team pilot and its tests use Node 24 for `node:sqlite`.

Test browser and desktop behavior when it differs. Use a separately identified desktop QA build with disposable data and a separate WebView profile. Use mouse input in WebView2 for pointer-drag changes. Your QA work must keep the installed app and its personal workspace available.

Keep one current desktop QA artifact in `release/`. Replace the previous QA build after verifying the new one. Keep historical release installers in `release/archived-local-installers/`.

When the task includes use of active Axiom, update the corresponding `AXI` issue through the documented Local API and verify its status. Record the actual check and keep acceptance-dependent issues open until accepted. Report what changed, what was verified and any remaining work. Link to the relevant files instead of pasting their full contents unless asked.

When moving an issue to Testing QA, leave a short What to test comment with the entry point, steps, and expected result. Use a What to test block in the issue description when the tracker has no comments.
