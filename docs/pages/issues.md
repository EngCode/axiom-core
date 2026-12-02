# Issues

Open **Issues** for all Personal tasks. Open a project through **Projects → Project → Issues**
or use its shortcut under **Issues** in the sidebar. Both reach the project's Issues tab.
Older project issue links open the same tab.

## Views and filters

Use **Task view** to switch between List, Board, and Activity. List groups tasks by status
and shows subtasks under their parents. Board displays a column per status and lets you
sort cards by task order, priority, due date, newest first, or title.

Search matches titles, keys, and labels. Status pills show counts after applying the search
and priority filters. Project selection in workspace Issues opens the corresponding project tab.

## Triage

Open **Blocked** on project Overview to see blocked tasks in Triage, or choose
**Triage** in the task view picker. Blocked means an open task with a workflow
status named Blocked. Personal also recognizes a Blocked label.

Tab into the list and use Up and Down to select a task. Space opens or closes
a preview that follows selection. Enter expands the inspector and moves focus
to it. Escape restores the preview and focuses the selected row. The expanded
inspector shows the task description and activity. **Open task** opens the
existing detail dialog.

The same interaction works in Personal and Team. Team shows assignees and uses
the signed-in user's permissions. Reduced motion switches the inspector width
instantly.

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

## Row anatomy

| Element | Behaviour |
| --- | --- |
| Status circle | toggles done/todo without opening the dialog |
| Key | monospace `WEB-4`, hidden below 640 px |
| Title | truncates; clicking opens the issue dialog |
| Labels | first two, hidden below 768 px |
| Due chip | “Today”, “Tomorrow”, weekday, date, or `Nd overdue` (danger colours) |
| Priority | bar indicator; tooltip carries the label |
| Project | coloured dot + name on wide screens; “Personal” when no project |

## Creating and editing

- New issues receive a sequential key from the project prefix (`WEB-1`) or `TASK-1`.
- The dialog is documented in [issue-dialog.md](../features/issue-dialog.md).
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

Shows `Showing N issues` (and `of total` when filtered), plus a reminder that rows edit and
circles complete.

## Known gaps

- List row order is manual. Board card sorting is available separately from status ordering.
- No bulk selection, multi-select or saved views.
- Filter state is not persisted across reloads.
- No task dependencies or recurring tasks.
