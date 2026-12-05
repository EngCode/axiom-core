/**======> Reference By Comment <======
 * ===> 01 - Imports & Contract
 * ===> 02 - Document Explorer
 */

//=====> Imports & Contract <=====//

import type { ReactNode } from 'react'
import { FileText, Pin, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button, Card, EmptyState } from '@/components/ui'
import { FolderTree } from '@/components/folder-tree'
import { WritingSearch } from '@/components/writing-search'
import type { DocumentRecord, FolderRecord } from '@/lib/types'
import { cn, formatRelative } from '@/lib/utils'

export function DocumentExplorer({
  documents,
  projects,
  documentHref,
  folders,
  selectedId,
  folderId,
  counts,
  total,
  query,
  onQueryChange,
  onSelectFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onCreateDocument,
}: {
  documents: DocumentRecord[]
  projects: { id: string; name: string }[]
  documentHref: (id: string) => string
  folders: FolderRecord[]
  selectedId: string | null
  folderId: string | null
  counts: Record<string, number>
  total: number
  query: string
  onQueryChange: (value: string) => void
  onSelectFolder: (id: string | null) => void
  onCreateFolder?: (parentId: string | null, name: string) => void | string | Promise<void>
  onRenameFolder?: (folder: FolderRecord, name: string) => void | Promise<void>
  onDeleteFolder?: (folder: FolderRecord) => void | Promise<void>
  onCreateDocument?: () => void
}) {
  const visibleIds = new Set(documents.map((document) => document.id))

  //===> Build Page Tree <===//
  const roots = documents.filter(
    (document) => !document.parentId || !visibleIds.has(document.parentId),
  )
  const childrenByParent = new Map<string, DocumentRecord[]>()
  for (const document of documents) {
    if (!document.parentId || !visibleIds.has(document.parentId)) continue
    childrenByParent.set(document.parentId, [
      ...(childrenByParent.get(document.parentId) ?? []),
      document,
    ])
  }

  function renderPage(document: DocumentRecord, depth: number): ReactNode {
    const children = childrenByParent.get(document.id) ?? []
    const project = projects.find((candidate) => candidate.id === document.projectId)

    return (
      <div key={document.id}>
        <Link
          to={documentHref(document.id)}
          aria-current={selectedId === document.id ? 'page' : undefined}
          className={cn(
            'writing-document-row',
            selectedId === document.id && 'writing-result-selected',
          )}
          style={{ paddingInlineStart: 10 + Math.min(depth, 5) * 10 }}
        >
          <span className="grid size-6 shrink-0 place-items-center rounded-control bg-surface-2 text-fg-subtle">
            <FileText className="size-3.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-[12px] font-medium text-fg">
                {document.title || 'Untitled'}
              </span>
              {document.pinned ? <Pin className="size-3 shrink-0 text-accent" /> : null}
            </span>
            <span className="mt-0.5 block truncate text-[9.5px] text-fg-subtle">
              {project?.name ?? 'Workspace'} · {formatRelative(document.updatedAt)}
            </span>
          </span>
        </Link>
        {children.map((child) => renderPage(child, depth + 1))}
      </div>
    )
  }

  return (
      <Card aria-label="Document explorer" className="writing-rail">
        <FolderTree
          folders={folders}
          kind="documents"
          selectedId={folderId}
          onSelect={onSelectFolder}
          counts={counts}
          total={total}
          onCreate={onCreateFolder}
          onRename={onRenameFolder}
          onDelete={onDeleteFolder}
        />
        <WritingSearch kind="documents" query={query} onQueryChange={onQueryChange} onCreate={onCreateDocument} />
        {documents.length === 0 ? (
          <EmptyState
            icon={<FileText className="size-4" />}
            title={query ? 'No matches' : 'No pages here'}
            description={
              query ? 'Try a different search term.' : onCreateDocument ? 'Create a page or a child page for this folder.' : undefined
            }
            action={onCreateDocument && (
              <Button size="sm" variant="primary" onClick={onCreateDocument}>
                <Plus className="size-3.5" />
                New page
              </Button>
            )}
          />
        ) : (
          <div aria-label="Pages" className="writing-results slim-scroll">
            {roots.map((document) => renderPage(document, 0))}
          </div>
        )}
      </Card>
  )
}
