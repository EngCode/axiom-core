export function projectIssuesPath(id: string, query?: URLSearchParams) {
  const params = new URLSearchParams(query)
  params.delete('project')
  params.set('tab', 'issues')
  return `/projects/${encodeURIComponent(id)}?${params.toString()}`
}
