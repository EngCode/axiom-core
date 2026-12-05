/**======> Reference By Comment <======
 * ===> 01 - Documents Page
 */

import { useMemo, useState } from 'react'
import { FileText, Files, Pin, Plus, Search } from 'lucide-react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { DocumentEditor } from '@/components/documents/document-editor'
import { DocumentExplorer } from '@/components/documents/document-explorer'
import { StatisticCard } from '@/components/statistic-card'
import { Button, Card, Input, PageHeader } from '@/components/ui'
import { sortNotes } from '@/lib/derive'
import { addDaysISO, formatDate, localISODate } from '@/lib/utils'
import type { DocumentRecord } from '@/lib/types'
import type { DocumentsActions, WritingViewProps } from '@/lib/writing'

//=====> Documents Page <=====//

function recentEdits(label: string, documents: readonly DocumentRecord[]) {
  const days = documents.map(({ updatedAt }) => localISODate(new Date(updatedAt)))
  return { label, points: Array.from({ length: 7 }, (_, index) => {
    const date = addDaysISO(index - 6)
    return { label: formatDate(date), value: days.filter((day) => day === date).length }
  }) }
}

export function DocumentsView({ state, actions, workspaceName, projectId, entryDraft, entryActions }: WritingViewProps<DocumentsActions>) {
  //===> Read Documents & Selection <===//
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [folderId, setFolderId] = useState<string | null>(null)

  const project = state.projects.find((item) => item.id === projectId)
  const sorted = useMemo(() => sortNotes(state.documents), [state.documents])
  const scopedDocuments = projectId ? sorted.filter((document) => document.projectId === projectId) : sorted
  const pinnedDocuments = scopedDocuments.filter(({ pinned }) => pinned)
  const nestedDocuments = scopedDocuments.filter(({ parentId }) => parentId)

  const folderScope = useMemo(() => {
    if (!folderId) return null
    const ids = new Set<string>()
    const visit = (id: string) => {
      if (ids.has(id)) return
      ids.add(id)
      for (const folder of state.folders) {
        if (folder.parentId === id) visit(folder.id)
      }
    }
    visit(folderId)
    return ids
  }, [folderId, state.folders])

  const folderCounts = useMemo(() => {
    const result: Record<string, number> = {}
    for (const document of state.documents) {
      if (document.folderId) {
        result[document.folderId] = (result[document.folderId] ?? 0) + 1
      }
    }
    return result
  }, [state.documents])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return sorted.filter((document) => {
      if (projectId && document.projectId !== projectId) return false
      if (folderScope && !folderScope.has(document.folderId ?? '')) return false
      if (!needle) return true
      return `${document.title} ${document.content}`.toLowerCase().includes(needle)
    })
  }, [folderScope, projectId, query, sorted])

  const requested = searchParams.get('doc')
  const savedDocument = filtered.find((document) => document.id === requested) ?? filtered[0]
  const selected = savedDocument ? { ...savedDocument, ...entryDraft?.(savedDocument.id) } : undefined

  //===> Create & Select <===//
  function selection(id?: string) {
    return { ...(projectId ? { project: projectId } : {}), ...(id ? { doc: id } : {}) }
  }

  async function createDocument(parentId: string | null = null) {
    const parent = parentId ? state.documents.find((document) => document.id === parentId) : null
    const id = await actions?.addDocument({
      title: 'Untitled document',
      projectId: projectId ?? parent?.projectId ?? null,
      folderId: parent?.folderId ?? folderId,
      parentId,
    })
    if (id) {
      setSearchParams(selection(id))
      setQuery('')
    }
  }

  //===> Render Page <===//
  return (
    <div className="material-stack animate-fade-in">
      <PageHeader
        eyebrow={workspaceName ?? 'Personal'}
        title={project ? `${project.name} · Documents` : 'Documents'}
        description="Long-form pages for briefs, specs and decisions. Attach one to a project to keep it with the work."
        actions={actions && (
          <Button variant="primary" onClick={() => createDocument()}>
            <Plus className="size-3.5" />
            New document
          </Button>
        )}
      />
      <section aria-label="Document statistics" className="statistic-grid grid md:grid-cols-3">
        <StatisticCard label="Documents" value={scopedDocuments.length} caption={projectId ? 'In this project' : 'In this workspace'} icon={<FileText className="size-4" />}
          chart={recentEdits('Documents by last edit, last seven days', scopedDocuments)} />
        <StatisticCard label="Pinned" value={pinnedDocuments.length} icon={<Pin className="size-4" />} tone="warning"
          chart={recentEdits('Currently pinned documents by last edit, last seven days', pinnedDocuments)} />
        <StatisticCard label="Nested pages" value={nestedDocuments.length} icon={<Files className="size-4" />} tone="info"
          chart={recentEdits('Current nested pages by last edit, last seven days', nestedDocuments)} />
      </section>
      <div className="material-grid grid lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 start-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search documents…"
              aria-label="Search documents"
              className="h-8 ps-8 text-[12px]"
            />
          </div>
          <DocumentExplorer
            documents={filtered}
            projects={state.projects}
            documentHref={(id) => `${location.pathname}?${new URLSearchParams(selection(id))}`}
            folders={state.folders}
            selectedId={selected?.id ?? null}
            folderId={folderId}
            counts={folderCounts}
            total={state.documents.length}
            query={query}
            onSelectFolder={setFolderId}
            onCreateFolder={actions && ((parentId, name) => actions.addFolder('documents', name, parentId))}
            onRenameFolder={actions && ((folder, name) => actions.updateFolder(folder.id, { name }))}
            onDeleteFolder={actions && ((folder) => actions.deleteFolder(folder.id))}
            onCreateDocument={actions && (() => createDocument())}
          />
        </div>

        {selected ? (
          <DocumentEditor
            key={selected.id}
            document={selected}
            state={state}
            actions={actions}
            projectHref={(id) => `${workspaceName ? '/team' : ''}/projects/${encodeURIComponent(id)}`}
            entryActions={entryActions}
            onDeleted={() => setSearchParams(selection())}
            onSelect={(id) => setSearchParams(selection(id))}
            onCreateChild={() => createDocument(selected.id)}
          />
        ) : (
          <Card className="grid min-h-[560px] place-items-center">
            <div className="px-6 text-center">
              <FileText className="mx-auto size-5 text-fg-subtle" />
              <p className="mt-2 text-[13px] font-medium text-fg">Select a document</p>
              <p className="mt-1 text-[11.5px] text-fg-muted">
                {actions ? 'Or create a new one from the list.' : 'No documents to read in this view.'}
              </p>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
