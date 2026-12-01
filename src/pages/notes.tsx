import { useCallback } from 'react'
import { NotesView } from '@/components/notes/notes-view'
import { useApp } from '@/lib/store'
import type { NotesActions } from '@/lib/writing'

export default function NotesPage() {
  const app = useApp()
  const { addNote, setNoteFolder } = app
  const createNote = useCallback<NotesActions['addNote']>((input, folderId) => {
    const id = addNote(input)
    if (folderId) setNoteFolder(id, folderId)
    return id
  }, [addNote, setNoteFolder])
  return <NotesView state={app.state} actions={{ ...app, addNote: createNote }} />
}
