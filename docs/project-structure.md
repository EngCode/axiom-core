# Project structure

Axiom Core is two applications in one repository: a React frontend and a Rust/Tauri desktop shell.
Both live side by side so the UI can be developed in a browser and shipped inside the desktop app.

```text
axiom-core/
├── index.html                 Vite entry, first-paint theme script
├── package.json               frontend scripts and dependencies
├── vite.config.ts             dev server (5273, strict), React + Tailwind plugins
├── tsconfig.json              strict TypeScript config, `@/` alias → src/
├── pnpm-workspace.yaml        hoisted/copy install layout for Windows
├── README.md                  how to run the project
│
├── src/                       the React application
│   ├── main.tsx               entry: main window or quick-capture window
│   ├── App.tsx                providers, routes, global overlays
│   ├── index.css              semantic tokens, base styles, motion
│   │
│   ├── pages/                 one file per route
│   │   ├── dashboard.tsx      /
│   │   ├── issues.tsx         /issues
│   │   ├── projects.tsx       /projects
│   │   ├── notes.tsx          /notes
│   │   ├── quick-capture.tsx  desktop capture window
│   │   ├── documents.tsx      /documents (planned feature shell)
│   │   ├── library.tsx        /library (category tree, paginated grid, rebuild)
│   │   ├── tools.tsx          /tools (docs, identity, appearance, data)
│   │   ├── user.tsx           /user (profile, appearance, help, data)
│   │   ├── tools.tsx          /tools image utilities
│   │   └── docs.tsx           /docs reference viewer
│   │
│   ├── components/            shell, primitives and domain components
│   │   ├── app-shell.tsx      sidebar + topbar + scroll container
│   │   ├── sidebar.tsx        navigation, projects, theme picker, reset
│   │   ├── topbar.tsx         breadcrumb, search, new issue, theme, avatar
│   │   ├── ui.tsx             Button, Input, Select, Card, Modal, Progress, …
│   │   ├── theme-picker.tsx   theme menu
│   │   ├── issues/           Personal issue dialogs, rows, lists and attachments
│   │   ├── tasks/            shared board, row controls and status sections
│   │   ├── projects/         project cards, fields, progress and dialogs
│   │   ├── documents/        shared editor, explorer and document views
│   │   ├── notes/            shared notes view
│   │   ├── team/             Team views, dialogs and writing adapter
│   │   ├── library/          catalog tiles, item details and management dialogs
│   │   ├── tools/            image controls, presets and contrast tool
│   │   ├── markdown.tsx       dependency-free docs renderer
│   │   ├── context-menu.tsx   viewport-clamped action menu
│   │   ├── folder-tree.tsx    nested folders for notes and documents
│   │   ├── drag-overlay.tsx    floating drag label
│   │   ├── app-background.tsx  theme-aware background layer
│   │   └── command-palette.tsx  ⌘K palette
│   │
│   └── lib/                   state, logic and adapters
│       ├── types.ts           AppState, Issue, Project, Note, Activity
│       ├── personal/          seed, snapshots, reducer, persistence and desktop bridges
│       ├── team/              Team client types, transport and workspace hooks
│       ├── library/           media contracts, formatting and native bridges
│       ├── tools/             tool catalog, presets, contrast and browser image processing
│       ├── meta.ts            status/priority/project vocabularies
│       ├── derive.ts          stats, focus scoring, progress, week series
│       ├── utils.ts           dates, due labels, formatting, `cn()`
│       ├── themes/            theme registry and saved preference fallback
│       ├── store.tsx          useApp context, intent methods, provider
│       ├── ui.tsx             overlay state and global shortcuts
│       ├── docs.ts            markdown library, sections, link resolution
│       ├── actions.ts        typed project/issue action contract
│       ├── rich-text.tsx     shared rich editor and sanitizer
│       ├── attachments.ts    native attachment bridge
│       ├── use-pointer-sort.ts pointer-driven sorting (no HTML5 drag)
│       ├── appearance.ts      background defaults and normalization
│       ├── identity.ts        defaults for name/workspace/owner
│       ├── window.ts          native window title bridge
│       └── tauri.ts           `isTauri()` environment check
│
├── src-tauri/                 the desktop shell and Rust core
│   ├── Cargo.toml             tauri, plugins, rusqlite, release profile
│   ├── tauri.conf.json        product name, windows, build hooks, bundle icons
│   ├── capabilities/          what the webview may call
│   ├── icons/                 app and tray icons
│   └── src/
│       ├── main.rs            Windows entry point
│       ├── lib.rs             tray, hotkey, windows, commands, lifecycle
│       ├── library_scan.rs    walker, grouping, season/title parsing, stable ids
│       ├── library_db.rs      category/root CRUD, rebuild, paginated query, item detail
│       ├── http_api.rs        loopback read/write API
│       ├── attachments.rs     attachment storage, covers, cross-platform file open
│       └── data/
│           ├── api.rs         core issue mutations (load → validate → save)
│           ├── models.rs      serde models shared with the frontend
│           └── db.rs          schema, migrations, queries, writes
│
├── docs/                      documentation (this folder)
│   ├── assets/
│   │   ├── screens/          feature screenshots
│   │   └── styles/           design explorations│   ├── README.md              index
│   ├── project-structure.md   this file
│   ├── architecture.md        stack and data flow
│   ├── pages/                 one document per screen
│   ├── features/              one document per feature
│   ├── resources/             product, library and design specs
│   └── *.png                  rendered previews and design directions
│
├── design/                    static HTML explorations (not shipped)
│   ├── paper.html
│   └── terminal.html
│
└── public/                    static assets (favicon)
```

## Where does a change belong?

| You want to… | Start here |
| --- | --- |
| Add or change a screen | `src/pages/` + route in `src/App.tsx` + sidebar in `src/components/sidebar.tsx` |
| Add a reusable control | `src/components/ui.tsx`, documented in `docs/resources/DESIGN.md` |
| Change how Personal tasks are created/updated | `src/lib/store.tsx` for intent methods and `src/lib/personal/personal-reducer.ts` for transitions |
| Change derived numbers (counts, focus, progress) | `src/lib/derive.ts` |
| Add a field to tasks, notes or projects | `src/lib/types.ts` → reducer → `src-tauri/src/data/models.rs` → SQLite migration in `db.rs` |
| Add a theme | `src/styles/themes/` + `src/lib/themes/registry.ts` |
| Add an OS feature (tray, hotkey, notification, file access) | `src-tauri/src/lib.rs`, then a command and a bridge in `src/lib/` |
| Change the database schema | `src-tauri/src/data/db.rs`: add a migration step, bump `PRAGMA user_version` |
| Document a page or feature | `docs/pages/` or `docs/features/`, then link it from `docs/README.md` |

## Personal and Team workspaces

Pages supply workspace data and actions. Personal pages use `useApp()`. Its provider dispatches to `src/lib/personal/personal-reducer.ts`. Snapshot normalization lives in `src/lib/personal/personal-snapshot.ts` and cache, SQLite and window synchronization live in `src/lib/personal/use-personal-persistence.ts`.

The Team page keeps route state, filters and selection. Its project overview, task views and dialogs live in `src/components/team/`. The page gets session restore, refresh and typed write actions from `src/lib/team/use-team-workspace.ts`, which uses the transport in `src/lib/team/team-api.ts`.

The pilot starts HTTP and dispatches requests in `team/server.mjs`. `team/db.mjs` opens SQLite, applies backward-compatible schema changes and provisions first-run data. `team/session-handlers.mjs` owns authentication and session routes. Workspace, task and writing handlers own their queries and mutations.

- Change board layout, pointer drag, or card move controls in `src/components/tasks/task-board.tsx`. Both workspaces render it. Board ordering is derived in `src/lib/derive.ts`.
- Change project card layout in `src/components/projects/project-card.tsx` and project form fields in `src/components/projects/project-fields.tsx`. Workspace pages supply metadata, links, and supported actions.
- Change list section behavior in `src/components/tasks/task-status-section.tsx` and task row controls in `src/components/tasks/task-row-controls.tsx`. The Personal issue list supplies its existing hierarchy and row actions. Team supplies its server-backed actions and permissions.

A workspace exposes a control when its data and permissions support the action. The shared components render the controls and report user intent to their caller.

## Where new code goes

| Responsibility | Location |
| --- | --- |
| Route parameters, page layout and feature coordination | `src/pages/` |
| A screen panel, dialog or complex control | Its feature folder in `src/components/` |
| Data contracts, persistence, API clients and processing | Its feature folder in `src/lib/` |
| Team authorization and writes | The matching `team/*-handlers.mjs` module |
| Team schema compatibility | `team/db.mjs` |

Project Detail composes its overview, milestones, and record panels. Library owns catalog filters and pagination, while its drawer and dialogs own their form state. Tools owns batch selection and outputs, while its image processor is a browser module that can run independently of React.

## Conventions

- **Routes** are kebab-case paths; filters and selections travel in the query string.
- **Components** use kebab-case filenames and PascalCase exports. Shared primitives live in `ui.tsx`.
- **State changes** go through `useApp()` intent methods, never through direct object mutation.
- **Derived values** are computed in `derive.ts`, not stored in the state.
- **Paths** are stored relative to a volume; absolute paths are resolved at use time.
- **Docs** keep the four statuses — shipped, partial, planned, exploration — and link to code.
