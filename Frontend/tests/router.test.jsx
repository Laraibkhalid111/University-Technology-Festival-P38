import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Test double for the server (tests only). Each test sets who /auth/me says is signed in.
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
  submitSignOut: vi.fn(),
  getProfile: vi.fn(() => new Promise(() => {})),
  getUsers: vi.fn(() => new Promise(() => {})),
}))

import { getMe, submitSignOut } from '../src/api.jsx'
import { routes } from '../src/router.jsx'

const accounts = {
  Participant: { name: 'Pat', email: 'pat@x.com', role: 'Participant', university: 'U', division: 'A' },
  Organizer: { name: 'Org', email: 'org@x.com', role: 'Organizer' },
  Judge: { name: 'Jude', email: 'jude@x.com', role: 'Judge' },
  Administrator: { name: 'Ada', email: 'ada@x.com', role: 'Administrator' },
}

function signedInAs(role) {
  if (role) getMe.mockResolvedValue({ data: { user: accounts[role] } })
  else getMe.mockRejectedValue({ response: { status: 401, data: { message: 'Please sign in to continue.' } } })
}

function renderAt(path) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

async function pageHeading() {
  const headings = await screen.findAllByRole('heading', { level: 1 })
  expect(headings).toHaveLength(1)
  return headings[0].textContent
}

// The 11 P38 views with their exact page-1 headings, paths and allowed role.
const views = [
  ['/', 'Home', null],
  ['/events', 'Events', null],
  ['/events/A10', 'Event Details', null],
  ['/sign-in', 'Sign In', null],
  ['/register', 'Register', null],
  ['/participant', 'Participant Dashboard', 'Participant'],
  ['/participant/profile', 'My Profile', 'Participant'],
  ['/organizer', 'Organizer Dashboard', 'Organizer'],
  ['/organizer/events', 'Manage Events', 'Organizer'],
  ['/admin', 'Admin Dashboard', 'Administrator'],
  ['/admin/users', 'Users', 'Administrator'],
]

beforeEach(() => {
  vi.clearAllMocks()
})

describe('11 views', () => {
  it('defines 11 distinct view paths', () => {
    expect(new Set(views.map(([path]) => path)).size).toBe(11)
  })

  it.each(views)('opens %s directly with the heading "%s" for the right account', async (path, heading, role) => {
    signedInAs(role)
    renderAt(path)
    expect(await pageHeading()).toBe(heading)
  })

  it('shows a not-found page for unknown paths', async () => {
    signedInAs(null)
    renderAt('/no-such-page')
    expect(await pageHeading()).toBe('Page not found')
  })
})

describe('protected views', () => {
  it.each(views.filter(([, , role]) => role))('sends a visitor from %s to Sign In', async (path) => {
    signedInAs(null)
    const router = renderAt(path)
    expect(await pageHeading()).toBe('Sign In')
    expect(router.state.location.pathname).toBe('/sign-in')
  })

  it.each([
    ['/admin/users', 'Judge'],
    ['/admin', 'Organizer'],
    ['/organizer/events', 'Participant'],
    ['/participant/profile', 'Administrator'],
    ['/participant/teams', 'Organizer'],
    ['/participant', 'Judge'],
  ])('denies %s to a %s with a reason', async (path, role) => {
    signedInAs(role)
    renderAt(path)
    expect(await pageHeading()).toBe('Access denied')
    expect(screen.getByRole('alert').textContent).toContain(`You are signed in as a ${role}`)
  })
})

describe('menus', () => {
  const expected = {
    visitor: ['Home', 'Events', 'Program', 'Sign In', 'Register'],
    Participant: ['Home', 'Events', 'Program', 'Participant Dashboard', 'My Profile', 'Teams', 'Registrations', 'Notices', 'Sign Out'],
    Organizer: ['Home', 'Events', 'Program', 'Organizer Dashboard', 'Manage Events', 'Sign Out'],
    Administrator: ['Home', 'Events', 'Program', 'Admin Dashboard', 'Users', 'Venues', 'Sign Out'],
    Judge: ['Home', 'Events', 'Program', 'Sign Out'],
  }

  it.each(Object.entries(expected))('shows the %s menu', async (who, items) => {
    signedInAs(who === 'visitor' ? null : who)
    renderAt('/events')
    const menu = screen.getByRole('navigation', { name: 'Main' })
    await within(menu).findByText(items[items.length - 1])
    const labels = within(menu).getAllByRole('listitem').map((item) => item.textContent)
    expect(labels).toEqual(items)
  })

  it('Sign Out ends the session, returns to Sign In and closes restricted views', async () => {
    signedInAs('Administrator')
    submitSignOut.mockResolvedValue({ data: { message: 'Signed out.' } })
    const router = renderAt('/admin/users')
    expect(await pageHeading()).toBe('Users')

    await userEvent.click(screen.getByRole('button', { name: 'Sign Out' }))
    expect(submitSignOut).toHaveBeenCalledTimes(1)
    expect(await pageHeading()).toBe('Sign In')

    // Going Back to the restricted page no longer shows it.
    await act(() => router.navigate('/admin/users'))
    expect(router.state.location.pathname).toBe('/sign-in')
    expect(screen.queryByRole('heading', { level: 1, name: 'Users' })).toBeNull()
    expect(await pageHeading()).toBe('Sign In')
  })
})

describe('layout', () => {
  it('offers a skip link to the main content', async () => {
    signedInAs(null)
    renderAt('/')
    const skip = await screen.findByRole('link', { name: 'Skip to main content' })
    expect(skip.getAttribute('href')).toBe('#main-content')
    expect(document.getElementById('main-content').tagName).toBe('MAIN')
  })

  it('the Menu button toggles the navigation and closes it after following a link', async () => {
    signedInAs(null)
    const router = renderAt('/')
    const toggle = await screen.findByRole('button', { name: 'Menu' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(toggle.getAttribute('aria-controls')).toBe(nav.id)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(nav.dataset.open).toBe('false')

    await userEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(nav.dataset.open).toBe('true')

    await userEvent.click(within(nav).getByRole('link', { name: 'Events' }))
    expect(router.state.location.pathname).toBe('/events')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(nav.dataset.open).toBe('false')
  })

  it('closes the menu after following a link to the page already open', async () => {
    signedInAs(null)
    const router = renderAt('/')
    const toggle = await screen.findByRole('button', { name: 'Menu' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    await userEvent.click(toggle)
    await userEvent.click(within(nav).getByRole('link', { name: 'Home' }))
    expect(router.state.location.pathname).toBe('/')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(nav.dataset.open).toBe('false')
  })

  it('the Menu button works from the keyboard', async () => {
    signedInAs(null)
    renderAt('/')
    const toggle = await screen.findByRole('button', { name: 'Menu' })
    toggle.focus()
    await userEvent.keyboard('{Enter}')
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    await userEvent.keyboard(' ')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('Escape closes the open menu and returns focus to the Menu button', async () => {
    signedInAs(null)
    renderAt('/')
    const toggle = await screen.findByRole('button', { name: 'Menu' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    await userEvent.click(toggle)
    within(nav).getByRole('link', { name: 'Events' }).focus()
    await userEvent.keyboard('{Escape}')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(nav.dataset.open).toBe('false')
    expect(document.activeElement).toBe(toggle)
  })
})

describe('Home', () => {
  it('shows a Judge their account identity', async () => {
    signedInAs('Judge')
    renderAt('/')
    const account = await screen.findByRole('region', { name: 'Your account' })
    expect(account.textContent).toContain('Jude')
    expect(account.textContent).toContain('jude@x.com')
    expect(account.textContent).toContain('Judge')
  })
})
