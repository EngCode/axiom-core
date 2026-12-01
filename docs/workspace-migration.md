# Axiom architecture migration

**Status:** accepted for the v0.3.0 rollout

**Tracker:** Axiom Core (`AXI`)

Move Axiom toward one implementation of shared project and task behavior. Keep pages focused on route state and composition, use domain components for UI, and keep workspace actions, transport and persistence in their own modules. Personal stays local and account-free. Team keeps its server-owned records, roles and revision checks.

This is a source-code migration. Each stage should leave the app usable with the current desktop database and Team pilot. Add a data migration only if a later change needs a new stored shape.

## Urgent stages

| Stage | Work | Acceptance |
| --- | --- | --- |
| AXI-160 · 1. Team workspace boundary | Extract session restore, workspace refresh, errors and typed mutations from the Team route. Keep dialog drafts and URL state in the route. | Sign in, refresh and switch back to Team. Verify the same project loads, role changes remain effective and stale saves still surface a conflict. |
| AXI-161 · 2. Team view and form ownership | Move project overview, task filters and member management into focused domain components. Reuse the existing project and task controls for both workspaces. | Projects, the task index, Board/List, and member management keep their current behavior. Personal and Team run the same relevant shared interactions. |
| AXI-162 · 3. Personal store boundaries | Separate snapshot normalization and persistence from project and task transitions in small edits. Keep the existing `useApp()` entry points. | Existing SQLite and cached snapshots still load. Verify keyboard capture, project edits, task moves and persistence after restart. |
| AXI-163 · 4. Team server boundaries | Separate session, workspace and task handlers around the existing API. Keep authorization, validated data, and revision checks at the server boundary. | Run the server regression tests and verify Viewer, membership revocation, task conflicts and concurrent edits against a disposable Team service. |
| AXI-164 · 5. Regression and rollout | Review common components, documentation and generated-file scope. Test Personal and Team in isolated desktop QA and hosted Team in the browser before an update. | Record the results in Axiom and keep acceptance-dependent work open for manual testing. Package or publish only when requested. |

## Verification and review

AXI-160 through AXI-164 are complete. The project owner accepted the current structure on 2026-12-01 and noted that code organization and readability can be revisited later.

- Personal browser QA loaded a legacy cache and populated the current cache key. Desktop QA opened a disposable copy of the installed SQLite workspace, edited a project brief and target date, created a task with the keyboard, and moved it with a WebView2 pointer drag. The project and task changes survived a restart.
- Team QA used Chrome, Edge and desktop WebView2 as Admin, Member and Viewer. It covered shared project and task writes, Board and List filters, the task index, session restoration, conflict recovery, workspace switching, role changes and membership revocation. The Team regression test also confirmed one winner across concurrent writes using the same revision.
- TypeScript, the frontend build and the Team regression test passed. Rust reported 21 passed and one ignored development database rebuild test. Vite reported a chunk above 500 kB.
- `cargo clean --manifest-path src-tauri/Cargo.toml --target-dir <verified-target>` cleared 5,863,329,051 bytes of generated Cargo output after testing. The next native build will recompile dependencies.

Open `release/Axiom Migration QA.exe` to review the isolated desktop build. The local Team review service is at `http://127.0.0.1:47617/team`. Enter `http://127.0.0.1:47617` in desktop Team sign-in and use the test accounts in `.axiom-data/team-migration-qa/credentials.json`.

### v0.3.0 rollout check

On 2026-12-01, the installed app reported v0.3.0 and returned the existing Axiom Core project over Local API v1. The public updater manifest advertised v0.3.0 with a signed Windows installer. Frontend typechecking, the production build, and the Team server regression tests passed from staging commit `64c02ae`.

- **Personal desktop QA.** The v0.3.0 QA executable loaded a disposable copy of the installed SQLite workspace. A project brief and target date, a task created with the keyboard, and a task moved with a real WebView2 drag all survived a restart.
- **Hosted Team QA.** Admin and Member sessions in Chrome and Edge shared a task. Board and List rendered the saved state. A stale edit surfaced the conflict and could reload the saved task. The project and list view reopened after a refresh.
- **Desktop Team QA.** A Viewer could open the shared task in read-only mode and return to the same view after switching to Personal and back.

For a later source review, start with [the project map](project-structure.md), [the shared task board](../src/components/tasks/task-board.tsx), [Personal persistence](../src/lib/personal/use-personal-persistence.ts), and [Team request routing](../team/server.mjs).

## How to migrate

- Follow the root `AGENTS.md` and the `axiom-core` skill. Copy the closest established pattern and use the repo’s numbered comment sections where they help navigate a file.
- Migrate one boundary at a time. Keep route links, storage keys, API response shapes and existing user data compatible unless the stage explicitly changes their contract.
- Continue using the shared board, rows, project cards and form controls. Add workspace-specific behavior through typed callbacks or supported fields.
- Run the relevant build, tests and isolated smoke checks for the stage. Leave the installed app and live personal data out of write tests. Record the results and any remaining acceptance in the tracker.
