import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { getErrorMessage, getFieldErrors, submitFestivalUpdate } from './api.jsx'
import FieldError from './FieldError.jsx'
import { formatDay } from './time.js'
import { festivalDate, requiredText, showServerFieldErrors } from './validation.js'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const settingsSchema = z.object({
  title: requiredText('Festival Title'),
  firstDate: festivalDate('First Date'),
})

// Festival Title can always change. First Date can change until the dates are locked by
// the first event publication. The server enforces both rules.
function FestivalSettingsForm({ festival, onSaved }) {
  const [formError, setFormError] = useState('')
  const [saved, setSaved] = useState('')
  const locked = festival.datesLocked
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(settingsSchema),
    defaultValues: { title: festival.title, firstDate: festival.firstDate },
  })

  useEffect(() => {
    reset({ title: festival.title, firstDate: festival.firstDate })
  }, [festival.title, festival.firstDate, reset])

  async function onSubmit(data) {
    setFormError('')
    setSaved('')
    try {
      const response = await submitFestivalUpdate(locked ? { title: data.title } : data)
      onSaved(response.data.festival)
      setSaved(response.data.message)
    } catch (error) {
      showServerFieldErrors(getFieldErrors(error), setError, ['title', 'firstDate'])
      setFormError(getErrorMessage(error, 'The festival was not saved.'))
    }
  }

  return (
    <section className="card" aria-labelledby="settings-heading">
      <h2 id="settings-heading" className="card__title">Festival</h2>
      <dl className="details">
        <dt>Profile ID</dt><dd className="mono">{festival.profileId}</dd>
        <dt>Festival dates</dt>
        <dd>
          <ol className="day-list">
            {festival.days.map((day) => <li key={day}><time dateTime={day}>{formatDay(day)}</time></li>)}
          </ol>
        </dd>
        <dt>Date lock</dt>
        <dd>
          {locked
            ? <><span className="badge badge--closed">Locked</span> Locked by the first publication. Only the Festival Title can change.</>
            : <><span className="badge badge--open">Unlocked</span> The first event publication will lock the dates permanently.</>}
        </dd>
      </dl>
      <form className="form section--tight" onSubmit={handleSubmit(onSubmit)} noValidate>
        {formError && <p role="alert" className="banner banner--error">{formError}</p>}
        {saved && <p role="status" className="banner banner--success">{saved}</p>}
        <div className="field">
          <Label htmlFor="settings-title">Festival Title</Label>
          <Input id="settings-title" type="text" aria-invalid={errors.title ? 'true' : 'false'}
            aria-describedby={errors.title ? 'settings-title-error' : undefined} {...register('title')} />
          <FieldError id="settings-title-error" error={errors.title} />
        </div>
        <div className="field">
          <Label htmlFor="settings-firstDate">First Date</Label>
          <Input id="settings-firstDate" type="date" readOnly={locked}
            aria-invalid={errors.firstDate ? 'true' : 'false'}
            aria-describedby={['settings-firstDate-hint', errors.firstDate && 'settings-firstDate-error'].filter(Boolean).join(' ')}
            {...register('firstDate')} />
          <p id="settings-firstDate-hint" className="field__hint">
            {locked ? 'The festival dates are locked and cannot change.' : 'The festival runs for three consecutive days from this date.'}
          </p>
          <FieldError id="settings-firstDate-error" error={errors.firstDate} />
        </div>
        <div className="actions">
          <button type="submit" className="button button--primary" disabled={isSubmitting}>Save</button>
        </div>
      </form>
    </section>
  )
}

export default FestivalSettingsForm
