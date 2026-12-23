import { useCallback, useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSearchParams } from 'react-router-dom'
import { getErrorMessage, getFieldErrors, getUsers, submitCreateUser } from './api.jsx'
import FieldError from './FieldError.jsx'
import PageHeader from './PageHeader.jsx'
import { choice, email, password, requiredText, showServerFieldErrors } from './validation.js'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const ROLES = ['Participant', 'Organizer', 'Judge', 'Administrator']
const CREATABLE_ROLES = ['Organizer', 'Judge']
const FIELDS = ['name', 'email', 'password', 'role']

const createUserSchema = z.object({
  name: requiredText('Name'),
  email,
  password,
  role: choice('Role', CREATABLE_ROLES),
})

// Administrator view: search accounts by name or email, filter by role, and create
// Organizer or Judge accounts. Search and filter live in the URL so refresh keeps them.
function Users() {
  const [searchParams, setSearchParams] = useSearchParams()
  const q = searchParams.get('q') ?? ''
  const role = searchParams.get('role') ?? ''
  const [result, setResult] = useState({ status: 'loading', items: [], total: 0, message: '' })
  const [reloadKey, setReloadKey] = useState(0)
  const latestRequest = useRef(0)

  const updateParam = useCallback(
    (name, value) => {
      const next = new URLSearchParams(searchParams)
      if (value) next.set(name, value)
      else next.delete(name)
      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams],
  )

  useEffect(() => {
    // Only the newest request may update the list, so slow replies cannot overwrite it.
    const requestId = ++latestRequest.current
    const controller = new AbortController()
    setResult((current) => ({ ...current, status: 'loading' }))
    getUsers({ q, role }, controller.signal)
      .then((response) => {
        if (requestId === latestRequest.current) {
          setResult({ status: 'ready', items: response.data.items, total: response.data.total, message: '' })
        }
      })
      .catch((error) => {
        if (requestId === latestRequest.current && error.code !== 'ERR_CANCELED') {
          setResult({ status: 'error', items: [], total: 0, message: getErrorMessage(error, 'Could not load users.') })
        }
      })
    return () => controller.abort()
  }, [q, role, reloadKey])

  const [formError, setFormError] = useState('')
  const [created, setCreated] = useState('')
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(createUserSchema),
    defaultValues: { name: '', email: '', password: '', role: '' },
  })

  async function onCreate(data) {
    setFormError('')
    setCreated('')
    try {
      const response = await submitCreateUser(data)
      reset()
      setCreated(response.data.message)
      setReloadKey((key) => key + 1)
    } catch (error) {
      showServerFieldErrors(getFieldErrors(error), setError, FIELDS)
      setFormError(getErrorMessage(error, 'The account was not created.'))
    }
  }

  const describedBy = (field) => (errors[field] ? `create-${field}-error` : undefined)
  const invalid = (field) => (errors[field] ? 'true' : 'false')

  return (
    <section aria-labelledby="page-heading">
      <PageHeader eyebrow="Administrator" title="Users" lead="Find any account and create Organizer or Judge accounts." />

      <div className="grid-2 users-layout">
      <section aria-labelledby="find-heading">
      <h2 id="find-heading">Find users</h2>
      <form role="search" className="toolbar" onSubmit={(event) => event.preventDefault()}>
        <div className="field">
          <Label htmlFor="users-search">Search</Label>
          <Input id="users-search" type="search" value={q}
            aria-describedby="users-search-hint"
            onChange={(event) => updateParam('q', event.target.value)} />
          <p id="users-search-hint" className="field__hint">Name or email</p>
        </div>
        <div className="field">
          <Label htmlFor="users-role">Role</Label>
          <select id="users-role" value={role} onChange={(event) => updateParam('role', event.target.value)}>
            <option value="">All roles</option>
            {ROLES.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </div>
      </form>

      <div aria-live="polite">
        {result.status === 'loading' && <p role="status" className="result-count">Loading…</p>}
        {result.status === 'error' && <p role="alert" className="banner banner--error">{result.message}</p>}
        {result.status === 'ready' && (
          <p className="result-count">{result.total === 1 ? '1 user found' : `${result.total} users found`}</p>
        )}
      </div>
      {result.status === 'ready' && result.total === 0 && <p className="empty">No users match your search.</p>}
      {result.items.length > 0 && (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Accounts table">
        <table className="table">
          <caption>Accounts</caption>
          <thead>
            <tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th></tr>
          </thead>
          <tbody>
            {result.items.map((user) => (
              <tr key={user.email}><td>{user.name}</td><td>{user.email}</td><td><span className="badge badge--role">{user.role}</span></td></tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
      </section>

      <section className="card" aria-labelledby="create-heading">
      <h2 id="create-heading" className="card__title">Create User</h2>
      <p className="field__hint">Administrators can create Organizer and Judge accounts.</p>
      <form className="form" onSubmit={handleSubmit(onCreate)} noValidate>
        {formError && <p role="alert" className="banner banner--error">{formError}</p>}
        {created && <p role="status" className="banner banner--success">{created}</p>}
        <div className="field">
          <Label htmlFor="create-name">Name</Label>
          <Input id="create-name" type="text" autoComplete="off"
            aria-invalid={invalid('name')} aria-describedby={describedBy('name')} {...register('name')} />
          <FieldError id="create-name-error" error={errors.name} />
        </div>
        <div className="field">
          <Label htmlFor="create-email">Email</Label>
          <Input id="create-email" type="email" autoComplete="off"
            aria-invalid={invalid('email')} aria-describedby={describedBy('email')} {...register('email')} />
          <FieldError id="create-email-error" error={errors.email} />
        </div>
        <div className="field">
          <Label htmlFor="create-password">Password</Label>
          <Input id="create-password" type="password" autoComplete="new-password"
            aria-invalid={invalid('password')} aria-describedby={describedBy('password')} {...register('password')} />
          <FieldError id="create-password-error" error={errors.password} />
        </div>
        <div className="field">
          <Label htmlFor="create-role">Role</Label>
          <select id="create-role"
            aria-invalid={invalid('role')} aria-describedby={describedBy('role')} {...register('role')}>
            <option value="">Choose a role</option>
            {CREATABLE_ROLES.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
          <FieldError id="create-role-error" error={errors.role} />
        </div>
        <div className="actions">
          <button type="submit" className="button button--primary" disabled={isSubmitting}>Create User</button>
        </div>
      </form>
      </section>
      </div>
    </section>
  )
}

export default Users
