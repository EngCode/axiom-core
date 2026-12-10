# Local API for AI clients

**Status:** v1 · **Bind:** `127.0.0.1` only · **Default port:** `47615`

Axiom Core can expose its workspace to an external AI client through a small HTTP server. The
server runs inside the desktop app, never on the network, and every request except the health check
needs the workspace token.

## Enable and configure

Open **User → Local API**:

- **Port** — default `47615`. If another program owns it, choose another free port (for example
  `47616`), save, then restart Axiom Core. The app reports the bind error in the same card.
- **Token** — generated on first run. Copy it into the client; treat it like a password.
- **Enabled** — turn the server off without deleting the token.

Settings live in the workspace database (`api.port`, `api.token`, `api.enabled`). Changing the port
takes effect after the next app start; the token takes effect after restart as well.

## Connect

```bash
curl -H "Authorization: Bearer <token>" http://127.0.0.1:47615/v1/snapshot
```

An AI tool can use any HTTP client with a custom header:

```json
{
  "baseUrl": "http://127.0.0.1:47615",
  "headers": { "Authorization": "Bearer <token>" }
}
```

`GET /v1/health` is the only unauthenticated route, useful as a connection test.

## Routes

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/v1/health` | unauthenticated health and version |
| GET | `/v1/version` | API and app version |
| GET | `/v1/snapshot` | full workspace snapshot |
| GET | `/v1/projects` | projects |
| POST | `/v1/projects` | create a Personal project |
| GET | `/v1/projects/{id}` | project plus its tasks |
| GET | `/v1/issues?project=&status=&parent=` | filtered tasks |
| GET | `/v1/issues/{id-or-key}` | one task |
| PATCH | `/v1/issues/{id-or-key}` | partial update |
| POST | `/v1/issues` | create a task |
| GET, POST | `/v1/notes`, `/v1/documents` | list or create writing entries |
| GET, PATCH, DELETE | `/v1/notes/{id}`, `/v1/documents/{id}` | read, update or delete one writing entry |
| GET | `/v1/tools` | list mini tools and image limits |
| POST | `/v1/tools/{id}` | run resize, convert, tint, palette or contrast |
| GET | `/v1/library/overview` | library totals, kinds, category counts, volumes, roots |
| GET | `/v1/library/categories` | categories with `applies_to` and `byKind` counts |
| GET | `/v1/library/roots` | registered scan roots |
| GET | `/v1/library/runs` | recent rebuild history |
| GET | `/v1/library/items` | paginated titles, filters below |
| GET | `/v1/library/items/{id}` | one title with seasons and files |
| GET | `/v1/openapi.json` | machine-readable route list |

Task fields use camelCase; statuses are `backlog`, `todo`, `in_progress`, `done`; priorities are
`urgent`, `high`, `medium`, `low`, `none`.

Task responses include `parentId` as the stored parent task ID, or `null` for a top-level task.
On create or update, set `parentId` to an existing task ID or key. For tasks in a project, both
tasks must reference the same project ID. Inbox tasks can be nested under other Inbox tasks.
Omit `parentId` on update to keep the link, or send `null` or an empty string to detach. Nested
subtasks are supported. Unknown parents, cross-project links, self-parenting, cycles and unknown
request fields return HTTP 400. A project change must leave parent and child links within the same project.

Use `GET /v1/issues?parent=PARENT-KEY` to list direct children. The filter also accepts a parent ID
and combines with the project, status and workflow status filters. An unknown parent returns HTTP 400.

To create a project, send a `name` and optionally `key`, `description`, `color`, `status`,
and `targetDate` (YYYY-MM-DD). The API generates an available key when omitted. A duplicate
explicit key returns `409`. The response includes the project ID for task and writing links.

Project, task, note and document writes update the open app window without a restart.

```bash
curl -X PATCH \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"parentId":"PB-369"}' \
  http://127.0.0.1:47615/v1/issues/<issue-id>
```

## Notes and documents

List entries across Personal or pass `?project=PROJECT_ID` to filter them. Create and patch accept
`title`, `content`, `pinned`, `projectId`, `folderId` and `taskId`. Notes also accept `tags`
and documents accept `parentId`. Use existing record IDs. Supply `null` to clear an association
and omit fields to keep them unchanged. Deleting a document moves its immediate children to its
parent or the top level. Content accepts up to 1 MB and can be plain text or Markdown.

## Mini tools

Tools process the supplied input in memory. Image tools accept `imageBase64` containing standard
Base64 bytes for PNG, JPEG, or WebP. Limits are 8 MiB, 4,096 pixels per edge, and 8 megapixels.
Image results contain `imageBase64`, `mimeType`, `width`, and `height`.

| Tool | Extra fields or result |
| --- | --- |
| `resize` | `width`, `height`, or both. A single dimension preserves aspect ratio. Returns PNG. |
| `convert` | `format` (`png`, `jpeg`, `webp`), optional JPEG `quality` (1–100). WebP is lossless. |
| `tint` | Optional hex `color` and `intensity` (0–100). Returns PNG. |
| `palette` | Returns `palette`, an array of up to ten hex colors. |
| `contrast` | `foreground` and `background` hex colors. Returns ratio and WCAG ratings. |

## Library (read-only)

The library routes expose the same paginated reads as the app. They never write; scans and rebuilds
stay in the desktop UI.

```bash
curl -H "Authorization: Bearer <token>" \
  "http://127.0.0.1:47615/v1/library/items?kind=series&category=anime&page=1&pageSize=40"
```

| Query | Values |
| --- | --- |
| `kind` | `movies`, `series`, `games`, `books`, `music` |
| `category` | category key, e.g. `english`, `arabic`, `anime` |
| `status` | any stored status, e.g. `acquired` |
| `search` | substring of title or folder path |
| `sort` | `title`, `recent`, `size`, `episodes` |
| `page`, `pageSize` | 1-based page and slice size |

The response contains `items` (one card per title, with `seasonCount` and `episodeCount`), plus
`total`, `page`, `pageSize` and `pageCount`. Use `/v1/library/items/{id}` only when the season or
file breakdown is needed; it returns the per-file copies for that title.

## Agent prompt

Codex users can install the [Axiom Core plugin](../../plugins/axiom-core/plugin.json)
from the Axiom Core Tools local marketplace and invoke its `axiom-core-local` skill.
The [skill](../../plugins/axiom-core/skills/axiom-core-local/SKILL.md) and its bundled
Node client also work as standalone instructions for agents running on the Axiom host.

A useful instruction for an external agent:

> You are connected to Axiom Core at `http://127.0.0.1:47615`. Send the bearer token on every
> request. Read `/v1/snapshot` before mutating. Update tasks with `PATCH /v1/issues/{id}` and create
> them with `POST /v1/issues`. Never invent task ids or keys. Library routes are read-only; use
> `/v1/library/items` for paginated titles and `/v1/library/items/{id}` for seasons and files.

## Security

- Loopback only.
- Token required on all data routes.
- No CORS credentials; no remote bind.
- The server stops when Axiom Core exits.

## Next

- Per-client tokens and scopes.
- A dedicated `/v1/docs` search endpoint.
- Optional write audit log.
