import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Test double for the server (tests only). The real catalog rules are tested against
// MongoDB in Backend/tests/integration/catalog.test.js.
vi.mock('../src/api.jsx', async (importOriginal) => ({
  ...(await importOriginal()),
  getMe: vi.fn(),
  getHome: vi.fn(),
  getEvents: vi.fn(),
  getEvent: vi.fn(),
  getParticipantDashboard: vi.fn(),
}))

import { getEvent, getEvents, getHome, getMe, getParticipantDashboard } from '../src/api.jsx'
import { routes } from '../src/router.jsx'

const minute = (text) => Date.UTC(...text.match(/\d+/g).map(Number).map((n, i) => (i === 1 ? n - 1 : n))) / 60000 - 300
const event = (code, title, overrides = {}) => ({
  code, title, format: 'Workshop', fee: 0, state: 'Open', organizer: 'Organizer Alpha',
  description: `${title} description.`, capacity: 22, entryUnit: 'attendees',
  openingTime: '2027-05-08T10:00', closingTime: '2027-05-11T12:00',
  openingMinute: minute('2027-05-08T10:00'), closingMinute: minute('2027-05-11T12:00'),
  ...overrides,
})
const festival = {
  title: 'University Technology Festival', profileId: 'P38', firstDate: '2027-05-20',
  days: ['2027-05-20', '2027-05-21', '2027-05-22'], clock: '2027-05-10T12:00', clockMinute: minute('2027-05-10T12:00'),
}
const page = (items, total = items.length, number = 1) => ({ data: { items, total, page: number, pageSize: 6, clockMinute: festival.clockMinute } })
const six = ['A10', 'A2', 'C1', 'B1', 'D1', 'E1'].map((code) => event(code, `Event ${code}`))

function renderAt(path) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(() => {
  vi.clearAllMocks()
  getMe.mockRejectedValue({ response: { status: 401, data: { message: 'Please sign in to continue.' } } })
})

describe('Events', () => {
  it('shows the count, six linked results with every required field, and pages', async () => {
    getEvents.mockResolvedValueOnce(page(six, 7)).mockResolvedValueOnce(page([event('F1', 'Cloud Lab', { state: 'Upcoming', fee: 1500 })], 7, 2))
    const router = renderAt('/events')
    expect(await screen.findByRole('heading', { level: 1, name: 'Events' })).toBeTruthy()
    expect(await screen.findByText('7')).toBeTruthy()
    expect(screen.getByText('matching events')).toBeTruthy()
    const cards = screen.getAllByRole('article')
    expect(cards).toHaveLength(6)
    const first = within(cards[0])
    expect(first.getByText('A10')).toBeTruthy()
    expect(first.getByRole('link', { name: 'Event A10' }).getAttribute('href')).toBe('/events/A10')
    expect(first.getByText('Workshop')).toBeTruthy()
    expect(first.getByText('PKR 0')).toBeTruthy()
    expect(first.getByText('Tue 11 May 2027, 12:00 PKT')).toBeTruthy()
    expect(first.getByText('Open')).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: /Next/ }))
    await screen.findByRole('link', { name: 'Cloud Lab' })
    expect(router.state.location.search).toBe('?page=2')
    expect(getEvents).toHaveBeenLastCalledWith({ q: '', format: '', state: '', sort: '', page: 2 }, expect.anything())
  })

  it('keeps the page number with the cards it describes until the next page arrives', async () => {
    let deliver
    getEvents.mockResolvedValueOnce(page(six, 7))
      .mockImplementationOnce(() => new Promise((resolve) => { deliver = resolve }))
    renderAt('/events')
    await screen.findByRole('link', { name: 'Event A10' })
    expect(screen.getByText('Page 1 of 2')).toBeTruthy()
    expect(screen.getByText('1 / 2')).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: /Next/ }))
    await waitFor(() => expect(getEvents).toHaveBeenCalledTimes(2))
    // Page 2 is requested but not yet delivered: page 1's cards and number stay together.
    expect(screen.getByRole('link', { name: 'Event A10' })).toBeTruthy()
    expect(screen.getByText('Page 1 of 2')).toBeTruthy()
    expect(screen.getByText('1 / 2')).toBeTruthy()

    deliver(page([event('F1', 'Cloud Lab')], 7, 2))
    await screen.findByRole('link', { name: 'Cloud Lab' })
    expect(screen.queryByRole('link', { name: 'Event A10' })).toBeNull()
    expect(screen.getByText('Page 2 of 2')).toBeTruthy()
    expect(screen.getByText('2 / 2')).toBeTruthy()
  })

  it('uses the P38 labels, resets to page one on any change and clears filters', async () => {
    getEvents.mockResolvedValue(page(six, 7))
    const router = renderAt('/events?page=2')
    await screen.findAllByRole('article')
    for (const label of ['Search', 'Format', 'State', 'Sort']) expect(screen.getByLabelText(label)).toBeTruthy()

    await userEvent.selectOptions(screen.getByLabelText('Format'), 'Workshop')
    expect(router.state.location.search).toBe('?format=Workshop')
    await userEvent.selectOptions(screen.getByLabelText('State'), 'Open')
    await userEvent.selectOptions(screen.getByLabelText('Sort'), 'fee-desc')
    expect(new URLSearchParams(router.state.location.search).get('page')).toBeNull()

    await userEvent.type(screen.getByLabelText('Search'), '  LaB  ')
    await waitFor(() => expect(new URLSearchParams(router.state.location.search).get('q')).toBe('  LaB  '))
    await waitFor(() => expect(getEvents).toHaveBeenLastCalledWith(
      { q: '  LaB  ', format: 'Workshop', state: 'Open', sort: 'fee-desc', page: 1 }, expect.anything()))

    await userEvent.click(screen.getByRole('button', { name: 'Clear Filters' }))
    expect(router.state.location.search).toBe('')
    expect(screen.getByLabelText('Search').value).toBe('')
    expect(screen.getByLabelText('Format').value).toBe('')
    await waitFor(() => expect(getEvents).toHaveBeenLastCalledWith({ q: '', format: '', state: '', sort: '', page: 1 }, expect.anything()))
  })

  it('keeps search text typed just before a filter change, and keeps the filter', async () => {
    getEvents.mockResolvedValue(page(six, 7))
    const router = renderAt('/events')
    await screen.findAllByRole('article')
    const box = screen.getByLabelText('Search')
    await userEvent.type(box, 'lab', { delay: null })
    await userEvent.selectOptions(screen.getByLabelText('Format'), 'Workshop')
    await new Promise((resolve) => setTimeout(resolve, 450))
    const search = new URLSearchParams(router.state.location.search)
    expect([search.get('q'), search.get('format')]).toEqual(['lab', 'Workshop'])
    await waitFor(() => expect(getEvents).toHaveBeenLastCalledWith({ q: 'lab', format: 'Workshop', state: '', sort: '', page: 1 }, expect.anything()))
  })

  it('restores options from the address after refresh', async () => {
    getEvents.mockResolvedValue(page([], 0))
    renderAt('/events?q=robot&format=Competition&state=Closed&sort=closing-asc&page=3')
    await screen.findByText('No events match')
    expect(getEvents).toHaveBeenCalledWith({ q: 'robot', format: 'Competition', state: 'Closed', sort: 'closing-asc', page: 3 }, expect.anything())
    expect(screen.getByLabelText('Search').value).toBe('robot')
    expect(screen.getByLabelText('Sort').value).toBe('closing-asc')
  })

  it('shows count 0 and an empty state with Clear Filters', async () => {
    getEvents.mockResolvedValue(page([], 0))
    renderAt('/events?q=zzz')
    expect(await screen.findByText('No events match')).toBeTruthy()
    expect(screen.getByText('0')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Clear Filters' })).toHaveLength(2)
  })

  it('shows the server reason when loading fails', async () => {
    getEvents.mockRejectedValue({ response: { status: 400, data: { message: 'Page must be a whole number of at least 1.' } } })
    renderAt('/events')
    expect((await screen.findByRole('alert')).textContent).toContain('Page must be a whole number of at least 1.')
  })
})

describe('Event Details', () => {
  it('shows every public field, the organizer and the state, with correct units', async () => {
    getEvent.mockResolvedValue({ data: { event: event('B1', 'Robot Race', { format: 'Competition', capacity: 10, entryUnit: 'teams', fee: 7000, state: 'Closed', organizer: 'Organizer Beta' }), clockMinute: festival.clockMinute } })
    renderAt('/events/B1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Event Details' })).toBeTruthy()
    const facts = within(await screen.findByRole('complementary', { name: 'Registration' }))
    expect(facts.getByText('10 teams')).toBeTruthy()
    expect(facts.getByText('PKR 7,000 per entry')).toBeTruthy()
    expect(facts.getByText('Organizer Beta')).toBeTruthy()
    expect(facts.getByText('Closed')).toBeTruthy()
    expect(facts.getByText('Sat 8 May 2027, 10:00 PKT')).toBeTruthy()
    expect(screen.getByText('Robot Race description.')).toBeTruthy()
    expect(getEvent).toHaveBeenCalledWith('B1')
  })

  it('reports a draft or unknown code as not found', async () => {
    getEvent.mockRejectedValue({ response: { status: 404, data: { message: 'Event A3 was not found.' } } })
    renderAt('/events/A3')
    expect(await screen.findByText('Event not found')).toBeTruthy()
    expect(screen.getByText(/Event A3 was not found\./)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Browse Events' }).getAttribute('href')).toBe('/events')
  })
})

describe('Home deadlines', () => {
  it('shows the published total and links each deadline to Event Details', async () => {
    getHome.mockResolvedValue({ data: { festival, publishedTotal: 7, deadlines: [event('D1', 'Design Lab', { state: 'Upcoming' }), event('A10', 'Circuit Lab'), event('A2', 'Sensor Lab')] } })
    renderAt('/')
    const list = within((await screen.findByRole('heading', { name: 'Next registration deadlines' })).closest('section'))
    expect(list.getAllByRole('article').map((card) => within(card).getByRole('link').getAttribute('href'))).toEqual(['/events/D1', '/events/A10', '/events/A2'])
    expect(screen.getByText('7')).toBeTruthy()
  })

  it('shows an empty state when no deadline is left', async () => {
    getHome.mockResolvedValue({ data: { festival, publishedTotal: 7, deadlines: [] } })
    renderAt('/')
    expect(await screen.findByText('No upcoming deadlines')).toBeTruthy()
  })
})

describe('Participant Dashboard', () => {
  it('shows personal details, the clock and Open events with links, and My Profile', async () => {
    const user = { name: 'Sara', email: 'sara@x.com', role: 'Participant', university: 'COMSATS', division: 'B' }
    getMe.mockResolvedValue({ data: { user } })
    getParticipantDashboard.mockResolvedValue({ data: { user, festival, openEvents: [event('A10', 'Circuit Lab'), event('A2', 'Sensor Lab')] } })
    renderAt('/participant')
    expect(await screen.findByText('COMSATS')).toBeTruthy()
    expect(screen.getByText('sara@x.com')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Festival Clock' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Circuit Lab' }).getAttribute('href')).toBe('/events/A10')
    expect(screen.getByRole('link', { name: 'Sensor Lab' })).toBeTruthy()
    expect(within(screen.getByRole('main')).getByRole('link', { name: /My Profile/ }).getAttribute('href')).toBe('/participant/profile')
  })
})
