import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { getErrorMessage, getFieldErrors, submitFestivalSetup } from './api.jsx'
import FieldError from './FieldError.jsx'
import { festivalDate, festivalDateTime, requiredText, showServerFieldErrors } from './validation.js'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const setupSchema = z.object({
  title: requiredText('Festival Title'),
  firstDate: festivalDate('First Date'),
  initialClock: festivalDateTime('Initial Festival Clock'),
})
const FIELDS = ['title', 'firstDate', 'initialClock']

// First-time festival configuration: Festival Title, First Date and Initial Festival Clock.
function FestivalSetupForm({ onSaved, onConflict }) {
  const [formError, setFormError] = useState('')
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(setupSchema),
    defaultValues: { title: '', firstDate: '', initialClock: '' },
  })

  async function onSubmit(data) {
    setFormError('')
    try {
      const response = await submitFestivalSetup(data)
      onSaved(response.data.festival, response.data.message)
    } catch (error) {
      showServerFieldErrors(getFieldErrors(error), setError, FIELDS)
      setFormError(getErrorMessage(error, 'The festival was not saved.'))
      if (error?.response?.status === 409) onConflict()
    }
  }

  const describe = (field, hint) => [hint, errors[field] && `setup-${field}-error`].filter(Boolean).join(' ') || undefined

  return (
    <section className="card card--form" aria-labelledby="setup-heading">
      <h2 id="setup-heading" className="card__title">Configure the festival</h2>
      <p className="field__hint">
        The festival runs for three consecutive days from the First Date. Times are Pakistan time (PKT).
      </p>
      <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {formError && <p role="alert" className="banner banner--error">{formError}</p>}
        <div className="field">
          <Label htmlFor="setup-title">Festival Title</Label>
          <Input id="setup-title" type="text" aria-invalid={errors.title ? 'true' : 'false'}
            aria-describedby={describe('title')} {...register('title')} />
          <FieldError id="setup-title-error" error={errors.title} />
        </div>
        <div className="field">
          <Label htmlFor="setup-firstDate">First Date</Label>
          <Input id="setup-firstDate" type="date" aria-invalid={errors.firstDate ? 'true' : 'false'}
            aria-describedby={describe('firstDate', 'setup-firstDate-hint')} {...register('firstDate')} />
          <p id="setup-firstDate-hint" className="field__hint">Day one of three, in Pakistan.</p>
          <FieldError id="setup-firstDate-error" error={errors.firstDate} />
        </div>
        <div className="field">
          <Label htmlFor="setup-initialClock">Initial Festival Clock</Label>
          <Input id="setup-initialClock" type="datetime-local" step="60"
            aria-invalid={errors.initialClock ? 'true' : 'false'}
            aria-describedby={describe('initialClock', 'setup-initialClock-hint')} {...register('initialClock')} />
          <p id="setup-initialClock-hint" className="field__hint">Pakistan time (PKT), to the minute.</p>
          <FieldError id="setup-initialClock-error" error={errors.initialClock} />
        </div>
        <div className="actions">
          <button type="submit" className="button button--primary" disabled={isSubmitting}>Save</button>
        </div>
      </form>
    </section>
  )
}

export default FestivalSetupForm
