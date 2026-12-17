import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Test double for the server (tests only).
vi.mock('../src/api.jsx', async (importOriginal) => ({
  ...(await importOriginal()),
  getOrganizerEvents: vi.fn(() => new Promise(() => {})),
  getOrganizerEvent: vi.fn(() => new Promise(() => {})),
  getAdminEvents: vi.fn(() => new Promise(() => {})),
  getAdminEvent: vi.fn(() => new Promise(() => {})),
  getHome: vi.fn(() => new Promise(() => {})),
  getParticipantDashboard: vi.fn(() => new Promise(() => {})),
  getOrganizerDashboard: vi.fn(() => new Promise(() => {})),
  getAdminDashboard: vi.fn(() => new Promise(() => {})),
  getMe: vi.fn(),
  submitRegister: vi.fn(),
  submitSignIn: vi.fn(),
}))

import { getMe, submitRegister, submitSignIn } from '../src/api.jsx'
import { routes } from '../src/router.jsx'

function renderAt(path) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(() => {
  vi.clearAllMocks()
  getMe.mockRejectedValue({ response: { status: 401 } })
})

describe('Register', () => {
  it('labels every field with its P38 name', async () => {
    renderAt('/register')
    for (const label of ['Name', 'Email', 'Password', 'University', 'Academic Division']) {
      expect(await screen.findByLabelText(label)).toBeTruthy()
    }
    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['Choose a division', 'A', 'B', 'C'])
  })

  it('shows reasons for blank fields and does not call the server', async () => {
    renderAt('/register')
    await userEvent.click(await screen.findByRole('button', { name: 'Register' }))
    for (const message of ['Name is required.', 'Email is required.', 'Password is required.',
      'University is required.', 'Academic Division is required.']) {
      expect(await screen.findByText(message)).toBeTruthy()
    }
    expect(submitRegister).not.toHaveBeenCalled()
  })

  it('sends only the five registration fields, never a role', async () => {
    submitRegister.mockResolvedValue({ data: { message: 'Registration successful. You can now sign in.' } })
    const router = renderAt('/register')
    await userEvent.type(await screen.findByLabelText('Name'), 'Ayesha')
    await userEvent.type(screen.getByLabelText('Email'), 'ayesha@example.com')
    await userEvent.type(screen.getByLabelText('Password'), ' secret ')
    await userEvent.type(screen.getByLabelText('University'), 'COMSATS')
    await userEvent.selectOptions(screen.getByLabelText('Academic Division'), 'B')
    await userEvent.click(screen.getByRole('button', { name: 'Register' }))

    expect(submitRegister).toHaveBeenCalledWith({
      name: 'Ayesha', email: 'ayesha@example.com', password: ' secret ', university: 'COMSATS', division: 'B',
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign In' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/sign-in')
    expect(screen.getByRole('status').textContent).toBe('Registration successful. You can now sign in.')
  })

  it('shows the server reason and keeps the typed values', async () => {
    submitRegister.mockRejectedValue({
      response: { status: 409, data: { message: 'An account with this email already exists.',
        fieldErrors: { email: 'An account with this email already exists.' } } },
    })
    renderAt('/register')
    await userEvent.type(await screen.findByLabelText('Name'), 'Ayesha')
    await userEvent.type(screen.getByLabelText('Email'), 'taken@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'pw')
    await userEvent.type(screen.getByLabelText('University'), 'COMSATS')
    await userEvent.selectOptions(screen.getByLabelText('Academic Division'), 'A')
    await userEvent.click(screen.getByRole('button', { name: 'Register' }))

    expect((await screen.findByRole('alert')).textContent).toBe('An account with this email already exists.')
    expect(screen.getByLabelText('Email').value).toBe('taken@example.com')
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true')
  })
})

describe('Sign In', () => {
  it.each([
    ['Participant', '/participant', 'Participant Dashboard'],
    ['Organizer', '/organizer', 'Organizer Dashboard'],
    ['Administrator', '/admin', 'Admin Dashboard'],
    ['Judge', '/', 'Home'],
  ])('takes a %s to their destination', async (role, path, heading) => {
    submitSignIn.mockResolvedValue({ data: { user: { name: 'N', email: 'n@x.com', role } } })
    const router = renderAt('/sign-in')
    await userEvent.type(await screen.findByLabelText('Email'), 'n@x.com')
    await userEvent.type(screen.getByLabelText('Password'), 'pw')
    await userEvent.click(screen.getByRole('button', { name: 'Sign In' }))

    expect(submitSignIn).toHaveBeenCalledWith({ email: 'n@x.com', password: 'pw' })
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeTruthy()
    expect(router.state.location.pathname).toBe(path)
  })

  it('shows the reason for a failed sign-in and stays on the form', async () => {
    submitSignIn.mockRejectedValue({ response: { status: 401, data: { message: 'Incorrect email or password.' } } })
    renderAt('/sign-in')
    await userEvent.type(await screen.findByLabelText('Email'), 'n@x.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Sign In' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Incorrect email or password.')
    expect(screen.getByLabelText('Email').value).toBe('n@x.com')
  })
})
