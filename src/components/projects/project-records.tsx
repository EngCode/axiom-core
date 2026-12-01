/**======> Reference By Comment <======
 * ===> 01 - Personal Project Issues & Documents
 */

import { useNavigate } from 'react-router-dom'
import { DocumentList } from '@/components/documents/document-list'
import { IssueList } from '@/components/issues/issue-list'
import { useApp } from '@/lib/store'
import { useUI } from '@/lib/ui'

//=====> Personal Project Issues & Documents <=====//

export function ProjectIssues({ projectId }: { projectId: string }) {
  //===> Read Scoped Issues <===//
  const { state } = useApp()
  const { openIssueDialog } = useUI()
  const issues = state.issues.filter((issue) => issue.projectId === projectId)

  //===> Render Shared Issue List <===//
  return (
    <IssueList
      issues={issues}
      showProject={false}
      onAdd={(status, workflowStatusId) => openIssueDialog({ projectId, status, workflowStatusId })}
      emptyDescription="Add the first issue from the header to start the project."
    />
  )
}
//=====> Documents & Milestones <=====//

export function ProjectDocuments({ projectId }: { projectId: string }) {
  //===> Read Documents <===//
  const { state, addDocument } = useApp()
  const navigate = useNavigate()
  const documents = state.documents.filter((document) => document.projectId === projectId)

  //===> Create In Project <===//
  function createDocument() {
    const id = addDocument({ projectId, title: 'Untitled document' })
    navigate(`/documents?doc=${id}`)
  }

  //===> Render List <===//
  return (
    <DocumentList
      documents={documents}
      onCreate={createDocument}
      showProject={false}
      emptyTitle="No project documents"
      emptyDescription="Add the brief, spec or decision record for this project."
    />
  )
}
