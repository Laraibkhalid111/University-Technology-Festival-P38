import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { getErrorMessage, getFieldErrors, submitRegister } from './api.jsx'
import AuthAside from './AuthAside.jsx'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'
import FieldError from './FieldError.jsx'
import PageHeader from './PageHeader.jsx'
import { choice, email, password, requiredText, showServerFieldErrors } from './validation.js'

const DIVISIONS = ['A', 'B', 'C']
const FIELDS = ['name', 'email', 'password', 'university', 'division']

const registerSchema = z.object({
  name: requiredText('Name'),
  email,
  password,
  university: requiredText('University'),
  division: choice('Academic Division', DIVISIONS),
})

// Public registration creates Participant accounts only. No role is ever sent.
function Register() {
  const navigate = useNavigate()
  const [formError, setFormError] = useState('')
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', university: '', division: '' },
  })

  async function onSubmit(data) {
    setFormError('')
    try {
      const response = await submitRegister(data)
      navigate('/sign-in', { state: { message: response.data.message } })
    } catch (error) {
      showServerFieldErrors(getFieldErrors(error), setError, FIELDS)
      setFormError(getErrorMessage(error, 'Registration failed. Please try again.'))
    }
  }

  const describedBy = (field) => (errors[field] ? `register-${field}-error` : undefined)
  const invalid = (field) => (errors[field] ? 'true' : 'false')

  return (
    <div className="auth">
      <AuthAside />
    <section aria-labelledby="page-heading" className="card">
      <PageHeader eyebrow="Participants" title="Register" lead="Create your participant account for the festival." />
      <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {formError && <p role="alert" className="banner banner--error">{formError}</p>}
        <div className="field">
          <Label htmlFor="register-name">Name</Label>
          <Input id="register-name" type="text" autoComplete="name"
            aria-invalid={invalid('name')} aria-describedby={describedBy('name')} {...register('name')} />
          <FieldError id="register-name-error" error={errors.name} />
        </div>
        <div className="field">
          <Label htmlFor="register-email">Email</Label>
          <Input id="register-email" type="email" autoComplete="email"
            aria-invalid={invalid('email')} aria-describedby={describedBy('email')} {...register('email')} />
          <FieldError id="register-email-error" error={errors.email} />
        </div>
        <div className="field">
          <Label htmlFor="register-password">Password</Label>
          <Input id="register-password" type="password" autoComplete="new-password"
            aria-invalid={invalid('password')} aria-describedby={describedBy('password')} {...register('password')} />
          <FieldError id="register-password-error" error={errors.password} />
        </div>
        <div className="field">
          <Label htmlFor="register-university">University</Label>
          <Input id="register-university" type="text" autoComplete="organization"
            aria-invalid={invalid('university')} aria-describedby={describedBy('university')} {...register('university')} />
          <FieldError id="register-university-error" error={errors.university} />
        </div>
        <div className="field">
          <Label htmlFor="register-division">Academic Division</Label>
          <select id="register-division"
            aria-invalid={invalid('division')} aria-describedby={describedBy('division')} {...register('division')}>
            <option value="">Choose a division</option>
            {DIVISIONS.map((division) => (
              <option key={division} value={division}>{division}</option>
            ))}
          </select>
          <FieldError id="register-division-error" error={errors.division} />
        </div>
        <button type="submit" className="button button--primary button--block" disabled={isSubmitting}>Register</button>
      </form>
      <p className="card__footer">Already registered? <Link to="/sign-in">Sign In</Link></p>
    </section>
    </div>
  )
}

export default Register
