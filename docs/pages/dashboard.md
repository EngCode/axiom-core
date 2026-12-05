# Dashboard

The Personal Dashboard brings together the work that needs attention and the work that moved recently.

| Widget | What it shows |
| --- | --- |
| Greeting | Local date, new issue and note actions, and a companion that follows the pointer and responds to a wave |
| Workspace metrics | Open tasks, upcoming due dates, seven-day completions, and active projects, with locally rendered Lottie icons and charts |
| Weekly schedule | Task due dates for the selected week, starting at the first due date or today, whichever comes first. Change weeks with the arrows, or select a marker to open the task. |
| Focus queue | The six highest-priority open tasks, with a quick-add field that sets the due date to today |
| Project progress | Active projects, each in one row with a colored progress bar and percentage |
| Recent notes | A panel with up to four gradient note cards, sorted by pinned status and last edit |
| Activity | Up to six recent issue, note, and project events |
| Recent documents | Up to five documents, sorted by last edit, with direct links to each document |
| Tools | Shortcuts to tools from the workspace catalog |

Focus queue sits beside Tools on wide screens, with Recent notes directly below. Weekly schedule occupies its own full-width row. Activity, Recent documents, and Project progress share the final row and stack in that order on narrow screens.
The widgets stack on narrow screens, and the schedule can scroll horizontally inside its card.
The metric cards use a matching full-width area chart that fades beneath text. The charts use task creation dates, due dates, completion dates, and open counts by project.
Dashboard cards use translucent surfaces, soft shadows, and a subtle inset highlight. A soft light follows a mouse within each card. The light is disabled with reduced motion or forced colors.
The dashboard uses static icons and charts when reduced motion is enabled. The Focus queue
uses the existing urgency ranking based on due date, priority, and in-progress status. Quick
add creates a medium-priority To do task and clears the input. The lower widgets read the
same Personal workspace data as their full screens.

Use the [design system](../resources/DESIGN.md) for panel spacing, interactive states, and
theme tokens. The dashboard page lives in [dashboard.tsx](../../src/pages/dashboard.tsx), with
shared widget parts in [dashboard-widgets.tsx](../../src/components/dashboard/dashboard-widgets.tsx).
