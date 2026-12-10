# Axiom Core Local API

## Connection

The desktop app must be running with **User → Local API → Enabled**. The default address is `http://127.0.0.1:47615`. A custom client can set `AXIOM_LOCAL_API_PORT` and supply the token through `AXIOM_LOCAL_API_TOKEN`. The bundled client accepts only this loopback host and checks the app identity before attaching credentials. On Windows, `--desktop-settings` selects the installed Personal app's port and token from `%APPDATA%\com.axiom.core\axiom.db`. Use the explicit environment settings for another authorized local profile.

When the API is unreachable, check that this is the machine running Axiom and check the port and enabled state. A `401` means the supplied token does not match the running app. Changes to the port or token take effect after an app restart. Ask before restarting the user's active desktop app.

## Requests

In the examples, `$client` is the absolute path to `scripts/axiom.mjs` in the installed skill. Omit `--desktop-settings` to use the environment instead.

```powershell
node $client --desktop-settings GET '/v1/health'
node $client --desktop-settings GET '/v1/projects'
node $client --desktop-settings GET '/v1/issues/AXI-164'
node $client --desktop-settings GET '/v1/issues?project=PROJECT_ID&status=in_progress'
```

| Operation | Method and path |
| --- | --- |
| Check API version and advertised routes | `GET /v1/version`, `GET /v1/openapi.json` |
| Read project with its tasks | `GET /v1/projects/{id}` |
| Create a project | `POST /v1/projects` |
| Read wider Personal workspace | `GET /v1/snapshot` |
| Read tasks or one task | `GET /v1/issues?project={id}&status={status}&parent={id-or-key}`, `GET /v1/issues/{id-or-key}` |
| Discover custom board columns | `GET /v1/workflow-statuses` |
| Create task | `POST /v1/issues` |
| Update task | `PATCH /v1/issues/{id-or-key}` |
| List or create writing entries | `GET` or `POST /v1/notes`, `/v1/documents` |
| Read, update or delete one entry | `GET`, `PATCH` or `DELETE /v1/notes/{id}`, `/v1/documents/{id}` |
| Discover or run a mini tool | `GET /v1/tools`, `POST /v1/tools/{id}` |
| Inspect the Library | `GET /v1/library/overview`, `/categories`, `/roots`, `/runs`, `/items`, `/items/{id}` under `/v1/library` |

The project filter takes the actual project ID. Omit unused filters and URL-encode query values. The Library item list supports `kind`, `category`, `status`, `search`, `sort`, `page` and `pageSize`. Read the individual item for seasons or file copies.

## Task payloads

Use a title for creation, with optional `projectId`, `parentId`, `description`, `status`, `priority`, `labels` and `dueDate`. Updates accept the same fields as a partial patch. Use `YYYY-MM-DD` dates. Omitted patch fields keep their current values. An empty string clears a due date or project association on update. Unknown task payload fields return HTTP 400. Read back the saved issue to confirm.

- Use `parentId` to move an existing task under another task. Accepts a task ID or key in the same project, including another Inbox task for an Inbox child. On create, supply the matching `projectId` for a child in a project. Task responses return the stored parent ID or `null`. Send `null` or an empty string on update to detach. Nested subtasks are supported. Unknown parents, cross-project links, self-parenting and cycles return HTTP 400.
- Use `?parent=PB-369` to list direct children by parent key or use the stored parent ID. It combines with the other issue filters. An unknown parent returns HTTP 400. Check `GET /v1/openapi.json` for support on the running installation before sending the new field.

- Status values are `backlog`, `todo`, `in_progress` and `done`.
- On Axiom Core 0.3.1 and newer, list custom columns with GET /v1/workflow-statuses. Each result has an id, label and workflow role. The issue endpoints return workflowStatusId. Filter the issue list with ?workflowStatusId=ID.
- Send workflowStatusId on create or update to select a column. The API derives status from the column role. If you also send status, it must match. An unknown ID returns HTTP 400. Send null on update to clear the column assignment and keep the current role, or send a different built-in status to change the role.

- Priority values are `urgent`, `high`, `medium`, `low` and `none`.

Supply JSON through standard input with `-`, or use a local JSON file as the last argument.

```powershell
@{title='Review launch checklist'; projectId=$project.id; priority='high'} |
  ConvertTo-Json -Compress |
  node $client --desktop-settings POST '/v1/issues' -
@{parentId='PB-369'} |
  ConvertTo-Json -Compress |
  node $client --desktop-settings PATCH "/v1/issues/$($issue.id)" -
```

If shell output would include records beyond the user's request, select the relevant fields before displaying output. Use the documented HTTP routes from any host client that can safely supply a bearer header and reach the local process.

## Projects and writing

Projects require `name` and accept `key`, `description`, `targetDate` (YYYY-MM-DD), `color` and `status`. An omitted key is generated. Supported colors are violet, blue, emerald, amber, rose and cyan. Status values are active, paused and done.

Notes and documents accept `title`, `content`, `pinned`, `projectId`, `folderId` and `taskId`. Notes also accept `tags` and documents accept `parentId`. Use existing IDs. Omit fields to preserve existing values and send `null` to clear an association. List entries with `?project=PROJECT_ID` when scoped to a project. Deleting a document rehomes its immediate children.

## Mini tools

Run contrast with `foreground` and `background` hex colors. Image tools take `imageBase64` (PNG, JPEG or WebP). Use `width` or `height` for resize, `format` and optional JPEG `quality` for conversion, or hex `color` and `intensity` (0–100) for tint. Palette returns hex colors. WebP output is lossless.

For an image result, decode the Base64 locally. This example keeps image bytes out of shell output:

```powershell
$payload = @{
  imageBase64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($inputPath))
  format = 'webp'
} | ConvertTo-Json -Compress
$result = $payload | node $client --desktop-settings POST /v1/tools/convert - | ConvertFrom-Json
if ($LASTEXITCODE -eq 0 -and $result.imageBase64) {
  [IO.File]::WriteAllBytes($outputPath, [Convert]::FromBase64String($result.imageBase64))
}
```
