/**======> Reference By Comment <======
 * ===> 01 - Shared Writing, Files and Comments
 */

import { useState } from 'react'
import { Download, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Input } from '@/components/ui'
import { downloadTeamFile, errorText, type Session, type TeamTaskDetails } from '@/lib/team/team-api'
import { useTeamResource } from '@/lib/team/use-team-resource'

//=====> Shared Writing, Files and Comments <=====//

const MAX_FILE_SIZE = 8 * 1024 * 1024

function fileData(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read this file'))
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1])
    reader.readAsDataURL(file)
  })
}

export function TeamTaskDetailsPanel({ session, workspaceId, taskId, canWrite, onNavigate }: {
  session: Session
  workspaceId: string
  taskId: string
  canWrite: boolean
  onNavigate: () => void
}) {
  const path = `/workspaces/${encodeURIComponent(workspaceId)}/tasks/${encodeURIComponent(taskId)}`
  const details = useTeamResource<TeamTaskDetails>(session, path + '/details')
  const [comment, setComment] = useState('')
  const [fileError, setFileError] = useState('')
  const [encoding, setEncoding] = useState(false)
  const busy = encoding || details.pending

  async function attach(file?: File) {
    if (!file) return
    setFileError('')
    if (!file.size || file.size > MAX_FILE_SIZE) {
      setFileError('Choose a nonempty file of up to 8 MiB.')
      return
    }
    setEncoding(true)
    try {
      const data = await fileData(file)
      await details.write('POST', path + '/attachments', { name: file.name, data })
    } catch (error) {
      setFileError(errorText(error))
    } finally {
      setEncoding(false)
    }
  }

  if (details.readError) return <p role="alert" className="text-sm text-danger">{details.readError}</p>
  if (!details.data) return <p role="status" className="text-xs text-fg-muted">Loading shared task details…</p>
  const { links, comments, attachments } = details.data

  return (
    <div className="space-y-3 border-t border-line pt-3">
      {links.length > 0 && <section className="space-y-1">
        <h3 className="text-xs font-medium">Linked notes and documents</h3>
        {links.map(({ id, kind, title }) => (
          <Link key={id} className="block text-xs text-accent hover:underline" onClick={onNavigate}
            to={`/team/${kind}?${kind === 'notes' ? 'note' : 'doc'}=${encodeURIComponent(id)}`}>{title}</Link>
        ))}
      </section>}
      <section className="space-y-1.5">
        <h3 className="text-xs font-medium">Attachments</h3>
        {attachments.map((file) => {
          const endpoint = path + '/attachments/' + encodeURIComponent(file.id)
          return (
            <div key={file.id} className="flex items-center gap-2">
              <Button size="sm" variant="ghost" className="min-w-0" onClick={async () => {
                setFileError('')
                try { await downloadTeamFile(session, endpoint, file.name) }
                catch (error) { setFileError(errorText(error)) }
              }}>
                <Download className="size-3.5 shrink-0" />
                <span className="truncate">{file.name}</span>
              </Button>
              {canWrite && <Button size="sm" variant="ghost" aria-label={`Remove ${file.name}`} disabled={busy} onClick={() => {
                if (window.confirm(`Remove “${file.name}” from this task?`)) void details.write('DELETE', endpoint)
              }}><Trash2 className="size-3.5" /></Button>}
            </div>
          )
        })}
        {!attachments.length && <p className="text-xs text-fg-muted">No attachments.</p>}
        {canWrite && <Input type="file" aria-label="Attach a file" disabled={busy} onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          void attach(file)
        }} />}
      </section>
      <section className="space-y-2">
        <h3 className="text-xs font-medium">Comments</h3>
        {canWrite && <>
          <textarea aria-label="New comment" className="w-full rounded-control border border-line bg-surface-2 p-2 text-xs"
            value={comment} onChange={(event) => setComment(event.target.value)} maxLength={4000} />
          <Button size="sm" variant="secondary" disabled={busy || !comment.trim()} onClick={async () => {
            if (await details.write('POST', path + '/comments', { text: comment })) setComment('')
          }}>Post comment</Button>
        </>}
        {!comments.length && <p className="text-xs text-fg-muted">No comments yet.</p>}
        {comments.map(({ id, author, at, body }) => (
          <div key={id} className="rounded-control border border-line px-2.5 py-2 text-xs">
            <p className="text-fg-subtle">{author} · <time dateTime={at}>{new Date(at).toLocaleString()}</time></p>
            <p className="mt-1 whitespace-pre-wrap break-words">{body}</p>
          </div>
        ))}
      </section>
      {(fileError || details.writeError) && <p role="alert" className="text-xs text-danger">{fileError || details.writeError}</p>}
    </div>
  )
}
