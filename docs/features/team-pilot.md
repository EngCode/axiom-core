# Team access pilot

This localhost pilot starts a Team Workspace beside the existing personal app. Team identities,
sessions, roles, projects, tasks, notes and documents live in a separate SQLite file on the pilot server.

## Run locally

Use Node 24. Build the app with `pnpm build`, then start the service with `pnpm team:pilot`.
Open [Team sign-in](http://127.0.0.1:47616/team) in separate browsers or browser profiles.
In the separate Axiom desktop QA build, select **Team** in the workspace switch and enter `http://127.0.0.1:47616`.

On first start the server saves randomly generated test login details in
`.axiom-data/team-pilot/credentials.json`. Use the Admin, Member, and Viewer accounts.
The credentials file and database are local and ignored by Git. Keep this pilot on loopback.
Laragon can run alongside it. The app and API are served on a single port, so the pilot
does not require Apache changes or access to Laragon's existing MySQL databases.

## Acceptance checks

1. Sign in as three users and confirm they see the same workspace with distinct roles.
2. Create a project with a brief as Member and open its card in both other clients. Team shows
   its own Projects and Tasks, with project shortcuts in the sidebar.
3. On desktop, switch to Personal and back. Personal project links and local actions should
   appear only in Personal, and the Team session and last view should be restored.
4. Create and assign a task, then move it between columns and verify the board and progress counts update.
5. Refresh the browser or desktop window. The current sign-in and open project should survive.
6. Open the same task for editing in two clients. Save one and verify that the second shows a conflict and can reload the saved task.
7. Confirm Viewer cannot write and Member cannot administer roles. Downgrade or remove a member and verify their existing session respects the change.

The hosted browser shows Team only. Desktop switches between the local and shared workspaces. The pilot UI refreshes the workspace periodically. An account is issued a separate short-lived
session on each sign-in. The browser or desktop window keeps the session token in session storage,
so refreshing preserves it and closing the session can require a new sign-in. Sign-out revokes
the token on the server when reachable. The service checks current membership on each protected request.

## Shared notes and documents

Open **Notes** or **Documents** from Team navigation to see the workspace collection. Open either from a project to see that project's entries. New entries created there inherit the project. Both screens use the same editor, folders and project/task link controls as Personal. Notes support tags and pins. Documents support preview, pins and nested pages.

Admin and Member can create, edit and delete entries and organize folders. Viewer can browse and read. In Team, select **Save changes** before leaving the screen. If another member saved a newer revision, **Reload saved version** discards the local draft and opens the newest revision. Deleting a folder moves its contents to its parent. Deleting a document moves its immediate subpages to its parent.

## Personal and Team project and task coverage

| Area | Team coverage | Remaining work |
| --- | --- | --- |
| Project details | Create and edit name, brief and target date. See task progress and project notes and documents. | Overview and milestones, richer project metadata, project ordering and safe archive/delete. |
| Task details | Title, description, priority, due date, assignee and status. Viewers can open task details. | Stable task keys, task deletion and project moves. |
| Workflow | Shared Board and List, drag between statuses, text/status/project filters and board sorting by priority or due date. | Custom statuses and Backlog, priority filters, saved views and milestone rollups. |
| Task structure | Team assignees and links from shared notes and documents. | Subtasks, checklists, task-side links, shared attachments, comments and history. |

## Next milestones

- Start with stable task keys and the rest of the task lifecycle, then shared workflows and project milestones. Add task structure and shared attachments on top of those contracts.
- Company deployment with HTTPS, a production database, invitations, access administration, and backup/restore.
- Private hosted workspaces for personal sync and a mobile companion.

Keep device-local preferences and the personal Library local. Sharing or copying personal project data into a team workspace requires an explicit action.
