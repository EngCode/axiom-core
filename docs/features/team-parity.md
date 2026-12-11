# Team feature parity

Personal mode ships a set of features that the Team workspace does not yet cover.
This plan lists the gaps, maps each to an Axiom task, and orders them for delivery.
It is the Team-side complement to the [feature gap review](../resources/competitive-feature-gaps.md).

## What Team already has

Team covers accounts, sessions, roles (Admin / Member / Viewer), workspace-scoped
projects, a task board with custom workflow columns, assignees, checklists,
parent/subtask links, comments, attachments, milestones, actor-attributed activity,
shared notes and documents (folders, tags, pins, project/task links, parent pages,
revision checks), a shared calendar, and copy-from-Personal. Both dialogs share the
two-column `TaskEditor`.

## Gaps (Personal-only features to extend)

| # | Feature | Personal source | Team gap | Task |
| --- | --- | --- | --- | --- |
| 1 | Saved views & filters | AXI-293 | Named, reusable task views plus priority/assignee/due-date filters | AXI-307 |
| 2 | Task labels | `Issue.labels` | No labels on Team tasks; teams can't define their own | AXI-308 |
| 3 | Task dependencies | AXI-296 | Same-project blocker links with a Blocked signal. Cross-project planning is tracked in AXI-331. | AXI-309 |
| 4 | Project colour, status, archive | `Project.color/status` | Shared colour and status, persistent order, archive and restore, and admin-only permanent deletion. | AXI-310 |
| 5 | Recurring tasks & reminders | AXI-294 | No recurrence on Team tasks | AXI-311 |
| 6 | Writing templates & internal links | AXI-295 | No note/document templates, `[[Title]]` links or backlinks | AXI-312 |
| 7 | Time tracking | AXI-305 | No per-task/project time entries | AXI-313 |
| 8 | Project cost | AXI-304 | No manual estimated/actual cost on Team projects | AXI-314 |

## Out of scope

- **Library (media)** stays device-local by design — media files and scanner
  preferences are personal, not shared.
- **Appearance / themes / backgrounds** are device-local preferences and already
  apply to both workspaces through the same app shell.

## Recommended order

1. **Saved views & filters** — highest leverage; reuses the existing board/list
   controls and unblocks planning.
2. **Task labels** — small, foundational for views and filters.
3. **Task dependencies** — replace the "blocked" heuristic with a real link.
4. **Project colour, status & archive** — basic project hygiene.
5. **Recurring tasks & reminders** — needs a workspace-wide reminder policy.
6. **Writing templates & internal links** — needs template + backlink decisions.
7. **Time tracking** — needs member attribution and role-gated writes.
8. **Project cost** — needs per-project currency/amount fields.

Each item below the line "task structure" in the [Team pilot](../features/team-pilot.md)
coverage table is a candidate for one of the rows above; the table there still lists
"Saved views and additional filters", "Project ordering, archive and delete", and
"Teams can define their own labels" as the known leftovers.

## Cross-cutting decisions before implementation

- **Saved views (AXI-307) — resolved:** scoped per project, matching Personal
  (`projectId ?? 'workspace'`). Each project keeps its own shared views; the
  workspace Tasks list keeps a separate set. Every member can read and apply them;
  admin and member can create and delete. Filters captured: status, project,
  priority, query, view (list/board/triage) and board sort.
- **Time/cost attribution** — should a member's time and a project's cost carry an
  actor and revision like the rest of Team data.
- **Reminder delivery** — Team reminders need a delivery channel and a policy for
  who receives them, unlike Personal's single-device local reminders.
