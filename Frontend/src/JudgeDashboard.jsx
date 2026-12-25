import { api } from './api.jsx'
import { useLoad } from './useLoad.js'
import { usePhaseTwoAction } from './usePhaseTwoAction.js'
import { formatEventTime } from './time.js'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import SessionTime from './SessionTime.jsx'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const load = () => api.get('/judge/competitions')
const criteria = { design: 'Design', execution: 'Execution', impact: 'Impact' }

function EvaluationForm({ event, team, reload }) {
  const action = usePhaseTwoAction()
  const current = team.submissions[0]
  const values = team.draft ?? current?.scores ?? {}
  function save(e) {
    e.preventDefault()
    const draft = e.nativeEvent.submitter?.value === 'draft'
    const scores = Object.fromEntries([...new FormData(e.currentTarget)]
      .filter(([, value]) => value !== '').map(([field, value]) => [field, Number(value)]))
    const path = '/judge/competitions/' + encodeURIComponent(event.code) + '/entries/' + team.entry
    action.run(draft ? 'put' : 'post', path + (draft ? '/draft' : '/evaluations'), scores, reload)
  }
  return <article className="card stack">
    <h3 className="card__title">{team.teamName}</h3>
    <p>{current ? 'Submitted version ' + current.version : 'Not submitted'}{team.draft && ' · Private draft saved'}</p>
    {event.published ? <p>Evaluations are locked after publication.</p> : <form className="form" onSubmit={save}>
      <fieldset className="stack" disabled={action.busy}>
        <legend>Your evaluation</legend>
        {Object.entries(criteria).map(([key, label]) => <div className="field" key={key}>
          <Label htmlFor={team.entry + '-' + key}>{label}</Label>
          <Input type="number" name={key} id={team.entry + '-' + key} min="0" max="100" step="1" defaultValue={values[key]} required />
        </div>)}
        <div className="actions">
          <button className="button button--primary">{current ? 'Submit revision' : 'Submit evaluation'}</button>
          <button className="button button--secondary" formNoValidate value="draft">Save private draft</button>
        </div>
      </fieldset>
    </form>}
    {action.message && <p className="banner banner--error" role="alert">{action.message}</p>}
    {Boolean(team.submissions.length) && <details>
      <summary>Your submitted versions</summary>
      <ul>{team.submissions.map(version => <li key={version.version}>
        Version {version.version} · {formatEventTime(version.minute)} PKT · Design {version.scores.design},
        Execution {version.scores.execution}, Impact {version.scores.impact}
      </li>)}</ul>
    </details>}
  </article>
}

export default function JudgeDashboard() {
  const { data, error, loading, reload } = useLoad(load, 'Could not load assigned competitions.')
  return <section className="stack">
    <PageHeader eyebrow="Judge" title="Assigned Competitions" />
    <LoadState error={error} loading={loading} onRetry={reload} />
    {data?.items.length === 0 && <p className="empty">No assigned competitions.</p>}
    {data?.items.map(event => <section className="section stack" key={event.code}>
      <h2 className="section-title">{event.title}</h2>
      <p><SessionTime allocation={event.allocation} /></p>
      {!event.attendanceFinal && <p>Evaluation opens once attendance is final.</p>}
      {event.attendanceFinal && <p>{event.teams.filter(team => team.submissions.length).length} of {event.teams.length} qualified teams evaluated.</p>}
      {event.teams.map(team => <EvaluationForm key={JSON.stringify([team.entry, team.submissions[0]?.version, team.draft])}
        event={event} team={team} reload={reload} />)}
    </section>)}
  </section>
}
