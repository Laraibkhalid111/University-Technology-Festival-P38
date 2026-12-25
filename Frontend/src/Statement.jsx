import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from './api.jsx'
import { formatFee } from './format.js'
import { formatEventTime } from './time.js'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import { useLoad } from './useLoad.js'
import { usePhaseTwoAction } from './usePhaseTwoAction.js'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

export function StatementDetails({ data }) {
  const invoice = data.invoice
  return <article className="card stack">
    <h2 className="card__title">{data.title} · {data.status}</h2>
    <p>Entry <code>{data.entryId}</code></p>
    {data.cancellation && <p>Event canceled at {formatEventTime(data.cancellation.minute)} PKT.</p>}
    {data.eligibility && <section>
      <h3>{data.eligibility.qualified ? 'Qualified' : 'Not qualified'}</h3>
      {data.eligibility.reasons.map(reason => <p key={reason}>{reason}</p>)}
    </section>}
    {invoice ? <dl className="details">
      <dt>Original fee</dt><dd>{formatFee(invoice.originalFee)}</dd>
      <dt>Discount</dt><dd>{invoice.discountPercent}%</dd>
      <dt>Charge</dt><dd>{formatFee(invoice.charge)}</dd>
      <dt>Verified amount</dt><dd>{formatFee(data.verifiedAmount)}</dd>
      <dt>Outstanding balance</dt><dd>{formatFee(data.balance)}{data.balanceVoided && ' (voided)'}</dd>
      <dt>Refund entitlement</dt><dd>{formatFee(data.refundEntitlement)}</dd>
      <dt>Refunds paid</dt><dd>{formatFee(data.refundsPaid)}</dd>
      <dt>Refund still due</dt><dd>{formatFee(data.refundDue)}</dd>
    </dl> : <p>No invoice is available for this entry.</p>}
    <h3>Payments</h3>
    {!data.payments.length && <p>No submissions.</p>}
    {data.payments.map(payment => <p key={payment._id}>
      {payment.reference} · {formatFee(payment.amount)} · {payment.status}
      {payment.reason && ' · ' + payment.reason}
      {payment.decidedMinute != null && ' · ' + formatEventTime(payment.decidedMinute) + ' PKT'}
    </p>)}
    <h3>Refund installments</h3>
    {!data.installments.length && <p>No installments.</p>}
    {data.installments.map(refund => <p key={refund._id}>
      {formatFee(refund.amount)} · {formatEventTime(refund.minute)} PKT · <code>{refund._id}</code>
    </p>)}
  </article>
}

export default function Statement() {
  const { id } = useParams()
  const path = '/participant/entries/' + encodeURIComponent(id)
  const load = useCallback(() => api.get(path + '/statement'), [path])
  const { data, loading, error, reload, setData } = useLoad(load, 'Could not load the statement.')
  const action = usePhaseTwoAction()
  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const reference = new FormData(form).get('reference')
    await action.run('post', path + '/payments', { reference, amount: data.balance }, updated => {
      setData(updated)
      form.reset()
    })
  }
  return <section className="stack">
    <PageHeader eyebrow="Participant" title="Financial Statement" />
    <div className="actions"><Link className="button button--secondary" to="/participant/entries">Registrations</Link></div>
    <LoadState loading={loading} error={error} onRetry={reload} />
    {action.message && <p className="banner banner--error" role="alert">{action.message}</p>}
    {data && <StatementDetails data={data} />}
    {data?.canPay && <form className="card form stack" onSubmit={submit}>
      <h2 className="card__title">Simulated payment</h2>
      <p>Submit the full balance of {formatFee(data.balance)}. No real payment is taken.</p>
      <div className="field"><Label htmlFor="payment-reference">Payment reference</Label>
        <Input id="payment-reference" name="reference" required /></div>
      <div className="actions"><button className="button button--primary" disabled={action.busy}>Submit payment</button></div>
    </form>}
  </section>
}
