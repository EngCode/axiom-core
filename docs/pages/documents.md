# Documents

**Route:** `/documents` · **Status:** shipped ·
**Source:** [`src/pages/documents.tsx`](../../src/pages/documents.tsx) ·
**Explorer:** [`document-explorer.tsx`](../../src/components/documents/document-explorer.tsx)

![Documents page](../assets/screens/preview-documents.webp)

Documents are the long-form counterpart to Notes: briefs, specs and decision records that can live
inside a project.

## Editor

| Control | Behaviour |
| --- | --- |
| Title | inline, autosaves through `updateDocument` |
| Project | Assigns the document to an optional project |
| Task | Links the document to an optional task |
| Folder | Moves the document between document folders |
| Parent page | Nests the document under another page or keeps it top-level |
| Write / Preview | shared rich-text editor or rendered preview |
| Pin | keeps the document at the top of lists |
| Delete | confirmed; removes the document |
| Search | filters title and content |
| `?doc=<id>` | deep link to a document |

The explorer has **List** and **Grid** folder modes. List shows the nested tree. Grid shows the
current folder’s children and a parent control. The mode is remembered on the current device and
shared with Notes. Search filters the page list within the selected branch. Folder actions are
available only in workspaces where you have permission to write.

The statistics row counts the current set of documents, pinned documents, and nested pages.

## Project documents

- A document carries `projectId`; the project Documents tab filters by it.
- Creating from the project assigns the project and opens the editor.
- The same editor is used everywhere; there is no second document component.
- Documents are not notes: they have their own model and are not mixed into the Notes list.

## Storage

Documents live in `AppState.documents` and persist as JSON in the SQLite `meta` table under
`documents`. The snapshot writer remains the only writer.

## Known gaps

- No backlinks or table of contents yet.
- Rich preview resolves relative links against the bundled docs, not the document graph.
- No export to PDF/Markdown.
- No collaborative history or versions.
