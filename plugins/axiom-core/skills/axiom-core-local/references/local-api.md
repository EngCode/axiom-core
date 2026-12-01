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
| Read wider Personal workspace | `GET /v1/snapshot` |
| Read tasks or one task | `GET /v1/issues?project={id}&status={status}`, `GET /v1/issues/{id-or-key}` |
| Create task | `POST /v1/issues` |
| Update task | `PATCH /v1/issues/{id}` |
| Inspect the Library | `GET /v1/library/overview`, `/categories`, `/roots`, `/runs`, `/items`, `/items/{id}` under `/v1/library` |

The project filter takes the actual project ID. Omit unused filters and URL-encode query values. The Library item list supports `kind`, `category`, `status`, `search`, `sort`, `page` and `pageSize`. Read the individual item for seasons or file copies.

## Task payloads

Use a title for creation, with optional `projectId`, `description`, `status`, `priority`, `labels` and `dueDate`. Updates accept the same fields as a partial patch. Use `YYYY-MM-DD` dates. The installed v1 API treats omitted fields as unchanged. An empty string clears a due date or project association on update. Read back the saved issue to confirm.

- Status values are `backlog`, `todo`, `in_progress` and `done`.
- Priority values are `urgent`, `high`, `medium`, `low` and `none`.

Supply JSON through standard input with `-`, or use a local JSON file as the last argument.

```powershell
@{title='Review launch checklist'; projectId=$project.id; priority='high'} |
  ConvertTo-Json -Compress |
  node $client --desktop-settings POST '/v1/issues' -
@{status='in_progress'} |
  ConvertTo-Json -Compress |
  node $client --desktop-settings PATCH "/v1/issues/$($issue.id)" -
```

If shell output would include records beyond the user's request, select the relevant fields before displaying output. Use the documented HTTP routes from any host client that can safely supply a bearer header and reach the local process.
