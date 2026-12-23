import { useCallback } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from './api.jsx'
import { formatEventTime } from './time.js'
import { useLoad } from './useLoad.js'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import { Label } from './AceLabel.jsx'

const load = () => api.get('/results')

export function Ranking({ rows }) {
  return <div className="table-wrap">
    <table className="table">
      <thead><tr><th scope="col">Rank</th><th scope="col">Team</th><th scope="col">Score</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.rank}><td>{row.rank}</td><td>{row.teamName}</td><td>{row.score}</td></tr>)}</tbody>
    </table>
  </div>
}

export function ResultsIndex() {
  const { data, loading, error, reload } = useLoad(load, 'Could not load competition results.')
  return <section className="stack">
    <PageHeader title="Competition Results" />
    <LoadState loading={loading} error={error} onRetry={reload} />
    {data?.items.length === 0 && <p>No results have been published yet.</p>}
    {data?.items.map(item => <article className="card" key={item.code}>
      <Link to={'/results/' + item.code}>{item.title}</Link>
    </article>)}
  </section>
}

export default function Results() {
  const { code } = useParams()
  const [params, setParams] = useSearchParams()
  const version = params.get('version')
  const loadResult = useCallback(() => api.get('/results/' + encodeURIComponent(code), { params: { version } }), [code, version])
  const { data, loading, error, reload } = useLoad(loadResult, 'Could not load this ranking.')
  return <section className="stack">
    <PageHeader title={data?.title ?? 'Competition Results'} />
    <Link to="/results">All competition results</Link>
    <LoadState loading={loading} error={error} onRetry={reload} />
    {data && <article className="card stack">
      <div className="field"><Label htmlFor="publication-version">Publication version</Label>
        <select id="publication-version" value={data.version} onChange={e => setParams({ version: e.target.value })}>
          {data.versions.map(item => <option value={item.version} key={item.version}>Version {item.version}</option>)}
        </select>
      </div>
      <p>Published {formatEventTime(data.minute)} PKT</p>
      <Ranking rows={data.rows} />
    </article>}
  </section>
}
