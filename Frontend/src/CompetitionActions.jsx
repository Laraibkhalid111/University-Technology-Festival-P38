import { Fragment, useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from './api.jsx'
import { formatEventTime } from './time.js'
import { useLoad } from './useLoad.js'
import { usePhaseTwoAction } from './usePhaseTwoAction.js'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import { Label } from './AceLabel.jsx'

const criteria = ['Design', 'Execution', 'Impact']

export function OrganizerResults() {
  const { code } = useParams()
  const path = '/organizer/events/' + encodeURIComponent(code) + '/results'
  const load = useCallback(() => api.get(path), [path])
  const { data, loading, error, reload } = useLoad(load, 'Could not load publication status.')
  const action = usePhaseTwoAction()
  return <section className="stack">
    <PageHeader eyebrow="Organizer" title="Result Publication" />
    <LoadState error={error} loading={loading} onRetry={reload} />
    {action.message && <p className="banner banner--error" role="alert">{action.message}</p>}
    {data && <article className="card stack">
      <h2 className="card__title">{data.title}</h2>
      {!data.attendanceFinal && <p>Attendance must be finalized first.</p>}
      <p>{data.completeTeams} of {data.eligibleTeams} qualified teams have all three submitted evaluations.</p>
      {data.currentVersion ? <Link to={'/results/' + code}>View published results</Link> : <div className="actions">
        <button className="button button--primary" disabled={!data.canPublish || action.busy}
          onClick={() => action.run('post', path, {}, reload)}>Publish results</button>
      </div>}
    </article>}
  </section>
}

export function MemberResults() {
  const { id } = useParams()
  const path = '/participant/entries/' + id
  const load = useCallback(() => api.get(path + '/results'), [path])
  const { data, error, loading, reload } = useLoad(load, 'Could not load your results.')
  const action = usePhaseTwoAction()
  function submit(event) {
    event.preventDefault()
    action.run('post', path + '/appeal', Object.fromEntries(new FormData(event.currentTarget)), reload)
  }
  return <section className="stack">
    <PageHeader eyebrow="Participant" title="My Competition Result" />
    <Link to="/participant/entries">Registrations</Link>
    <LoadState error={error} loading={loading} onRetry={reload} />
    {action.message && <p className="banner banner--error" role="alert">{action.message}</p>}
    {data && <article className="card stack">
      <h2 className="card__title">{data.title}</h2>
      {data.eligibility ? <p>{data.eligibility.qualified ? 'Qualified' : data.eligibility.reasons.join(' ')}</p>
        : <p>Qualification is not available for this entry.</p>}
      {data.ranking && <>
        <Link to={'/results/' + data.code}>Publication version {data.ranking.version}</Link>
        <dl className="details">
          <dt>Rank</dt><dd>{data.ranking.rank}</dd><dt>Score</dt><dd>{data.ranking.score}</dd>
          {criteria.map(label => <Fragment key={label}><dt>{label}</dt><dd>{data.ranking.averages[label.toLowerCase()]}</dd></Fragment>)}
        </dl>
      </>}
      {data.deadline != null && <p>Appeals close at {formatEventTime(data.deadline)} PKT.</p>}
      {data.appeal && <section className="stack">
        <h3>Appeal</h3>
        <p>{data.appeal.criterion}: {data.appeal.grounds}</p>
        <p>{data.appeal.ruling ? data.appeal.ruling.decision + ' · ' + data.appeal.ruling.reasons : 'Awaiting review'}</p>
      </section>}
      {data.canAppeal && <form className="form" onSubmit={submit}>
        <div className="field"><Label htmlFor="appeal-criterion">Criterion</Label>
          <select id="appeal-criterion" name="criterion" required defaultValue=""><option value="" disabled>Select a criterion</option>
            {criteria.map(label => <option key={label} value={label.toLowerCase()}>{label}</option>)}
          </select>
        </div>
        <div className="field"><Label htmlFor="appeal-grounds">Written grounds</Label>
          <textarea id="appeal-grounds" name="grounds" required />
        </div>
        <div className="actions"><button className="button button--primary" disabled={action.busy}>Submit appeal</button></div>
      </form>}
    </article>}
  </section>
}
