import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from './api.jsx'
import { HOME_BY_ROLE, useAuth } from './AuthContext.jsx'
import AuthAside from './AuthAside.jsx'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'
import FieldError from './FieldError.jsx'
import PageHeader from './PageHeader.jsx'
import { email, password, showServerFieldErrors } from './validation.js'

const signInSchema = z.object({ email, password })

function SignIn() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [formError, setFormError] = useState('')
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  })

  async function onSubmit(data) {
    setFormError('')
    try {
      const user = await signIn(data)
      // Return to the page that asked for sign-in when it belongs to this role.
      const home = HOME_BY_ROLE[user.role]
      const from = location.state?.from
      const protectedPrefix = user.role === 'Judge' ? '/judge' : home
      const requestedOwnPage = from && protectedPrefix !== '/' && (from === protectedPrefix ||
        from.startsWith(protectedPrefix + '/') || from.startsWith(protectedPrefix + '?'))
      const target = requestedOwnPage ? from : home
      navigate(target, { replace: true })
    } catch (error) {
      showServerFieldErrors(getFieldErrors(error), setError, ['email', 'password'])
      setFormError(getErrorMessage(error, 'Sign in failed. Please try again.'))
    }
  }

  return (
    <div className="auth">
      <AuthAside />
    <section aria-labelledby="page-heading" className="card">
      <PageHeader eyebrow="Welcome back" title="Sign In" lead="One sign-in for participants, organizers, judges and administrators." />
      {location.state?.message && <p role="status" className="banner banner--success">{location.state.message}</p>}
      <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {formError && <p role="alert" className="banner banner--error">{formError}</p>}
        <div className="field">
          <Label htmlFor="signin-email">Email</Label>
          <Input
            id="signin-email"
            type="email"
            autoComplete="email"
            aria-invalid={errors.email ? 'true' : 'false'}
            aria-describedby={errors.email ? 'signin-email-error' : undefined}
            {...register('email')}
          />
          <FieldError id="signin-email-error" error={errors.email} />
        </div>
        <div className="field">
          <Label htmlFor="signin-password">Password</Label>
          <Input
            id="signin-password"
            type="password"
            autoComplete="current-password"
            aria-invalid={errors.password ? 'true' : 'false'}
            aria-describedby={errors.password ? 'signin-password-error' : undefined}
            {...register('password')}
          />
          <FieldError id="signin-password-error" error={errors.password} />
        </div>
        <button type="submit" className="button button--primary button--block" disabled={isSubmitting}>Sign In</button>
      </form>
      <p className="card__footer">New participant? <Link to="/register">Register</Link></p>
    </section>
    </div>
  )
}

export default SignIn
