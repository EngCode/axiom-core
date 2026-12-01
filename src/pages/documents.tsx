import { DocumentsView } from '@/components/documents/documents-view'
import { useApp } from '@/lib/store'

export default function DocumentsPage() {
  const app = useApp()
  return <DocumentsView state={app.state} actions={app} />
}
