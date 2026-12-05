# Issue create / edit dialog

**Status:** shipped · **Source:**
[`src/components/issues/issue-dialog.tsx`](../../src/components/issues/issue-dialog.tsx) ·
**Related:** [issue row](../pages/issues.md), [keyboard](keyboard.md)

A single modal handles both creating and editing a task. It is mounted once in `App.tsx` and
opened through `useUI().openIssueDialog()`.

## Opening

| Context | Result |
| --- | --- |
| `C` or `⌘J` | new task, status **todo**, no project |
| Top bar / dashboard / issues header *New issue* | same |
| Per-status `+` on the Issues page | new task with that status |
| Project card *Task* | new task pre-assigned to the project |
| Clicking an issue row | select and preview the issue |
| Double-clicking a triage row | edit that issue |
| Issue actions → *Edit issue* | edit that issue |
| Command palette → issue | edit that issue |

`openIssueDialog({ issueId, status, projectId })` — `issueId` switches to edit mode; the other two
pre-fill a new task.

## Layout

The dialog is a modal (up to 840 px wide and 82% of the viewport height) with two columns, a
pinned footer and independent scrolling on each side. The editor column is wider than the
details column.

| Column | Content |
| --- | --- |
| Editor (start side) | Title, rich-text description, checklist, subtasks, attachments, linked notes and documents, activity |
| Details (end side) | A **Details** header bar, then status and priority side by side, project, due date, repeat, blocked by, a personal time tracker, workspace-specific fields |

Below the `md` breakpoint the columns stack, with the editor first. The action bar stays at
the bottom while either column scrolls.

## Form

| Field | Notes |
| --- | --- |
| Title | required, trimmed; autofocused; submit disabled while empty |
| Description | rich text with headings, lists, quotes and links |
| Status | select; includes the four base statuses and any custom workflow statuses |
| Priority | Urgent, High, Medium, Low, No priority |
| Project | select, or “No project” (personal) |
| Due date | native date input; stored as `YYYY-MM-DD` |
| Repeat | none, daily, weekly or monthly; completing the task creates the next occurrence |
| Blocked by | one open issue; a **Blocked** badge appears on the row while the blocker is open |

Edit mode also shows `KEY · created <date> · updated <time>` under the editor column.

## Extras

Edit mode adds the task's supporting records under the description:

- **Checklist** — add, toggle and remove items; the header shows the completed count.
- **Subtasks** — add a subtask or open an existing one; the header shows the completed count.
- **Attachments** — attach a file, open it, open it with another app, reveal it in its folder
  or remove it.
- **Linked** — notes and documents linked to the task.
- **Activity** — the task's change history in reverse chronological order.

## Time tracking

Editing a personal issue shows a **Time** card in the details column. It has a monospaced
digital clock, a **Start**/**Stop** control and the tracked total for the task. Only one clock
runs at a time — starting a new one stops the current one. Entries are stored on the personal
workspace and also roll up under the project's **Time** tab.

## Saving

- `Create issue` / `Save changes`, or `⌘/Ctrl + Enter` from anywhere in the form.
- New issues receive their key in the reducer: project prefix + sequential counter
  (`WEB-4`, `TASK-16`).
- Changing status to **done** sets `completedAt`; moving out of done clears it. The reducer also
  appends an activity entry for status changes.
- Blocked-by and recurrence changes are saved with the task extras.
- The dialog closes on save; the new/updated task appears immediately.

## Deleting

Edit mode exposes a danger *Delete* action. It asks for confirmation (`window.confirm`) and then
removes the issue; the dialog closes and an activity entry is recorded.

## Behaviour details

- The modal is rendered in a portal with a backdrop; `Esc` and the close button dismiss it.
- Body scrolling is locked while open; the editor and details columns scroll independently.
- The form is keyed by issue id (or `new-<status>-<project>`), so switching issues resets fields.
- No autosave: closing without saving discards changes.

## Known gaps

- Labels cannot be edited here (they are data-only for now).
- A task can record one blocker; multi-blocker editing is not exposed yet.
- `window.confirm` for delete will be replaced by an undo toast.
- No duplicate action and no reminders.
