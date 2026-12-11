/**======> Reference By Comment <======
 * ===> 01 - Document Links
 * ===> 02 - Documentation Reader
 */

import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Markdown } from '@/components/markdown'
import { DOCS, DOC_SECTIONS, getDoc } from '@/lib/docs'

//=====> Document Links <=====//

const repository = 'https://github.com/EngCode/axiom-core/'
const source = `${repository}blob/main/`
const slugs = new Set(DOCS.map(({ slug }) => slug))

function docHref(slug: string, hash = '') {
  return `./?doc=${encodeURIComponent(slug)}${hash}`
}

function publicDocLink(current: string, href: string) {
  if (href.startsWith('#')) return href
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) return null

  const target = new URL(href, `${source}docs/${current}.md`)
  if (!target.href.startsWith(source)) return null

  const docsRoot = new URL('docs/', source).pathname
  if (target.pathname.startsWith(docsRoot) && target.pathname.endsWith('.md')) {
    const path = target.pathname.slice(docsRoot.length, -3)
    try {
      const slug = decodeURIComponent(path)
      if (slugs.has(slug)) return docHref(slug, target.hash)
    } catch {
      return null
    }
  }

  if (target.pathname.endsWith('/')) return target.href.replace('/blob/main/', '/tree/main/')
  return target.href
}

//=====> Documentation Reader <=====//

function Documentation() {
  const requested = new URLSearchParams(window.location.search).get('doc')
  const doc = getDoc(requested)
  const missing = requested !== null && !slugs.has(requested)
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const visible = DOCS.filter(({ title, content }) => `${title} ${content}`.toLowerCase().includes(search))

  useEffect(() => {
    document.title = `${doc.title} · Axiom Core`
    const anchor = window.location.hash.slice(1)
    if (anchor) {
      try {
        document.getElementById(decodeURIComponent(anchor))?.scrollIntoView()
      } catch {
        document.getElementById(anchor)?.scrollIntoView()
      }
    }
  }, [doc.title])

  return (
    <>
      <div className="docs-heading">
        <p className="eyebrow">Axiom Core</p>
        <p className="docs-title">Documentation</p>
      </div>
      <div className="docs-layout">
        <aside className="docs-rail">
          <label htmlFor="docs-search">Search documentation</label>
          <input id="docs-search" type="search" placeholder="Search titles and text" value={query} onChange={(event) => setQuery(event.target.value)} />
          <nav aria-label="Documentation">
            {visible.length === 0 && <p role="status">No matching documents.</p>}
            {DOC_SECTIONS.map((section) => {
              const entries = visible.filter((entry) => entry.section === section)
              if (!entries.length) return null
              return (
                <details key={section} open={Boolean(search) || section === doc.section}>
                  <summary>{section}</summary>
                  <ul>
                    {entries.map(({ slug, title }) => (
                      <li key={slug}>
                        <a href={docHref(slug)} aria-current={slug === doc.slug ? 'page' : undefined}>{title}</a>
                      </li>
                    ))}
                  </ul>
                </details>
              )
            })}
          </nav>
        </aside>

        <article className="doc-article">
          {missing && <p className="doc-notice" role="status">That document could not be found. Showing the documentation overview.</p>}
          <Markdown content={doc.content} docSlug={doc.slug} linkFor={(href) => publicDocLink(doc.slug, href)} />
          <a className="text-link doc-source" href={`${source}docs/${doc.slug}.md`}>View source on GitHub ↗</a>
        </article>
      </div>
    </>
  )
}

createRoot(document.getElementById('docs-root')!).render(<Documentation />)
