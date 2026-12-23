import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { getErrorMessage, getFieldErrors, getProfile, submitProfile } from './api.jsx'
import { useAuth } from './AuthContext.jsx'
import FieldError from './FieldError.jsx'
import PageHeader from './PageHeader.jsx'
import { requiredText, showServerFieldErrors } from './validation.js'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const profileSchema = z.object({
  name: requiredText('Name'),
  university: requiredText('University'),
})

// Personal details of the signed-in participant. Only Name and University can change.
function MyProfile() {
  const { updateUser } = useAuth()
  const [profile, setProfile] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [saved, setSaved] = useState('')
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', university: '' },
  })

  useEffect(() => {
    let active = true
    getProfile()
      .then((response) => {
        if (!active) return
        setProfile(response.data.user)
        reset({ name: response.data.user.name, university: response.data.user.university })
      })
      .catch((error) => {
        if (active) setLoadError(getErrorMessage(error, 'Could not load your profile.'))
      })
    return () => {
      active = false
    }
  }, [reset])

  async function onSubmit(data) {
    setFormError('')
    setSaved('')
    try {
      const response = await submitProfile(data)
      setProfile(response.data.user)
      updateUser(response.data.user)
      reset({ name: response.data.user.name, university: response.data.user.university })
      setSaved(response.data.message)
    } catch (error) {
      showServerFieldErrors(getFieldErrors(error), setError, ['name', 'university'])
      setFormError(getErrorMessage(error, 'Your changes were not saved.'))
    }
  }

  return (
    <section aria-labelledby="page-heading">
      <PageHeader eyebrow="Participant" title="My Profile" />
      {loadError && <p role="alert" className="banner banner--error">{loadError}</p>}
      {!profile && !loadError && <p role="status" className="loading">Loading…</p>}
      {profile && (
        <div className="grid-2">
          <section className="card" aria-labelledby="details-heading">
          <h2 id="details-heading" className="card__title">Personal details</h2>
          <dl className="details">
            <dt>Name</dt><dd>{profile.name}</dd>
            <dt>Email</dt><dd>{profile.email}</dd>
            <dt>Role</dt><dd>{profile.role}</dd>
            <dt>University</dt><dd>{profile.university}</dd>
            <dt>Academic Division</dt><dd>{profile.division}</dd>
          </dl>
          </section>

          <section className="card" aria-labelledby="edit-heading">
          <h2 id="edit-heading" className="card__title">Edit details</h2>
          <p className="field__hint">You can change your name and university. Other details cannot be changed.</p>
          <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
            {formError && <p role="alert" className="banner banner--error">{formError}</p>}
            {saved && <p role="status" className="banner banner--success">{saved}</p>}
            <div className="field">
              <Label htmlFor="profile-name">Name</Label>
              <Input id="profile-name" type="text" autoComplete="name"
                aria-invalid={errors.name ? 'true' : 'false'}
                aria-describedby={errors.name ? 'profile-name-error' : undefined} {...register('name')} />
              <FieldError id="profile-name-error" error={errors.name} />
            </div>
            <div className="field">
              <Label htmlFor="profile-university">University</Label>
              <Input id="profile-university" type="text" autoComplete="organization"
                aria-invalid={errors.university ? 'true' : 'false'}
                aria-describedby={errors.university ? 'profile-university-error' : undefined} {...register('university')} />
              <FieldError id="profile-university-error" error={errors.university} />
            </div>
            <div className="actions">
              <button type="submit" className="button button--primary" disabled={isSubmitting}>Save</button>
            </div>
          </form>
          </section>
        </div>
      )}
    </section>
  )
}

export default MyProfile
