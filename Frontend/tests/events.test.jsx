import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Test double for the server (tests only).
vi.mock('../src/api.jsx', async (importOriginal) => ({
  ...(await importOriginal()),
  getMe: vi.fn(),
  getOrganizerDashboard: vi.fn(),
  getOrganizerEvents: vi.fn(),
  getOrganizerEvent: vi.fn(),
  submitCreateEvent: vi.fn(),
  submitUpdateEvent: vi.fn(),
  submitPublishEvent: vi.fn(),
  submitUnpublishEvent: vi.fn(),
  getAdminDashboard: vi.fn(),
  getAdminEvents: vi.fn(),
  getAdminEvent: vi.fn(),
  submitSignIn: vi.fn(),
  submitSignOut: vi.fn(),
}))

import {
  getAdminDashboard, getAdminEvent, getAdminEvents, getMe, getOrganizerDashboard, getOrganizerEvent,
  getOrganizerEvents, submitCreateEvent, submitPublishEvent, submitSignIn, submitSignOut, submitUnpublishEvent,
  submitUpdateEvent,
} from '../src/api.jsx'
import { routes } from '../src/router.jsx'

const minute = (text) => {
  const [d, t] = text.split('T')
  const [y, m, day] = d.split('-').map(Number)
  const [h, min] = t.split(':').map(Number)
  return Date.UTC(y, m - 1, day, h - 5, min) / 60000
}
const festival = {
  title: 'University Technology Festival', profileId: 'P38', firstDate: '2027-05-20',
  days: ['2027-05-20', '2027-05-21', '2027-05-22'], clock: '2027-05-01T09:00', clockMinute: minute('2027-05-01T09:00'),
}
const makeEvent = (overrides = {}) => {
  const e = {
    code: 'A10', title: 'Robotics Lab', description: 'Hands-on robotics.', format: 'Workshop', capacity: 20,
    entryUnit: 'attendees', fee: 500, openingTime: '2027-05-05T10:00', closingTime: '2027-05-10T12:00',
    published: false, state: 'Draft', ...overrides,
  }
  return { ...e, openingMinute: minute(e.openingTime), closingMinute: minute(e.closingTime) }
}
const counts = { Draft: 2, Upcoming: 1, Open: 3, Closed: 0, total: 6 }
const users = {
  Organizer: { name: 'Omar', email: 'omar@x.com', role: 'Organizer' },
  Administrator: { name: 'Ada', email: 'ada@x.com', role: 'Administrator' },
}
const serverError = (status, message, fieldErrors) => ({ response: { status, data: { message, fieldErrors } } })

async function renderAt(path, heading, role = 'Organizer') {
  getMe.mockResolvedValue({ data: { user: users[role] } })
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  await screen.findByRole('heading', { level: 1, name: heading })
  return router
}

const statValue = (region, label) => within(region).getByText(label).closest('.stat').querySelector('dd').textContent

beforeEach(() => {
  vi.clearAllMocks()
  getOrganizerEvents.mockResolvedValue({ data: { festival, items: [makeEvent()], total: 1 } })
})

describe('Organizer Dashboard', () => {
  it('shows the stored clock and owned counts by state with a link to Manage Events', async () => {
    getOrganizerDashboard.mockResolvedValue({ data: { festival, events: counts } })
    await renderAt('/organizer', 'Organizer Dashboard')
    expect(await screen.findByRole('region', { name: 'Festival Clock' })).toBeTruthy()
    const totals = screen.getByRole('region', { name: 'Your events by state' })
    expect([statValue(totals, 'Draft'), statValue(totals, 'Upcoming'), statValue(totals, 'Open'), statValue(totals, 'Closed'), statValue(totals, 'Total')])
      .toEqual(['2', '1', '3', '0', '6'])
    expect(within(totals).getByRole('link', { name: 'Manage Events' }).getAttribute('href')).toBe('/organizer/events')
  })
})

describe('Manage Events', () => {
  it('lists owned events by code with state, and searches title or code through the URL', async () => {
    const router = await renderAt('/organizer/events', 'Manage Events')
    expect(await screen.findByText('1 event found')).toBeTruthy()
    const row = screen.getByRole('link', { name: 'Open A10, Robotics Lab' }).closest('tr')
    expect(within(row).getByText('Draft')).toBeTruthy()
    expect(within(row).getByText('Wed 5 May 2027, 10:00')).toBeTruthy()

    getOrganizerEvents.mockResolvedValue({ data: { festival, items: [], total: 0 } })
    await userEvent.type(screen.getByLabelText('Search'), 'zz')
    expect(await screen.findByText('None of your events match your search.')).toBeTruthy()
    expect(getOrganizerEvents).toHaveBeenLastCalledWith({ q: 'zz' }, expect.anything())
    expect(router.state.location.search).toBe('?q=zz')
  })

  it('Create Event validates in the browser and sends numbers to the server', async () => {
    submitCreateEvent.mockResolvedValue({ data: { message: 'Event B7 created as a draft.', event: makeEvent({ code: 'B7' }) } })
    getOrganizerEvent.mockResolvedValue({ data: { festival, event: makeEvent({ code: 'B7' }) } })
    await renderAt('/organizer/events', 'Manage Events')
    await userEvent.click(await screen.findByRole('button', { name: 'Create Event' }))
    const form = screen.getByRole('region', { name: 'Create Event' })
    await userEvent.click(within(form).getByRole('button', { name: 'Create Event' }))
    expect(await within(form).findByText('Code is required.')).toBeTruthy()
    expect(within(form).getByText('Title is required.')).toBeTruthy()
    expect(submitCreateEvent).not.toHaveBeenCalled()

    const field = (label) => within(form).getByLabelText(label)
    await userEvent.type(field('Code'), 'b7')
    await userEvent.type(field('Title'), 'Web Sprint')
    await userEvent.type(field('Description'), 'Build a site.')
    await userEvent.selectOptions(field('Format'), 'Competition')
    await userEvent.type(field('Capacity'), '23')
    await userEvent.type(field('Entry Fee'), '7000')
    fireEvent.change(field('Opening Time'), { target: { value: '2027-05-06T10:00' } })
    fireEvent.change(field('Closing Time'), { target: { value: '2027-05-20T00:00' } })
    await userEvent.click(within(form).getByRole('button', { name: 'Create Event' }))
    expect(await within(form).findByText('Code may contain only uppercase English letters (A–Z) and digits (0–9).')).toBeTruthy()
    expect(within(form).getByText('Capacity must be from 1 to 22 entries.')).toBeTruthy()
    expect(within(form).getByText('Closing Time must be before 00:00 on 2027-05-20, the first festival date.')).toBeTruthy()
    expect(within(form).getByText('Whole entries from 1 to 22 (teams).')).toBeTruthy()

    await userEvent.clear(field('Code'))
    await userEvent.type(field('Code'), 'B7')
    await userEvent.clear(field('Capacity'))
    await userEvent.type(field('Capacity'), '22')
    fireEvent.change(field('Closing Time'), { target: { value: '2027-05-19T23:59' } })
    await userEvent.click(within(form).getByRole('button', { name: 'Create Event' }))
    expect(submitCreateEvent).toHaveBeenCalledWith({
      code: 'B7', title: 'Web Sprint', description: 'Build a site.', format: 'Competition', capacity: 22, fee: 7000,
      openingTime: '2027-05-06T10:00', closingTime: '2027-05-19T23:59',
    })
    expect(await screen.findByText('Event B7 created as a draft.')).toBeTruthy()
    expect(await screen.findByRole('heading', { name: /B7/, level: 2 })).toBeTruthy()
  })

  it('keeps entered values and shows the server reason when creation is rejected', async () => {
    submitCreateEvent.mockRejectedValue(serverError(409, 'The code A10 is already in use. Choose another code.', { code: 'This code is already in use.' }))
    await renderAt('/organizer/events?create=1', 'Manage Events')
    const form = await screen.findByRole('region', { name: 'Create Event' })
    const field = (label) => within(form).getByLabelText(label)
    await userEvent.type(field('Code'), 'A10')
    await userEvent.type(field('Title'), 'Again')
    await userEvent.type(field('Description'), 'Dup.')
    await userEvent.selectOptions(field('Format'), 'Workshop')
    await userEvent.type(field('Capacity'), '5')
    await userEvent.type(field('Entry Fee'), '0')
    fireEvent.change(field('Opening Time'), { target: { value: '2027-05-06T10:00' } })
    fireEvent.change(field('Closing Time'), { target: { value: '2027-05-07T10:00' } })
    await userEvent.click(within(form).getByRole('button', { name: 'Create Event' }))
    expect((await within(form).findByRole('alert')).textContent).toContain('already in use')
    expect(within(form).getByText('This code is already in use.')).toBeTruthy()
    expect(field('Title').value).toBe('Again')
  })

  it('Save sends only changed fields; Publish shows the result', async () => {
    getOrganizerEvent.mockResolvedValue({ data: { festival, event: makeEvent() } })
    submitUpdateEvent.mockResolvedValue({ data: { message: 'Event A10 saved.', event: makeEvent({ capacity: 22 }) } })
    submitPublishEvent.mockResolvedValue({ data: { message: 'Event A10 published.', event: makeEvent({ capacity: 22, published: true, state: 'Upcoming' }) } })
    await renderAt('/organizer/events?event=A10', 'Manage Events')
    const panel = await screen.findByRole('region', { name: /A10/ })
    expect(within(panel).getByLabelText('Code').hasAttribute('readonly')).toBe(true)

    await userEvent.click(within(panel).getByRole('button', { name: 'Save' }))
    expect(await within(panel).findByText('There are no changes to save.')).toBeTruthy()
    expect(submitUpdateEvent).not.toHaveBeenCalled()

    const capacity = within(panel).getByLabelText('Capacity')
    await userEvent.clear(capacity)
    await userEvent.type(capacity, '22')
    await userEvent.click(within(panel).getByRole('button', { name: 'Save' }))
    expect(submitUpdateEvent).toHaveBeenCalledWith('A10', { capacity: 22 })
    expect(await within(panel).findByText('Event A10 saved.')).toBeTruthy()

    await userEvent.click(within(panel).getByRole('button', { name: 'Publish' }))
    expect(submitPublishEvent).toHaveBeenCalledWith('A10')
    expect(await within(panel).findByText('Event A10 published.')).toBeTruthy()
    expect(within(panel).getByText('Upcoming')).toBeTruthy()
    expect(within(panel).getByRole('button', { name: 'Unpublish' })).toBeTruthy()
  })

  it('shows the server reason when Publish is rejected by the workshop rule', async () => {
    getOrganizerEvent.mockResolvedValue({ data: { festival, event: makeEvent() } })
    const reason = 'At most two of your published workshops may be open for registration at any one instant. From 2027-05-05 10:00 PKT, A10, W1, W2 would all be open.'
    submitPublishEvent.mockRejectedValue(serverError(409, reason))
    await renderAt('/organizer/events?event=A10', 'Manage Events')
    const panel = await screen.findByRole('region', { name: /A10/ })
    await userEvent.click(within(panel).getByRole('button', { name: 'Publish' }))
    expect((await within(panel).findByRole('alert')).textContent).toBe(reason)
    expect(within(panel).getByText('Draft')).toBeTruthy()
  })

  it('Unpublish returns an Upcoming event to Draft', async () => {
    getOrganizerEvent.mockResolvedValue({ data: { festival, event: makeEvent({ published: true, state: 'Upcoming' }) } })
    submitUnpublishEvent.mockResolvedValue({ data: { message: 'Event A10 unpublished and returned to Draft.', event: makeEvent() } })
    await renderAt('/organizer/events?event=A10', 'Manage Events')
    const panel = await screen.findByRole('region', { name: /A10/ })
    await userEvent.click(within(panel).getByRole('button', { name: 'Unpublish' }))
    expect(submitUnpublishEvent).toHaveBeenCalledWith('A10')
    expect(await within(panel).findByText('Event A10 unpublished and returned to Draft.')).toBeTruthy()
    expect(within(panel).getByRole('button', { name: 'Publish' })).toBeTruthy()
  })

  it('after opening, only Title and Description stay editable and publication controls are gone', async () => {
    getOrganizerEvent.mockResolvedValue({ data: { festival, event: makeEvent({ published: true, state: 'Open' }) } })
    submitUpdateEvent.mockResolvedValue({ data: { message: 'Event A10 saved.', event: makeEvent({ published: true, state: 'Open', title: 'Lab 2' }) } })
    await renderAt('/organizer/events?event=A10', 'Manage Events')
    const panel = await screen.findByRole('region', { name: /A10/ })
    expect(within(panel).getByText('This event has opened. Only Title and Description can change.')).toBeTruthy()
    for (const label of ['Code', 'Format', 'Capacity', 'Entry Fee', 'Opening Time', 'Closing Time']) {
      expect(within(panel).getByLabelText(label).hasAttribute('readonly')).toBe(true)
    }
    for (const label of ['Title', 'Description']) expect(within(panel).getByLabelText(label).hasAttribute('readonly')).toBe(false)
    expect(within(panel).queryByRole('button', { name: 'Publish' })).toBeNull()
    expect(within(panel).queryByRole('button', { name: 'Unpublish' })).toBeNull()
    const title = within(panel).getByLabelText('Title')
    await userEvent.clear(title)
    await userEvent.type(title, 'Lab 2')
    await userEvent.click(within(panel).getByRole('button', { name: 'Save' }))
    expect(submitUpdateEvent).toHaveBeenCalledWith('A10', { title: 'Lab 2' })
  })

  it('explains that a draft past its opening must be rescheduled to publish', async () => {
    getOrganizerEvent.mockResolvedValue({ data: { festival: { ...festival, clockMinute: minute('2027-05-06T00:00') }, event: makeEvent() } })
    await renderAt('/organizer/events?event=A10', 'Manage Events')
    const panel = await screen.findByRole('region', { name: /A10/ })
    expect(within(panel).getByText(/Reschedule it to a later Opening Time/)).toBeTruthy()
    expect(within(panel).queryByRole('button', { name: 'Publish' })).toBeNull()
  })

  it('reports a hidden or missing event', async () => {
    getOrganizerEvent.mockRejectedValue(serverError(404, 'Event Z9 was not found among your events.'))
    await renderAt('/organizer/events?event=Z9', 'Manage Events')
    expect((await screen.findByRole('alert')).textContent).toContain('Event Z9 was not found among your events.')
  })
})

describe('Admin Dashboard events', () => {
  it('shows festival-wide totals by state and read-only inspection including drafts', async () => {
    getAdminDashboard.mockResolvedValue({
      data: { festival: { ...festival, datesLocked: true }, accounts: { Participant: 1, Organizer: 2, Judge: 0, Administrator: 1, total: 4 }, events: counts },
    })
    getAdminEvents.mockResolvedValue({ data: { items: [{ ...makeEvent(), organizer: 'Omar' }, { ...makeEvent({ code: 'B1', published: true, state: 'Open' }), organizer: 'Bushra' }], total: 2 } })
    getAdminEvent.mockResolvedValue({ data: { event: { ...makeEvent(), organizer: 'Omar' } } })
    await renderAt('/admin', 'Admin Dashboard', 'Administrator')

    const totals = await screen.findByRole('region', { name: 'Events by state' })
    expect(statValue(totals, 'Draft')).toBe('2')
    expect(statValue(totals, 'Total')).toBe('6')
    expect(screen.getByText('Locked')).toBeTruthy()

    const inspection = screen.getByRole('region', { name: 'Event inspection' })
    expect(await within(inspection).findByText('2 events found')).toBeTruthy()
    await userEvent.click(within(inspection).getByRole('button', { name: 'Inspect A10, Robotics Lab' }))
    expect(getAdminEvent).toHaveBeenCalledWith('A10')
    expect(await within(inspection).findByText('Hands-on robotics.')).toBeTruthy()
    expect(within(inspection).getByText('PKR 500')).toBeTruthy()
    expect(within(inspection).queryByRole('button', { name: 'Save' })).toBeNull()
    expect(within(inspection).queryByRole('button', { name: 'Publish' })).toBeNull()

    await userEvent.selectOptions(within(inspection).getByLabelText('State'), 'Draft')
    expect(getAdminEvents).toHaveBeenLastCalledWith({ q: '', state: 'Draft' }, expect.anything())
  })
})

describe('Sign Out from an event page', () => {
  it('does not send the next account to the previous account\'s page', async () => {
    getOrganizerEvent.mockResolvedValue({ data: { festival, event: makeEvent() } })
    getOrganizerDashboard.mockResolvedValue({ data: { festival, events: counts } })
    submitSignOut.mockResolvedValue({ data: {} })
    const router = await renderAt('/organizer/events?event=A10', 'Manage Events')
    await screen.findByRole('region', { name: /A10/ })
    await userEvent.click(screen.getByRole('button', { name: 'Sign Out' }))
    await screen.findByRole('heading', { level: 1, name: 'Sign In' })

    submitSignIn.mockResolvedValue({ data: { user: { name: 'Bushra', email: 'bushra@x.com', role: 'Organizer' } } })
    await userEvent.type(screen.getByLabelText('Email'), 'bushra@x.com')
    await userEvent.type(screen.getByLabelText('Password'), 'pw')
    await userEvent.click(screen.getByRole('button', { name: 'Sign In' }))
    await screen.findByRole('heading', { level: 1, name: 'Organizer Dashboard' })
    expect(router.state.location.pathname).toBe('/organizer')
    expect(router.state.location.search).toBe('')
  })
})
