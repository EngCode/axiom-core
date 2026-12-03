/**======> Reference By Comment <======
 * ===> 01 - Personal Project Documents
 */

import { useNavigate } from 'react-router-dom'
import { DocumentList } from '@/components/documents/document-list'
import { useApp } from '@/lib/store'

//=====> Personal Project Documents <=====//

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
