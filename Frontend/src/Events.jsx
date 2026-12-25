import { useEffect, useId, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { IconArrowLeft, IconArrowRight, IconFilterOff, IconSearchOff } from '@tabler/icons-react'
import { getErrorMessage, getEvents } from './api.jsx'
import EmptyState from './EmptyState.jsx'
import EventCard, { EventCardSkeletons } from './EventCard.jsx'
import { HoverEffect } from './HoverEffect.jsx'
import PageHeader from './PageHeader.jsx'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const FORMATS = ['Workshop', 'Competition']
const STATES = ['Open', 'Closed', 'Upcoming', 'Canceled']
const SORTS = [
  ['', 'Default order'],
  ['fee-asc', 'Fee: lowest first'],
  ['fee-desc', 'Fee: highest first'],
  ['closing-asc', 'Closing: earliest first'],
  ['closing-desc', 'Closing: latest first'],
]
const FILTER_KEYS = ['q', 'format', 'state', 'sort']
const SEARCH_DELAY = 300

// Reads the catalog options from the address, so refresh and shared links keep them.
function readOptions(params) {
  const page = Number(params.get('page'))
  return {
    q: params.get('q') ?? '',
    format: FORMATS.includes(params.get('format')) ? params.get('format') : '',
    state: STATES.includes(params.get('state')) ? params.get('state') : '',
    sort: SORTS.some(([value]) => value && value === params.get('sort')) ? params.get('sort') : '',
    page: Number.isInteger(page) && page > 1 ? page : 1,
  }
}

// Events: published events with title search, Format and State filters, sorting, a
// result count, six results per page and Clear Filters. The server does all filtering,
// ordering and counting.
function Events() {
  const [params, setParams] = useSearchParams()
  const options = readOptions(params)
  const { q, format, state, sort, page } = options
  const [search, setSearch] = useState(q)
  const [result, setResult] = useState({ data: null, error: '', loading: true })
  const [attempt, setAttempt] = useState(0)
  const ids = useId()
  // The latest address and the pending search timer, read by delayed updates.
  const latest = useRef(params)
  latest.current = params
  const searchTimer = useRef(null)

  // Any change to a filter or sort returns to page one. Changes always apply to the
  // latest address, and a filter change also applies search text still being typed.
  function update(changes) {
    const all = { ...changes }
    if (!('q' in all) && !('page' in all) && search !== q) all.q = search
    const onlySearch = Object.keys(all).length === 1 && 'q' in all
    clearTimeout(searchTimer.current)
    const next = new URLSearchParams(latest.current)
    for (const [key, value] of Object.entries(all)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    if (!('page' in all)) next.delete('page')
    latest.current = next
    setParams(next, { replace: onlySearch })
  }

  // Keep the box in step when the address changes (Back, Clear Filters).
  useEffect(() => {
    setSearch(q)
  }, [q])

  // Search as the visitor types, after a short pause.
  useEffect(() => {
    if (search === q) return undefined
    searchTimer.current = setTimeout(() => update({ q: search }), SEARCH_DELAY)
    return () => clearTimeout(searchTimer.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  useEffect(() => {
    const controller = new AbortController()
    setResult((current) => ({ ...current, error: '', loading: true }))
    getEvents({ q, format, state, sort, page }, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return
        setResult({ data: response.data, error: '', loading: false })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setResult({ data: null, error: getErrorMessage(error, 'Could not load events.'), loading: false })
      })
    return () => controller.abort()
  }, [q, format, state, sort, page, attempt])

  const { data, error, loading } = result
  const filtered = FILTER_KEYS.some((key) => params.get(key))
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
  // The page the cards on screen belong to. The address changes first, so until the
  // requested page arrives the number stays with the cards that are still shown.
  const shownPage = data ? Math.min(data.page, pages) : 1

  function clearFilters() {
    clearTimeout(searchTimer.current)
    latest.current = new URLSearchParams()
    setSearch('')
    setParams(new URLSearchParams())
  }

  function goTo(nextPage) {
    update({ page: nextPage > 1 ? String(nextPage) : '' })
    document.getElementById('results-heading')?.focus()
  }

  return (
    <section aria-labelledby="page-heading">
      <PageHeader eyebrow="Discover" title="Events" lead="Published workshops and competitions. Search by title, filter by format and registration state, or sort by fee and closing time." />

      <form className="card filters" role="search" aria-label="Filter events" onSubmit={(event) => {
        event.preventDefault()
        if (search !== q) update({ q: search })
      }}>
        <div className="field field--search">
          <Label htmlFor={`${ids}-q`}>Search</Label>
          <Input id={`${ids}-q`} type="search" value={search} placeholder="Event title" autoComplete="off"
            onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="field">
          <Label htmlFor={`${ids}-format`}>Format</Label>
          <select id={`${ids}-format`} value={format} onChange={(event) => update({ format: event.target.value })}>
            <option value="">All formats</option>
            {FORMATS.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div className="field">
          <Label htmlFor={`${ids}-state`}>State</Label>
          <select id={`${ids}-state`} value={state} onChange={(event) => update({ state: event.target.value })}>
            <option value="">All states</option>
            {STATES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div className="field">
          <Label htmlFor={`${ids}-sort`}>Sort</Label>
          <select id={`${ids}-sort`} value={sort} onChange={(event) => update({ sort: event.target.value })}>
            {SORTS.map(([value, label]) => <option key={value || 'default'} value={value}>{label}</option>)}
          </select>
        </div>
        <button type="button" className="button button--secondary" onClick={clearFilters} disabled={!filtered && page === 1 && !search}>
          <IconFilterOff size={18} stroke={1.75} aria-hidden="true" />Clear Filters
        </button>
      </form>

      <div className="result-bar">
        <h2 id="results-heading" className="visually-hidden" tabIndex={-1}>Results</h2>
        <p className="result-count" aria-live="polite" aria-atomic="true">
          {data ? (
            <><strong>{data.total}</strong>{data.total === 1 ? 'matching event' : 'matching events'}</>
          ) : (loading ? 'Loading events…' : '')}
        </p>
        {data && data.total > 0 && <p className="result-count">Page {shownPage} of {pages}</p>}
      </div>

      {error && (
        <div role="alert" className="banner banner--error">
          <p>{error}</p>
          <button type="button" className="button button--secondary" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
        </div>
      )}

      {!data && loading && <EventCardSkeletons />}

      {data && data.total === 0 && (
        <EmptyState
          title="No events match" icon={IconSearchOff}
          action={filtered ? <button type="button" className="button button--primary" onClick={clearFilters}>Clear Filters</button> : null}
        >
          {filtered ? 'Try a different title, format or state, or clear the filters to see every published event.' : 'No events have been published yet.'}
        </EmptyState>
      )}

      {data && data.total > 0 && data.items.length === 0 && (
        <EmptyState title="This page is empty" action={<button type="button" className="button button--primary" onClick={() => goTo(1)}>Go to page 1</button>}>
          There are {data.total} matching events on {pages} {pages === 1 ? 'page' : 'pages'}.
        </EmptyState>
      )}

      {data && data.items.length > 0 && (
        <HoverEffect className="event-grid" aria-busy={loading ? 'true' : 'false'} style={{ opacity: loading ? 0.6 : 1 }}
          items={data.items} getKey={(event) => event.code} renderItem={(event) => <EventCard event={event} />} />
      )}

      {data && pages > 1 && (
        <nav className="pagination" aria-label="Pages">
          <button type="button" className="button button--secondary" onClick={() => goTo(shownPage - 1)} disabled={shownPage <= 1 || loading}>
            <IconArrowLeft size={18} stroke={1.75} aria-hidden="true" />Previous
          </button>
          <p className="pagination__status">{shownPage} / {pages}</p>
          <button type="button" className="button button--secondary" onClick={() => goTo(shownPage + 1)} disabled={shownPage >= pages || loading}>
            Next<IconArrowRight size={18} stroke={1.75} aria-hidden="true" />
          </button>
        </nav>
      )}
    </section>
  )
}

export default Events
