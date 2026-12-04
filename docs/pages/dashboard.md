# Dashboard

The Personal Dashboard brings together the work that needs attention and the work that moved recently.

| Widget | What it shows |
| --- | --- |
| Daily brief | Local date, a greeting, new issue and note actions, and counts for due today and overdue |
| Workspace metrics | Open tasks, due this week, and active projects, with links to the relevant screens |
| Focus queue | The six highest-priority open tasks, with a quick-add field that sets the due date to today |
| Completion trend | Completions for the last seven calendar days, percentage of all tasks done, and current status totals |
| Project progress | Active projects with task counts and progress bars using their project colors |
| Upcoming | Up to four open tasks due in the next seven days, sorted by date. Select a task to open it. |
| Recent notes | Up to three notes, sorted by pinned status and last edit |
| Activity | Up to six recent issue, note, and project events |

The widgets stack on narrow screens and use two columns when there is room. The Focus queue
uses the existing urgency ranking based on due date, priority, and in-progress status. Quick
add creates a medium-priority To do task and clears the input. The lower widgets read the
same Personal workspace data as their full screens.

Use the [design system](../resources/DESIGN.md) for panel spacing, interactive states, and
theme tokens. The dashboard page lives in [dashboard.tsx](../../src/pages/dashboard.tsx), with
shared widget parts in [dashboard-widgets.tsx](../../src/components/dashboard/dashboard-widgets.tsx).
