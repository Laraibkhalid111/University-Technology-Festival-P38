import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { getErrorMessage, getFieldErrors } from './api.jsx'
import FieldError from './FieldError.jsx'
import { choice, festivalDateTime, requiredText, showServerFieldErrors, wholeNumber } from './validation.js'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const FORMATS = ['Workshop', 'Competition']
const FIELDS = ['code', 'title', 'description', 'format', 'capacity', 'fee', 'openingTime', 'closingTime']
const ALWAYS_EDITABLE = ['title', 'description']
const EMPTY = { code: '', title: '', description: '', format: '', capacity: '', fee: '', openingTime: '', closingTime: '' }

// Browser checks mirror the server's rules for quick feedback. The server decides.
function buildSchema(mode, firstDate) {
  const shape = {
    title: requiredText('Title'),
    description: requiredText('Description'),
    format: choice('Format', FORMATS),
    capacity: wholeNumber('Capacity', 1, 22, 'entries'),
    fee: wholeNumber('Entry Fee', 0, 7000, 'PKR'),
    openingTime: festivalDateTime('Opening Time'),
    closingTime: festivalDateTime('Closing Time'),
  }
  if (mode === 'create') {
    shape.code = z.string().min(1, 'Code is required.').regex(/^[A-Z0-9]+$/, {
      message: 'Code may contain only uppercase English letters (A–Z) and digits (0–9).',
    })
  }
  return z.object(shape).superRefine((values, ctx) => {
    if (values.closingTime <= values.openingTime) {
      ctx.addIssue({ code: 'custom', path: ['closingTime'], message: 'Closing Time must be later than Opening Time.' })
    } else if (firstDate && values.closingTime >= `${firstDate}T00:00`) {
      ctx.addIssue({
        code: 'custom', path: ['closingTime'],
        message: `Closing Time must be before 00:00 on ${firstDate}, the first festival date.`,
      })
    }
  })
}

function toFormValues(event) {
  if (!event) return EMPTY
  return {
    code: event.code, title: event.title, description: event.description, format: event.format,
    capacity: String(event.capacity), fee: String(event.fee), openingTime: event.openingTime, closingTime: event.closingTime,
  }
}

const toPayload = (values) => {
  const payload = { ...values }
  for (const key of ['capacity', 'fee']) if (key in payload) payload[key] = Number(payload[key].trim())
  return payload
}

// Create Event and Save form. In edit mode the Code never changes, and once a published
// event has opened only Title and Description can change.
function EventForm({ mode, event, firstDate, onSubmit, onCancel }) {
  const [formError, setFormError] = useState('')
  const defaults = useMemo(() => toFormValues(event), [event])
  const opened = mode === 'edit' && (event.state === 'Open' || event.state === 'Closed')
  const locked = (field) => (field === 'code' ? mode === 'edit' : opened && !ALWAYS_EDITABLE.includes(field))
  const schema = useMemo(() => buildSchema(mode, firstDate), [mode, firstDate])
  const { register, handleSubmit, reset, setError, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  })

  useEffect(() => {
    reset(defaults)
    setFormError('')
  }, [defaults, reset])

  const format = watch('format')
  const unit = format === 'Competition' ? 'teams' : format === 'Workshop' ? 'attendees' : 'attendees or teams'

  async function submit(values) {
    setFormError('')
    let payload
    if (mode === 'create') {
      payload = toPayload(values)
    } else {
      // Save sends only the fields that changed.
      const changed = Object.fromEntries(
        Object.entries(values).filter(([key, value]) => key !== 'code' && value !== defaults[key]),
      )
      if (Object.keys(changed).length === 0) {
        setFormError('There are no changes to save.')
        return
      }
      payload = toPayload(changed)
    }
    try {
      await onSubmit(payload)
      if (mode === 'create') reset(EMPTY)
    } catch (error) {
      showServerFieldErrors(getFieldErrors(error), setError, FIELDS)
      setFormError(getErrorMessage(error, mode === 'create' ? 'The event was not created.' : 'Your changes were not saved.'))
    }
  }

  const id = (field) => `${mode}-event-${field}`
  const describedBy = (field, hint) =>
    [hint && `${id(field)}-hint`, errors[field] && `${id(field)}-error`].filter(Boolean).join(' ') || undefined
  const common = (field, hint) => ({
    id: id(field),
    readOnly: locked(field) || undefined,
    'aria-invalid': errors[field] ? 'true' : 'false',
    'aria-describedby': describedBy(field, hint),
    ...register(field),
  })
  const hint = (field, text) => <p id={`${id(field)}-hint`} className="field__hint">{text}</p>

  return (
    <form className="form event-form" onSubmit={handleSubmit(submit)} noValidate>
      {formError && <p role="alert" className="banner banner--error">{formError}</p>}
      {opened && (
        <p role="status" className="banner banner--info">
          This event has opened. Only Title and Description can change.
        </p>
      )}
      <div className="fields-row">
        <div className="field">
          <Label htmlFor={id('code')}>Code</Label>
          <Input type="text" className="mono" autoComplete="off" spellCheck="false" {...common('code', true)} />
          {hint('code', mode === 'create' ? 'Uppercase letters A–Z and digits 0–9. It cannot change later.' : 'The code cannot change.')}
          <FieldError id={`${id('code')}-error`} error={errors.code} />
        </div>
        <div className="field">
          <Label htmlFor={id('format')}>Format</Label>
          {locked('format') ? (
            <Input type="text" {...common('format')} />
          ) : (
            <select {...common('format')}>
              <option value="">Choose a format</option>
              {FORMATS.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          )}
          <FieldError id={`${id('format')}-error`} error={errors.format} />
        </div>
      </div>
      <div className="field">
        <Label htmlFor={id('title')}>Title</Label>
        <Input type="text" {...common('title')} />
        <FieldError id={`${id('title')}-error`} error={errors.title} />
      </div>
      <div className="field">
        <Label htmlFor={id('description')}>Description</Label>
        <textarea rows={4} {...common('description')} />
        <FieldError id={`${id('description')}-error`} error={errors.description} />
      </div>
      <div className="fields-row">
        <div className="field">
          <Label htmlFor={id('capacity')}>Capacity</Label>
          <Input type="text" inputMode="numeric" className="mono" {...common('capacity', true)} />
          {hint('capacity', `Whole entries from 1 to 22 (${unit}).`)}
          <FieldError id={`${id('capacity')}-error`} error={errors.capacity} />
        </div>
        <div className="field">
          <Label htmlFor={id('fee')}>Entry Fee</Label>
          <Input type="text" inputMode="numeric" className="mono" {...common('fee', true)} />
          {hint('fee', 'Whole rupees per entry, PKR 0 to 7,000.')}
          <FieldError id={`${id('fee')}-error`} error={errors.fee} />
        </div>
      </div>
      <div className="fields-row">
        <div className="field">
          <Label htmlFor={id('openingTime')}>Opening Time</Label>
          <Input type="datetime-local" step="60" className="mono" {...common('openingTime', true)} />
          {hint('openingTime', 'Pakistan time (PKT), to the minute.')}
          <FieldError id={`${id('openingTime')}-error`} error={errors.openingTime} />
        </div>
        <div className="field">
          <Label htmlFor={id('closingTime')}>Closing Time</Label>
          <Input type="datetime-local" step="60" className="mono" {...common('closingTime', true)} />
          {hint('closingTime', firstDate ? `PKT. Must be before 00:00 on ${firstDate}.` : 'Pakistan time (PKT), to the minute.')}
          <FieldError id={`${id('closingTime')}-error`} error={errors.closingTime} />
        </div>
      </div>
      <div className="actions">
        <button type="submit" className="button button--primary" disabled={isSubmitting}>
          {mode === 'create' ? 'Create Event' : 'Save'}
        </button>
        {onCancel && <button type="button" className="button button--quiet" onClick={onCancel}>Close</button>}
      </div>
    </form>
  )
}

export default EventForm
