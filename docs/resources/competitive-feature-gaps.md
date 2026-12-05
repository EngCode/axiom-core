# Axiom Core feature gap review

Reviewed December 5, 2026. This comparison covers four workflows that overlap with Axiom Core. It uses the shipped Axiom UI, the current data contracts, and each peer’s official help. The priority judgments are recommendations for Axiom.

## Where Axiom starts

Axiom combines offline Personal projects, tasks, milestones, calendar, notes, nested documents, and a local media library. Personal has a local automation API. Team adds shared records and role-based access. The most relevant gaps concern work that repeats, views people return to, and the relationship between tasks and their supporting documents. [Axiom Core README](../../README.md), [Team pilot](../features/team-pilot.md)

## Comparison

| Peer | Axiom today | Important gap |
| --- | --- | --- |
| Linear | Board and list filters, milestones, target dates, and a blocked-task view | Named, reusable views retain filters and sorting. Explicit dependencies explain what is blocking a task or project. Time-boxed cycles add a Team planning workflow. [Saved views](https://linear.app/docs/custom-views), [Dependencies](https://linear.app/docs/project-dependencies), [Cycles](https://linear.app/docs/use-cycles) |
| Todoist | One due date per task, calendar views, and quick add | Recurrence and reminders let the workspace resurface work on its own. A date and optional time give users more control over when a reminder fires. [Recurring dates](https://www.todoist.com/help/todoist/features/introduction-to-recurring-dates-YUYVJJAV), [Reminders](https://www.todoist.com/help/todoist/features/introduction-to-reminders-9PezfU) |
| Notion | Rich text, folders, nested document pages, and project associations | Reusable templates reduce setup for repeated briefs and reviews. Record-level history lets people recover one page after an edit. [Database templates](https://www.notion.com/help/database-templates), [Page history and restore](https://www.notion.com/help/duplicate-delete-and-restore-content) |
| Obsidian | Local writing, search, folders, and project and task associations | Backlinks surface where a note is referenced. An internal link picker and linked mentions would make related work easier to discover as the workspace grows. [Backlinks](https://obsidian.md/help/plugins/backlinks) |

## Recommended order

1. **Saved issue views.** Start with named Personal views that remember filters, scope, sorting, and list or board mode. Add shareable Team presets once ownership and visibility rules are defined. This builds on controls people already use.
2. **Recurring tasks and local reminders.** Start with date-based recurrence and one optional desktop reminder. Preserve each occurrence’s completion history and define what happens when the app is closed, the computer is asleep, or a task is overdue.
3. **Writing templates and internal links.** Use the planned Notes and Documents redesign to make space for templates and a link picker. Stable note and document IDs can support backlinks across tasks and writing. Add per-page restore as a follow-up once revision storage and retention are defined.
4. **Dependencies and project planning.** Add explicit task blockers first. Project dependencies and Team cycles follow after teams can reliably see what is blocking the current work.

## Scope notes

The blocked-task view already exists and is useful for filtering. A dependency would add a link to the specific blocking item. Workspace backups already support recovery of the database, while per-page history would restore the selected document from its editor. Existing board and list filters can be composed today. Saved views would persist and name those combinations. [Issue filtering source](../../src/components/issues/personal-issues-view.tsx), [Workspace backups](../features/backup.md)
