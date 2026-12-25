import { Fragment, useCallback, useState } from 'react'
import { api, getErrorMessage } from './api.jsx'
import { formatFee } from './format.js'
import { formatEventTime } from './time.js'
import { StatementDetails } from './Statement.jsx'
import { useLoad } from './useLoad.js'
import { usePhaseTwoAction } from './usePhaseTwoAction.js'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const loadPending = () => api.get('/admin/payments')
const fields = event => Object.fromEntries(new FormData(event.currentTarget))
const baseButton = 'button button--secondary'

export default function FinanceAdmin() {
  const pending = useLoad(loadPending, 'Could not load pending payments.')
  const [filters, setFilters] = useState({})
  const loadReport = useCallback(() => api.get('/admin/financial-report', { params: filters }), [filters])
  const report = useLoad(loadReport, 'Could not load the financial report.')
  const [auditFilters, setAuditFilters] = useState({})
  const loadAudit = useCallback(() => api.get('/admin/audit', { params: auditFilters }), [auditFilters])
  const audit = useLoad(loadAudit, 'Could not load audit history.')
  const [statement, setStatement] = useState(null)
  const [lookup, setLookup] = useState(null)
  const [lookupError, setLookupError] = useState('')
  const [notice, setNotice] = useState('')
  const action = usePhaseTwoAction()
  async function search(params) {
    setLookup(params)
    setLookupError('')
    try {
      setStatement((await api.get('/admin/financial-history', { params })).data)
    } catch (error) {
      setStatement(null)
      setLookupError(getErrorMessage(error))
    }
  }
  function refreshed(updated) {
    setStatement(updated)
    pending.reload()
    audit.reload()
    report.reload()
  }
  function decision(event, id) {
    event.preventDefault()
    const { reason } = fields(event)
    const decision = event.nativeEvent.submitter?.value ?? 'verify'
    action.run('put', '/admin/payments/' + id + '/decision', { decision, reason }, refreshed)
  }
  function refund(event) {
    event.preventDefault()
    action.run('post', '/admin/entries/' + statement.entryId + '/refunds', { amount: Number(fields(event).amount) }, refreshed)
  }
  function cancel(event) {
    event.preventDefault()
    const code = fields(event).code
    action.run('post', '/admin/events/' + encodeURIComponent(code) + '/cancel', {}, result => {
      setNotice(result.code + ' was canceled.')
      pending.reload()
      report.reload()
      audit.reload()
      if (lookup) search(lookup)
    })
  }
  return <section className="stack">
    <PageHeader eyebrow="Administrator" title="Finance and Cancellation" />
    {action.message && <p className="banner banner--error" role="alert">{action.message}</p>}
    {notice && <p role="status">{notice}</p>}
    <section className="card stack">
      <h2 className="card__title">Pending payments</h2>
      <LoadState loading={pending.loading} error={pending.error} onRetry={pending.reload} />
      {pending.data?.items.length === 0 && <p className="empty">No pending payments.</p>}
      {pending.data?.items.map(item => <form className="form stack" key={item._id} onSubmit={event => decision(event, item._id)}>
        <p>{item.reference} · {formatFee(item.amount)} · Entry <code>{item.entry}</code></p>
        <div className="field"><Label htmlFor={'reject-' + item._id}>Rejection reason</Label>
          <Input id={'reject-' + item._id} name="reason" /></div>
        <div className="actions">
          <button className={baseButton} value="verify" disabled={action.busy}>Verify</button>
          <button className={baseButton} value="reject" disabled={action.busy}>Reject</button>
        </div>
      </form>)}
    </section>
    <section className="card stack">
      <h2 className="card__title">Financial history</h2>
      <form className="toolbar" onSubmit={event => { event.preventDefault(); const form = fields(event); search({ [form.mode]: form.value }) }}>
        <div className="field"><Label htmlFor="lookup-method">Search by</Label>
          <select id="lookup-method" name="mode"><option value="entry">Entry ID</option><option value="reference">Payment reference</option></select></div>
        <div className="field"><Label htmlFor="lookup-value">Entry ID or payment reference</Label>
          <Input id="lookup-value" name="value" required /></div>
        <button className={baseButton}>Find statement</button>
      </form>
      {lookupError && <p className="banner banner--error" role="alert">{lookupError}</p>}
      {statement && <StatementDetails data={statement} />}
      {statement?.refundDue > 0 && <form className="form" onSubmit={refund}>
        <div className="field"><Label htmlFor="installment-amount">Refund installment amount</Label>
          <Input type="number" min="1" step="1" id="installment-amount" name="amount" required /></div>
        <div className="actions"><button className={baseButton} disabled={action.busy}>Record refund</button></div>
      </form>}
    </section>
    <section className="card stack">
      <h2 className="card__title">Financial report</h2>
      <form className="toolbar" onSubmit={event => { event.preventDefault(); setFilters(fields(event)) }}>
        <div className="field"><Label htmlFor="report-organizer">Organizer</Label>
          <select id="report-organizer" name="organizer"><option value="">All organizers</option>
            {report.data?.organizers.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select></div>
        <div className="field"><Label htmlFor="report-event">Event</Label>
          <select id="report-event" name="event"><option value="">All events</option>
            {report.data?.events.map(e => <option key={e.code} value={e.code}>{e.code} · {e.title}</option>)}
          </select></div>
        <button className={baseButton}>Filter report</button>
      </form>
      <LoadState loading={report.loading} error={report.error} onRetry={report.reload} />
      {report.data && <dl className="details">
        {Object.entries(report.data.counts).map(([status, count]) => <Fragment key={status}><dt>{status} entries</dt><dd>{count}</dd></Fragment>)}
        <dt>Verified receipts</dt><dd>{formatFee(report.data.verifiedReceipts)}</dd>
        <dt>Refunds paid</dt><dd>{formatFee(report.data.refundsPaid)}</dd>
        <dt>Refunds outstanding</dt><dd>{formatFee(report.data.refundsOutstanding)}</dd>
        <dt>Net cash retained</dt><dd>{formatFee(report.data.netCashRetained)}</dd>
      </dl>}
    </section>
    <form className="card form stack" onSubmit={cancel}>
      <h2 className="card__title">Cancel a published event</h2>
      <p>Cancellation is permanent. It is only available before attendance opens.</p>
      <div className="field"><Label htmlFor="cancel-code">Event to cancel</Label>
        <select name="code" id="cancel-code" required defaultValue=""><option value="" disabled>Select event</option>
          {report.data?.events.filter(event => event.canCancel).map(e => <option key={e.code} value={e.code}>{e.code} · {e.title}</option>)}
        </select></div>
      <div className="actions"><button className={baseButton} disabled={action.busy}>Cancel event</button></div>
    </form>
    <section className="card stack">
      <h2 className="card__title">Audit history</h2>
      <form className="toolbar" onSubmit={event => { event.preventDefault(); setAuditFilters(fields(event)) }}>
        <div className="field"><Label htmlFor="audit-event">Audit event code</Label><Input name="event" id="audit-event" /></div>
        <div className="field"><Label htmlFor="audit-action">Audit action</Label><Input name="action" id="audit-action" /></div>
        <button className={baseButton}>Filter audit</button>
      </form>
      <LoadState loading={audit.loading} error={audit.error} onRetry={audit.reload} />
      {audit.data?.items.map(row => <details key={row._id}>
        <summary>{row.code} · {row.action} · {row.actorName} · {formatEventTime(row.minute)} PKT</summary>
        <p>Before</p><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{JSON.stringify(row.before, null, 2)}</pre>
        <p>After</p><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{JSON.stringify(row.after, null, 2)}</pre>
      </details>)}
    </section>
  </section>
}
