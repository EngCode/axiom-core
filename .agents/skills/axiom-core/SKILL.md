---
name: axiom-core
description: Follow Abdullah Ramadan’s Axiom Core coding conventions when implementing, refactoring, or reviewing its React, TypeScript, Rust/Tauri, SQLite, or Team pilot code. Use for shared Personal and Team UI, workspace data contracts, isolated desktop QA, and Axiom issue or release work tied to this repository.
---

# Axiom Core coding style

Read the repository root `AGENTS.md` for the project map and workflow. Use `docs/project-structure.md` when choosing where code belongs. Consult `docs/features/team-pilot.md` for the pilot and `docs/resources/LOCAL-API.md` for authorized interaction with the installed tracker.

## Naming and comments

- Use camelCase for TypeScript variables and functions, PascalCase for components and types, and uppercase constants for shared fixed values. Follow neighboring kebab-case source filenames. Use snake_case for Rust functions, variables and modules, and PascalCase for Rust types. Preserve camelCase at existing serialized client boundaries.
- Use `const` by default and `let` when a value changes. Use strict comparisons and template literals for interpolation. Prefer named functions and plain data over classes that add only indirection. Use array methods for straightforward transforms, and a loop when it expresses early exit, ordered awaits or state changes more clearly.
- Keep functions focused. Treat about 30 lines as a cue to look for a coherent extraction, especially for handlers with multiple responsibilities. Keep tightly related steps together when splitting would make the flow harder to follow.
- For substantial modules, follow the repository’s section pattern. Keep the numbered index aligned with the actual sections. Add intent comments where a decision or boundary needs explanation.

```ts
/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Task Board
 */

//=====> Imports <=====//

//=====> Task Board <=====//

//===> Preserve the selected status when the board refreshes <===//
```

## Shared UI and workspace ownership

- Start with the existing controls in `src/components/ui.tsx` and semantic tokens in `src/index.css`. Match type size, spacing, button heights and focus states to the closest shipped screen. Use logical start/end spacing so layout also works in RTL.
- Change shared project presentation in `project-card.tsx` and `project-fields.tsx`. Change shared board and list behavior in `task-board.tsx`, `task-status-section.tsx` and `task-row-controls.tsx`. Keep derived ordering and counts in `src/lib/derive.ts`.
- Pass typed records, callbacks and supported actions to shared components. Keep Personal store access and Team requests in the workspace caller. Reuse the shared pointer-sort hook for drag interactions so Windows WebView2 and the browser run the same behavior.
- Preserve features already supported by a surface, such as Personal hierarchy, keyboard controls and project menus. Expose Team controls only when the data contract and the member role support the action. Add fields to the relevant workspace contract and persistence before presenting them as available.
- Keep routes responsible for navigation and composition. Put reusable domain UI under `src/components/` and transport, persistence and derived logic under `src/lib/`. Start with a concrete shared behavior before introducing a broader abstraction.

## Data, security and compatibility

- Personal mutations use `useApp()` intent methods and the native persistence layer. Review the TypeScript type, Rust serialization and SQLite migration together when a local stored shape changes. Give older records safe defaults and preserve their identifiers and relationships.
- Team transport lives in `src/lib/team/team-api.ts`. On the server, validate input, scope records to the workspace and project, enforce current membership, and use parameterized SQL. Preserve revision checks so a stale save surfaces a conflict. Recheck access before a write when request handling has yielded.
- Render user text through React or the existing rich-text sanitizer. Preserve existing credential, filesystem and workspace boundaries. Keep raw tokens, generated credentials, copied user data and release secrets out of logs, committed files and examples.
- Keep Team sharing explicit and preserve Personal’s account-free offline behavior. Keep the personal loopback API distinct from Team hosting. Use native path utilities for filesystem paths and keep platform-specific behavior at the native boundary.

## Planned features (context)

- Multi-language (i18n): extract UI strings into locale files; use a language selector in settings. Keep strings in components, not in derived logic.
- Project cost and time tracking: aggregate per project and per issue; reuse the statistic-card and derive helpers.
- Two-column task details dialog: status/priority selects first, then title and editor, then checklist/subtasks, then project/due date/repeat/blocked by in a grid. Follow the redesigned task-editor layout.

## Verification and handoff

- Exercise the changed entry point and inspect the diff. Run the relevant commands in `AGENTS.md`. When a shared project or task component changes, exercise both Personal and Team, including the Team Viewer state when controls are affected.
- For desktop QA, use an isolated identifier ending in `.qa`, a separate data directory, and a separate WebView profile. Keep the QA instance independent of the installed app, global shortcut and live Local API. Use a disposable Team service or test workspace for write and conflict checks.
- For a documented feature or public contract change, update the relevant usage or API documentation with the code. Use the live Axiom project only for requested tracking work. Verify task changes through the supported API.
- Keep the report direct. State the result, the checks that actually passed, and any acceptance or rollout still pending. Point to the diff or exact files when that helps the maintainer verify the work.
