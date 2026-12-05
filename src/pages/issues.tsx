/**======> Reference By Comment <======
 * ===> 01 - Workspace Issues Route
 */

import { Navigate, useSearchParams } from 'react-router-dom'
import { PersonalIssuesView } from '@/components/issues/personal-issues-view'
import { PageHeader } from '@/components/ui'
import { getStats } from '@/lib/derive'
import { projectIssuesPath } from '@/lib/personal/issues-route'
import { useApp } from '@/lib/store'

//=====> Workspace Issues Route <=====//

export default function IssuesPage() {
  const { state } = useApp()
  const [params] = useSearchParams()
  const projectId = params.get('project')

  if (projectId && projectId !== 'all') return <Navigate to={projectIssuesPath(projectId, params)} replace />

  const stats = getStats(state.issues)
  return (
    <div className="material-stack animate-fade-in">
      <PageHeader eyebrow="Workspace" title="Issues"
        description={`${stats.total} tasks · ${stats.open} open`} />
      <PersonalIssuesView />
    </div>
  )
}
