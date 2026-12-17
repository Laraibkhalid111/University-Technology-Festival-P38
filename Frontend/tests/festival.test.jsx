import { fireEvent, render, screen, within } from '@testing-library/react'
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
  getMe: vi.fn(),
  getHome: vi.fn(),
  getParticipantDashboard: vi.fn(),
  getOrganizerDashboard: vi.fn(),
  getAdminDashboard: vi.fn(),
  submitFestivalSetup: vi.fn(),
  submitFestivalUpdate: vi.fn(),
  submitAdvanceClock: vi.fn(),
}))

import {
  getAdminDashboard,
  getHome,
  getMe,
  getOrganizerDashboard,
  getParticipantDashboard,
  submitAdvanceClock,
  submitFestivalSetup,
  submitFestivalUpdate,
} from '../src/api.jsx'
import { routes } from '../src/router.jsx'

const festival = {
  title: 'University Technology Festival',
  profileId: 'P38',
  firstDate: '2027-05-20',
  days: ['2027-05-20', '2027-05-21', '2027-05-22'],
  clock: '2027-05-01T09:00',
  clockMinute: Date.UTC(2027, 4, 1, 4, 0) / 60000,
}
const adminFestival = { ...festival, datesLocked: false }
const accounts = { Participant: 12, Organizer: 2, Judge: 3, Administrator: 1, total: 18 }
const events = { Draft: 0, Upcoming: 0, Open: 0, Closed: 0, total: 0 }
const users = {
  Participant: { name: 'Pat', email: 'pat@x.com', role: 'Participant', university: 'U', division: 'A' },
  Organizer: { name: 'Org', email: 'org@x.com', role: 'Organizer' },
  Administrator: { name: 'Ada', email: 'ada@x.com', role: 'Administrator' },
}

function signedInAs(role) {
  if (role) getMe.mockResolvedValue({ data: { user: users[role] } })
  else getMe.mockRejectedValue({ response: { status: 401, data: { message: 'Please sign in to continue.' } } })
}

async function renderAt(path, heading) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />)
  await screen.findByRole('heading', { level: 1, name: heading })
}

const serverError = (status, message, fieldErrors) => ({ response: { status, data: { message, fieldErrors } } })

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Home', () => {
  it('shows the festival title, dates, profile ID and stored clock with the three actions', async () => {
    signedInAs(null)
    getHome.mockResolvedValue({ data: { festival, publishedTotal: 0, deadlines: [] } })
    await renderAt('/', 'Home')

    expect(await screen.findByText('20–22 May 2027')).toBeTruthy()
    expect(screen.getAllByText('University Technology Festival').length).toBeGreaterThan(0)
    expect(screen.getAllByText('P38').length).toBeGreaterThan(0)
    const clock = screen.getByRole('region', { name: 'Festival Clock' })
    expect(within(clock).getByText('09:00')).toBeTruthy()
    expect(within(clock).getByText('PKT')).toBeTruthy()
    expect(within(clock).getByText('Saturday 1 May 2027')).toBeTruthy()
    for (const day of ['Thursday 20 May 2027', 'Friday 21 May 2027', 'Saturday 22 May 2027']) {
      expect(screen.getByText(day)).toBeTruthy()
    }
    const main = within(screen.getByRole('main'))
    expect(main.getByRole('link', { name: 'Browse Events' }).getAttribute('href')).toBe('/events')
    expect(main.getByRole('link', { name: 'Register' }).getAttribute('href')).toBe('/register')
    expect(main.getByRole('link', { name: 'Sign In' }).getAttribute('href')).toBe('/sign-in')
  })

  it('says so when the festival is not configured, and shows no invented details', async () => {
    signedInAs(null)
    getHome.mockResolvedValue({ data: { festival: null, publishedTotal: 0, deadlines: [] } })
    await renderAt('/', 'Home')
    expect(await screen.findByText('The festival has not been configured yet.')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Festival Clock' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Browse Events' })).toBeTruthy()
  })

  it('reports a load failure and retries', async () => {
    signedInAs(null)
    getHome.mockRejectedValueOnce(serverError(500, 'Something went wrong on the server.'))
    getHome.mockResolvedValueOnce({ data: { festival, publishedTotal: 0, deadlines: [] } })
    await renderAt('/', 'Home')
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Something went wrong on the server.')
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('region', { name: 'Festival Clock' })).toBeTruthy()
    expect(getHome).toHaveBeenCalledTimes(2)
  })
})

describe('Participant and Organizer dashboards show the stored clock', () => {
  it.each([
    ['Participant', '/participant', 'Participant Dashboard', getParticipantDashboard],
    ['Organizer', '/organizer', 'Organizer Dashboard', getOrganizerDashboard],
  ])('%s', async (role, path, heading, loader) => {
    signedInAs(role)
    loader.mockResolvedValue({ data: { user: users[role], openEvents: [], festival: { ...festival, clock: '2027-05-12T16:45', clockMinute: Date.UTC(2027, 4, 12, 11, 45) / 60000 }, events } })
    await renderAt(path, heading)
    const clock = await screen.findByRole('region', { name: 'Festival Clock' })
    expect(within(clock).getByText('16:45')).toBeTruthy()
    expect(within(clock).getByText('Wednesday 12 May 2027')).toBeTruthy()
    if (role === 'Organizer') expect(screen.getByText('Thursday 20 May 2027')).toBeTruthy()
  })

  it.each([
    ['Participant', '/participant', 'Participant Dashboard', getParticipantDashboard],
    ['Organizer', '/organizer', 'Organizer Dashboard', getOrganizerDashboard],
  ])('%s before setup', async (role, path, heading, loader) => {
    signedInAs(role)
    loader.mockResolvedValue({ data: { user: users[role], openEvents: [], festival: null, events } })
    await renderAt(path, heading)
    expect(await screen.findByText('The festival has not been configured yet.')).toBeTruthy()
  })
})

describe('Admin Dashboard', () => {
  it('configures the festival with the P38 field labels and Save', async () => {
    signedInAs('Administrator')
    getAdminDashboard.mockResolvedValue({ data: { festival: null, accounts, events } })
    submitFestivalSetup.mockResolvedValue({ data: { message: 'Festival saved.', festival: adminFestival } })
    await renderAt('/admin', 'Admin Dashboard')

    const save = await screen.findByRole('button', { name: 'Save' })
    await userEvent.click(save)
    expect(await screen.findByText('Festival Title is required.')).toBeTruthy()
    expect(screen.getByText('First Date is required.')).toBeTruthy()
    expect(screen.getByText('Initial Festival Clock is required.')).toBeTruthy()
    expect(submitFestivalSetup).not.toHaveBeenCalled()

    await userEvent.type(screen.getByLabelText('Festival Title'), 'University Technology Festival')
    fireEvent.change(screen.getByLabelText('First Date'), { target: { value: '2027-05-20' } })
    fireEvent.change(screen.getByLabelText('Initial Festival Clock'), { target: { value: '2027-05-01T09:00' } })
    await userEvent.click(save)

    expect(submitFestivalSetup).toHaveBeenCalledWith({
      title: 'University Technology Festival', firstDate: '2027-05-20', initialClock: '2027-05-01T09:00',
    })
    expect(await screen.findByRole('region', { name: 'Festival Clock' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Advance Clock' })).toBeTruthy()
    expect(screen.getByText('Festival saved.')).toBeTruthy()
  })

  it('shows the server reason when setup is rejected and keeps the entered values', async () => {
    signedInAs('Administrator')
    getAdminDashboard.mockResolvedValue({ data: { festival: null, accounts, events } })
    submitFestivalSetup.mockRejectedValue(serverError(400, 'Please correct the highlighted fields.', {
      initialClock: 'Initial Festival Clock must be a real Pakistan date and time to the minute, in the format YYYY-MM-DDTHH:mm.',
    }))
    await renderAt('/admin', 'Admin Dashboard')
    await userEvent.type(await screen.findByLabelText('Festival Title'), 'Fest')
    fireEvent.change(screen.getByLabelText('First Date'), { target: { value: '2027-05-20' } })
    fireEvent.change(screen.getByLabelText('Initial Festival Clock'), { target: { value: '2008-06-01T00:30' } })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Please correct the highlighted fields.')
    expect(screen.getByText(/real Pakistan date and time/)).toBeTruthy()
    expect(screen.getByLabelText('Festival Title').value).toBe('Fest')
  })

  it('shows the clock, the three dates, the date lock and account totals by role', async () => {
    signedInAs('Administrator')
    getAdminDashboard.mockResolvedValue({ data: { festival: adminFestival, accounts, events } })
    await renderAt('/admin', 'Admin Dashboard')

    const clock = await screen.findByRole('region', { name: 'Festival Clock' })
    expect(within(clock).getByText('09:00')).toBeTruthy()
    expect(screen.getByText('Unlocked')).toBeTruthy()
    expect(screen.getByText('Saturday 22 May 2027')).toBeTruthy()
    const totals = screen.getByRole('region', { name: 'Accounts by role' })
    for (const [label, count] of [['Participant', '12'], ['Organizer', '2'], ['Judge', '3'], ['Administrator', '1'], ['Total', '18']]) {
      const term = within(totals).getByText(label)
      expect(term.closest('.stat').textContent).toContain(count)
    }
  })

  it('Advance Clock rejects an equal time in the browser and sends a later one', async () => {
    signedInAs('Administrator')
    getAdminDashboard.mockResolvedValue({ data: { festival: adminFestival, accounts, events } })
    const advanced = { ...adminFestival, clock: '2027-05-08T10:30', clockMinute: Date.UTC(2027, 4, 8, 5, 30) / 60000 }
    submitAdvanceClock.mockResolvedValue({ data: { message: 'Festival clock advanced.', festival: advanced } })
    // The dashboard reloads after an advance; the server then reports the new clock.
    getAdminDashboard.mockResolvedValueOnce({ data: { festival: adminFestival, accounts, events } })
      .mockResolvedValue({ data: { festival: advanced, accounts, events } })
    await renderAt('/admin', 'Admin Dashboard')

    const input = await screen.findByLabelText('Festival Clock', { selector: 'input' })
    expect(input.value).toBe('2027-05-01T09:00')
    await userEvent.click(screen.getByRole('button', { name: 'Advance Clock' }))
    expect(await screen.findByText('Festival Clock must be later than the current festival clock.')).toBeTruthy()
    expect(submitAdvanceClock).not.toHaveBeenCalled()

    fireEvent.change(input, { target: { value: '2027-05-08T10:30' } })
    await userEvent.click(screen.getByRole('button', { name: 'Advance Clock' }))
    expect(submitAdvanceClock).toHaveBeenCalledWith({ clock: '2027-05-08T10:30' })
    expect(await screen.findByText('Festival clock advanced.')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Festival Clock' })).getByText('10:30')).toBeTruthy()
  })

  it('Advance Clock shows the server reason when the server rejects it', async () => {
    signedInAs('Administrator')
    getAdminDashboard.mockResolvedValue({ data: { festival: adminFestival, accounts, events } })
    const reason = 'Festival Clock must be later than the current festival clock (2027-05-03 09:00 PKT).'
    submitAdvanceClock.mockRejectedValue(serverError(400, reason, { clock: reason }))
    await renderAt('/admin', 'Admin Dashboard')
    fireEvent.change(await screen.findByLabelText('Festival Clock', { selector: 'input' }), { target: { value: '2027-05-02T09:00' } })
    await userEvent.click(screen.getByRole('button', { name: 'Advance Clock' }))
    expect((await screen.findByRole('alert')).textContent).toContain(reason)
  })

  it('Save sends the title and an unlocked First Date', async () => {
    signedInAs('Administrator')
    getAdminDashboard.mockResolvedValue({ data: { festival: adminFestival, accounts, events } })
    submitFestivalUpdate.mockResolvedValue({
      data: { message: 'Festival saved.', festival: { ...adminFestival, title: 'Renamed', firstDate: '2027-06-10', days: ['2027-06-10', '2027-06-11', '2027-06-12'] } },
    })
    await renderAt('/admin', 'Admin Dashboard')
    const title = await screen.findByLabelText('Festival Title')
    await userEvent.clear(title)
    await userEvent.type(title, 'Renamed')
    fireEvent.change(screen.getByLabelText('First Date'), { target: { value: '2027-06-10' } })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(submitFestivalUpdate).toHaveBeenCalledWith({ title: 'Renamed', firstDate: '2027-06-10' })
    expect(await screen.findByText('Thursday 10 June 2027')).toBeTruthy()
  })

  it('once dates are locked, First Date is read-only and only the title is sent', async () => {
    signedInAs('Administrator')
    const locked = { ...adminFestival, datesLocked: true }
    getAdminDashboard.mockResolvedValue({ data: { festival: locked, accounts, events } })
    submitFestivalUpdate.mockResolvedValue({ data: { message: 'Festival saved.', festival: { ...locked, title: 'New title' } } })
    await renderAt('/admin', 'Admin Dashboard')
    expect(await screen.findByText('Locked')).toBeTruthy()
    expect(screen.getByLabelText('First Date').hasAttribute('readonly')).toBe(true)
    const title = screen.getByLabelText('Festival Title')
    await userEvent.clear(title)
    await userEvent.type(title, 'New title')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(submitFestivalUpdate).toHaveBeenCalledWith({ title: 'New title' })
  })
})
