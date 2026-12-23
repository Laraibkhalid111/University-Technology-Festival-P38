import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { getErrorMessage, getFieldErrors, submitAdvanceClock } from './api.jsx'
import FieldError from './FieldError.jsx'
import { festivalDateTime, showServerFieldErrors } from './validation.js'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

// Advance Clock: moves the stored festival clock to a strictly later Pakistan time.
// The browser checks the order for quick feedback; the server decides.
function AdvanceClockForm({ festival, onAdvanced }) {
  const [formError, setFormError] = useState('')
  const [saved, setSaved] = useState('')
  const schema = z.object({
    clock: festivalDateTime('Festival Clock').refine((value) => value > festival.clock, {
      message: 'Festival Clock must be later than the current festival clock.',
    }),
  })
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { clock: festival.clock },
  })

  useEffect(() => {
    reset({ clock: festival.clock })
  }, [festival.clock, reset])

  async function onSubmit(data) {
    setFormError('')
    setSaved('')
    try {
      const response = await submitAdvanceClock(data)
      onAdvanced(response.data.festival)
      setSaved(response.data.message)
    } catch (error) {
      showServerFieldErrors(getFieldErrors(error), setError, ['clock'])
      setFormError(getErrorMessage(error, 'The festival clock was not changed.'))
    }
  }

  return (
    <section className="card" aria-labelledby="advance-heading">
      <h2 id="advance-heading" className="card__title">Advance Clock</h2>
      <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {formError && <p role="alert" className="banner banner--error">{formError}</p>}
        {saved && <p role="status" className="banner banner--success">{saved}</p>}
        <div className="field">
          <Label htmlFor="advance-clock">Festival Clock</Label>
          <Input id="advance-clock" type="datetime-local" step="60" className="mono"
            aria-invalid={errors.clock ? 'true' : 'false'}
            aria-describedby={['advance-clock-hint', errors.clock && 'advance-clock-error'].filter(Boolean).join(' ')}
            {...register('clock')} />
          <p id="advance-clock-hint" className="field__hint">
            Pakistan time (PKT), to the minute. Choose a later date and time; the clock never moves back.
          </p>
          <FieldError id="advance-clock-error" error={errors.clock} />
        </div>
        <div className="actions">
          <button type="submit" className="button button--primary" disabled={isSubmitting}>Advance Clock</button>
        </div>
      </form>
    </section>
  )
}

export default AdvanceClockForm
