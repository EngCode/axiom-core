# Issues

Open **Issues** for all Personal tasks. Open a project through **Projects → Project → Issues**
or use its shortcut under **Issues** in the sidebar. Both reach the project's Issues tab.
Older project issue links open the same tab.

![Issues in List view grouped by status, with saved views and filters](../assets/screens/preview-issues.webp)

## Views and filters

Use **Task view** to switch between List, Board, and Activity. List groups tasks by status
and shows subtasks under their parents. Board displays a column per status and lets you
sort cards by task order, priority, due date, newest first, or title.

Search matches titles, keys, and labels. Status pills show counts after applying the search
and priority filters. Project selection in workspace Issues opens the corresponding project tab.

## Triage

Click an issue in the project Overview or in the Personal Issues list to select
it and open its preview. Click another row to switch issues. Choose **Inspect**
to see the description and activity, then **Open editor** to make changes.
Choose **Blocked** in Overview to open the same Issues list filtered to open
issues with a Blocked status or label.

With a row focused, Up and Down move selection, Space opens or closes the
preview, and Enter expands and focuses the inspector. Escape restores the
preview and returns focus to the selected row. Reduced motion switches the
panel width instantly. In Team, use the **Triage** task view.

## Status order

Choose **Reorder statuses** in List or Board. Drag a status grip or focus it and use the
arrow keys. The saved order applies to both views across the Personal workspace. Empty
status sections are available while reordering. Choose **Done reordering** to return to
normal task controls.

In List, drag task rows to reorder them. Dropping a root task on a row in another group
adopts that group's status. The Board has separate card drag handles and status selectors.

## Activity

Activity shows recorded task changes in reverse chronological order. Workspace Issues
includes tasks across projects, while a project Issues tab includes changes associated
with that project. A task moved between projects can appear in both timelines. Project
metadata edits appear under the project's own Activity tab.

## Saved views

Use **Save view** to store the current combination of status, priority, search and
view mode under a name. Select a saved view from the dropdown to restore it. Views
are stored per workspace (or per project) in the browser.

## Recurring tasks

Set **Repeat** on a task to daily, weekly, or monthly. When the task is marked done,
the next occurrence is created automatically with the due date advanced and status
todo.

## Dependencies

Set **Blocked by** on a task to another issue. A **Blocked** badge appears while the
blocker is open. Double-click a row in the triage table to open the full task editor.

## Row anatomy

| Element | Behaviour |
| --- | --- |
| Status circle | toggles done/todo without opening the dialog |
| Key | monospace `WEB-4`, hidden below 640 px |
| Title | truncates; clicking selects and previews the issue |
| Labels | first two, hidden below 768 px |
| Due chip | “Today”, “Tomorrow”, weekday, date, or `Nd overdue` (danger colours) |
| Priority | bar indicator; tooltip carries the label |
| Project | coloured dot + name on wide screens; “Personal” when no project |

## Creating and editing

- New issues receive a sequential key from the project prefix (`WEB-1`) or `TASK-1`.
- The dialog is a large two-column editor: title and description on the start side, status,
  priority, project, due date, repeat and blocker on the end side. Checklist, subtasks,
  attachments and activity sit under the description. See
  [issue-dialog.md](../features/issue-dialog.md).
- The status circle is the fastest path: one click completes; another restores to todo.

## Subtasks in the list

A subtask is rendered directly under its parent, with indentation and a vertical guide. The parent
shows a total subtask count, and the status group count includes descendants. Subtasks complete
with their own status circle; they do not move into another status group.

Dragging is hierarchy-aware: root tasks reorder within their status group, subtasks reorder only
among siblings. The drop target is a vertical accent rail on the leading edge of the row, not a
whole-row replacement highlight.

## Rich task content

Inside the edit dialog an existing task has three extra surfaces:

- **Checklist** — items with done state; the row shows a `done/total` badge.
- **Subtasks** — child issues created with `parentId`; complete or open them from the parent.
- **Attachments** — native file picker copies the file into the app data folder; open or remove it
  later. Paths are validated against that folder before opening.

The description uses the shared rich-text editor (bold, italic, underline, heading, lists, quote,
link). Notes and documents can also be linked to a task; the task dialog shows those links.
## Empty states

- No issues at all: “No issues yet” with a create action.
- Filters match nothing: “No issues match those filters” with *Clear filters*.

## Footer line

Shows `Showing N issues` (and `of total` when filtered), plus a reminder about reordering and
completing issues.

## Known gaps

- List row order is manual. Board card sorting is available separately from status ordering.
- No bulk selection or multi-select.
- Filter state is not persisted across reloads (saved views are stored per workspace).
- Task dependencies support a single blocker per task.
