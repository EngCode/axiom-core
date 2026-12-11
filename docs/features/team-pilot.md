# Team access pilot

This localhost pilot starts a Team Workspace beside the existing personal app. Team identities,
sessions, roles, projects, tasks, notes and documents live in a separate SQLite file on the pilot server.

## Run locally

Use Node 24. Build the app with `pnpm build`, then start the service with `pnpm team:pilot`.
Open [Team sign-in](http://127.0.0.1:47616/team) in separate browsers or browser profiles.
In the separate Axiom desktop QA build, select the **Team** workspace tab to open the sign-in popup over Personal. Enter `http://127.0.0.1:47616` for the local pilot. After sign-in, the **Personal** and **Team** tabs restore the last view in each workspace.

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
| Project details | Edit brief, target date, colour and status. Reorder current projects, archive and restore. Admins can permanently delete archived projects. | Project cost tracking. |
| Task details | Stable TEAM keys, project moves, confirmed deletion, and revision checks. | Saved views and additional filters. |
| Workflow | Team admins can add, rename, and remove custom columns. Built-in roles include Backlog. Completion and rollups follow the workflow role. | Teams can define their own labels within the built-in roles. |
| Task structure | Checklists, parent tasks, task-side links to shared writing, attachments, comments, and actor-attributed activity. | Attachments support download. |

On **Team → Projects**, members and admins can drag a current project's grip or
focus it and use Up and Down to change the workspace order. Paused projects stay in
the grid and sidebar. Archiving moves the project into **Archived** and hides its
sidebar shortcut while keeping its tasks and writing accessible. Restore returns
it to the current grid in its saved position. Viewers can browse either section.

An admin can permanently delete a project after archiving it and confirming the
action. Deletion removes its tasks, attachments, comments, milestones and
project-scoped saved views. Shared notes and documents remain in the workspace
with their links to the deleted records cleared.

In a Team task, use **Blocked by** to link up to ten tasks in the same project. Admins
and members can edit the links. Viewers can open linked tasks and see their completion
state. A task with an open prerequisite is marked Blocked on the board, list, and
triage, and is included in the project's **Blocked** shortcut. Completing the last
prerequisite clears the dependency indicator. A custom Blocked status or label can
still keep a task in the shortcut.

Members and admins can edit tasks, milestones, comments, and files. Viewers can open the
same task and project records, read activity, and download attachments. Task deletion
keeps linked writing and removes its task association. Moving a task keeps its key and
clears links to the original project's milestones. Unlink subtasks before moving their
parent. Clear dependency links before moving a linked task to another project.
Attachments allow up to 20 files per task and 8 MiB per file. Activity records
new changes and shows the most recent 100 entries for the selected task or project.

## Copy from Personal

Open a Personal project and choose **Copy to Team** while signed in as a Team
Member or Admin. Review the destination, project name and target date, then
select the tasks and optional content you want to share. When both a parent
and child are selected, Team keeps their relationship and assigns new keys.

Copy creates an independent project in one server transaction. Retrying the
same request returns the original result. Each task, note, document, milestone and desktop attachment is opt-in. Selecting
a task also enables its attachments in the review form. Up to 8 MiB of selected
files can be sent in a copy. Team keeps task and document parent relationships and
writing and milestone links when the related records are also selected. A missing
selected file stops the copy before any data is sent.

## Next milestones

- Test the project and task workflows with Admin, Member and Viewer accounts before expanding the Team deployment.
- For an internal rollout, use the [self-hosted deployment guide](team-deployment.md).
- Private hosted workspaces for [Personal sync across desktops](personal-sync.md).

Keep device-local preferences and the personal Library local. Sharing or copying personal project data into a team workspace requires an explicit action.
