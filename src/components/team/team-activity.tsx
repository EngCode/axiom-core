/**======> Reference By Comment <======
 * ===> 01 - Shared Activity Panel
 */

import { ActivityTimeline } from '@/components/activity/activity-timeline'
import { type Session, type TeamActivity } from '@/lib/team/team-api'

import { useTeamResource } from '@/lib/team/use-team-resource'

//=====> Shared Activity Panel <=====//

export function TeamActivityPanel({ session, workspaceId, kind, id, limit }: {
  session: Session
  workspaceId: string
  kind: 'projects' | 'tasks'
  id: string
  limit?: number
}) {
  const path = `/workspaces/${encodeURIComponent(workspaceId)}/${kind}/${encodeURIComponent(id)}/activity`
  const { data: entries, readError: error } = useTeamResource<TeamActivity[]>(session, path)
  if (error) return <p className="py-2 text-sm text-danger" role="alert">{error}</p>
  if (!entries) return <p className="py-2 text-sm text-fg-muted" role="status">Loading activity…</p>
  return <ActivityTimeline entries={limit === undefined ? entries : entries.slice(0, limit)} showSubject={kind === 'projects'} />
}
