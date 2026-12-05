# Notes

**Route:** `/notes` · **Deep link:** `/notes?note=<id>` · **New:** `/notes?new=1` ·
**Status:** shipped · **Source:** [`src/pages/notes.tsx`](../../src/pages/notes.tsx)

A two-pane writing surface: a searchable list on the left, a distraction-free editor on the right.
Everything is saved as you type — there is no save button.

![Notes page](../assets/screens/preview-notes.webp)

## List pane

- **Order:** pinned notes first, then by `updatedAt` descending.
- **Search:** matches title, content and tags, case-insensitive; while searching the list is
  filtered live and shows “No notes match that search.” when empty.
- **Item:** pin marker, template marker, title, an 80-character excerpt, up to two tags and a
  relative timestamp.
- **New note:** the `+` button and header action create “Untitled note” and select it. When a note
  is marked as a template, **New from template…** in the header lists them for reuse.

## Editor pane

| Element | Behaviour |
| --- | --- |
| Header status | Note type and relative last-edit time |
| Folder select | moves the note between note folders |
| Project select | assigns the note to a project or leaves it unassigned |
| Linked task | links one task; the task dialog lists the note under its links |
| Insert link… | appends an internal `[[Title]]` link to another note |
| Pin | toggles pinned state (affects list ordering) |
| Template | marks the note as a template, or clears the mark |
| Delete | confirms, deletes, then selects the next note or clears the selection |
| Title | Single-line title in the editor header |
| Tags | chips with a remove button; `+ tag` input accepts `Enter` or `,` |
| Content | Shared rich-text editor with autosave |
| Linked from | notes whose body contains this note's title (three characters or more) |

Tag editing details:

- `Enter` or `,` commits the typed tag (leading `#` stripped, duplicates removed).
- `Backspace` with an empty input removes the last tag.
- The project selector is in the editor header on wide screens.

## Folders

The explorer offers **List** for the nested folder tree and **Grid** for folder tiles. Grid opens
the selected branch and provides a parent control. Both modes show counts and share a saved
preference with Documents on the current device. Selecting a folder includes its descendants.
Use a folder’s action menu to add a subfolder, rename it, or delete it. Deleting a folder moves
its notes and child folders to the parent. The editor header also lets a note move between folders.

## Templates and links

- **Templates** are notes flagged with the page-icon control. **New from template…** copies the
  title, body, project and tags of the chosen template into a new note; the copy is not a template
  itself.
- **Insert link…** appends `[[Other note]]` to the body. Backlinks are matched by title: a note
  shows **Linked from** when another note's body contains its title (at least three characters).
- **Linked task** attaches one task to the note; the task dialog lists the note among its links.

## Creating, selecting and deleting

- New notes are created immediately with an empty body and “Untitled note”.
- Selection is URL-driven (`?note=<id>`) so a note can be linked and reopened.
- `/notes?new=1` creates a note once, then replaces the URL with the new note id. A ref guard
  prevents React Strict Mode from creating two notes.
- Deleting the last note shows the empty editor state with a create action.

## Empty states

- No notes at all: list shows “No notes yet.”, editor shows “Start your first note”.
- No notes for the current search: list message only.

## Data

Notes live in `AppState.notes`; edits go through `updateNote`, which also refreshes `updatedAt`.
The note body uses the shared rich-text editor. A note can be linked to a specific task from the editor header.

## Known gaps

- Internal links are text matches: `[[Title]]` is stored in the body rather than resolved as a
  clickable wiki link.
- No checklists, slash commands, or note ↔ document conversion.
- No export or note history.
- Search is a substring match, not a full-text index.
