import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { api } from '../src/api.jsx'
import Entries from '../src/Entries.jsx'
import Teams from '../src/Teams.jsx'
import Notices from '../src/Notices.jsx'
import { formatEventTime } from '../src/time.js'

const members = [{ _id: 'a', name: 'Ali' }, { _id: 'b', name: 'Bo' }, { _id: 'c', name: 'Cam' }]
const team = { _id: 't', name: 'Orbit', code: 'T', status: 'Unregistered', captain: 'a', members, pending: [] }
const event = { code: 'T', title: 'Design', state: 'Open', status: 'Unregistered', format: 'Competition',
  capacity: 3, vacancies: 2, occupancy: 1, queueSize: 0, team }
const workshop = { ...event, code: 'W', format: 'Workshop', team: undefined }
const entry = { _id: 'original', members, code: 'T', teamName: 'Orbit', captain: 'a', status: 'Waiting', submittedMinute: 100 }
const invitation = { _id: 'i', code: 'T', teamName: 'Orbit', sender: { email: 'a@example.com' },
  recipient: { email: 'b@example.com' }, minute: 100, outcome: 'Pending' }
const notice = { _id: 'n', code: 'T', entry: 'original', minute: 150, action: 'Withdrawn', reason: 'Room changed' }
const roster = { actor: 'a', teams: [team], open: [event], sent: [], received: [], notices: [], unread: 0 }
const ledger = { actor: 'a', events: [event], remainingAllowance: 4, confirmations: [], history: [] }
const btn = name => screen.queryByRole('button', { name })
const click = async name => userEvent.click(await screen.findByRole('button', { name }))
let get, post, patch
beforeEach(() => {
  get = vi.spyOn(api, 'get')
  post = vi.spyOn(api, 'post').mockResolvedValue({ data: { code: 'T', status: 'Confirmed' } })
  patch = vi.spyOn(api, 'patch').mockResolvedValue({})
})
afterEach(() => vi.restoreAllMocks())
function show(component, data) {
  get.mockResolvedValue({ data })
  render(<MemoryRouter initialEntries={['/T']}><Routes><Route path="/:code" element={component} /></Routes></MemoryRouter>)
}
async function participant(changes = {}, overrides = {}) {
  show(<Entries />, { ...ledger, events: [{ ...event, ...changes }], ...overrides })
  await screen.findByText('Published events')
}
async function organizer(changes = {}) {
  show(<Entries organizer />, { ...event, entries: [entry], claims: [{ ...entry, blockers: [], division: 'C' }], ...changes })
  await screen.findByText(/Waiting claims/)
}
async function teams(changes = {}) {
  show(<Teams />, { ...roster, ...changes })
  await screen.findByText('My teams')
}

it('U01 sends individual workshop request without team', async () => {
  await participant(workshop); await click('Request place')
  expect(post).toHaveBeenCalledWith('/participant/events/W/entries', {}, expect.objectContaining({
    headers: { 'Idempotency-Key': expect.any(String) },
  }))
})
it('U02 sends only the eligible captain team identifier', async () => {
  await participant(); await click('Register team · Orbit')
  expect(post).toHaveBeenCalledWith('/participant/events/T/entries', { teamId: 't' }, expect.objectContaining({
    headers: { 'Idempotency-Key': expect.any(String) },
  }))
  expect((await screen.findByText('T · Confirmed')).getAttribute('role')).toBe('status')
})
it('U03 allows waiting with zero allowance and announces actual decision', async () => {
  post.mockResolvedValue({ data: { code: 'W', status: 'Waiting' } })
  await participant({ ...workshop, vacancies: 0 }, { remainingAllowance: 0 })
  await click('Join waiting list')
  await screen.findByText(/on the waiting list/)
})
it('U04 surfaces server allowance rejection and refreshes', async () => {
  post.mockRejectedValue({ response: { data: { message: 'Limit reached' } } })
  await participant(); await click('Register team · Orbit')
  expect((await screen.findByRole('alert')).textContent).toBe('Limit reached')
  await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
})
it('U05 links a teamless entrant to team formation', async () => {
  await participant({ team: null })
  expect(screen.getByRole('link', { name: 'Form or join a team' }).getAttribute('href')).toBe('/participant/teams')
})
it('U06 noncaptain cannot submit own team', async () => {
  await participant({}, { actor: 'b' })
  expect(btn(/Register team/)).toBeNull()
  screen.getByText(/Only the captain/)
})
it('U07 two accepted members are insufficient', async () => {
  await participant({ team: { ...team, members: members.slice(1) } })
  screen.getByText(/3–5 accepted/)
  expect(btn(/Register team/)).toBeNull()
})
it('U08 upcoming workshop cannot take requests', async () => {
  await participant({ ...workshop, state: 'Upcoming' })
  expect(btn('Request place')).toBeNull()
})
it('U09 waiting participant cannot submit again', async () => {
  await participant({ ...workshop, status: 'Waiting', vacancies: 0 })
  expect(btn('Join waiting list')).toBeNull()
})
it('U10 closed confirmation remains in summary but not withdrawable', async () => {
  const confirmed = { ...entry, status: 'Confirmed', confirmedMinute: 130 }
  await participant({ state: 'Closed' }, { confirmations: [confirmed], history: [confirmed], remainingAllowance: 3 })
  screen.getByText('3 of 4 confirmations remaining')
  expect(screen.getAllByText(formatEventTime(130) + ' PKT')).toHaveLength(2)
  expect(btn('Withdraw')).toBeNull()
})
it('U11 history shows former captain and roster rather than live team', async () => {
  await participant({ team: { ...team, members: members.slice(1), captain: 'b' } }, { history: [{ ...entry, status: 'Withdrawn' }] })
  screen.getByText('Ali (Captain), Bo, Cam')
  screen.getByText('original')
  screen.getByText(formatEventTime(100) + ' PKT')
  expect(btn('Withdraw')).toBeNull()
})
it('U12 waiting captain withdraws by original entry ID', async () => {
  await participant({ status: 'Waiting' }, { history: [entry] })
  await click('Withdraw')
  expect(post).toHaveBeenCalledWith('/entries/original/withdraw', {}, expect.objectContaining({
    headers: { 'Idempotency-Key': expect.any(String) },
  }))
})
it('U13 accepted member sees history without withdrawal authority', async () => {
  await participant({ status: 'Waiting' }, { history: [entry], actor: 'b' })
  screen.getByText('original')
  expect(btn('Withdraw')).toBeNull()
})
it('U14 empty participant snapshot has catalogue and confirmation guidance', async () => {
  await participant({}, { events: [] })
  screen.getByText('No published events yet.')
  screen.getByText('No confirmed entries yet.')
})
it('U15 retries an unavailable ledger without showing invented results', async () => {
  get.mockRejectedValueOnce(new Error())
  show(<Entries />, ledger)
  await click('Try again')
  await screen.findByText('Published events')
})
it('U16 pending request cannot be resubmitted', async () => {
  post.mockReturnValue(new Promise(() => {}))
  await participant(workshop); await click('Request place')
  expect(btn('Request place').disabled).toBe(true)
})
it('U17 owner reads capacity and every blocking member in API order', async () => {
  await organizer({ claims: [{ ...entry, blockers: members.slice(1), division: 'C' }] })
  screen.getByText('Bo, Cam')
  screen.getByText('C')
  expect(get).toHaveBeenCalledWith('/organizer/events/T/entries')
  expect(screen.getByText('Vacancies').nextSibling.textContent).toBe('2')
})
it('U18 empty owner reason blocks submission', async () => {
  await organizer(); await click('Withdraw')
  expect(post).not.toHaveBeenCalled()
  expect(screen.getByLabelText('Withdrawal reason').validity.valueMissing).toBe(true)
})
it('U19 owner submits withdrawal reason to correct record', async () => {
  await organizer()
  await userEvent.type(screen.getByLabelText('Withdrawal reason'), 'Room change')
  await click('Withdraw')
  expect(post).toHaveBeenCalledWith('/entries/original/withdraw', { reason: 'Room change' }, expect.objectContaining({
    headers: { 'Idempotency-Key': expect.any(String) },
  }))
})
it('U20 inaccessible owner report shows no controls or roster', async () => {
  get.mockRejectedValueOnce({ response: { data: { message: 'Not your event' } } })
  show(<Entries organizer />, {})
  await screen.findByText('Not your event')
  expect(btn('Withdraw')).toBeNull()
  expect(screen.queryByText(/Captain/)).toBeNull()
})
it('U21 owner queue retains server ordering and shows each waiting entry once', async () => {
  const second = { ...entry, _id: 'second', teamName: 'Later' }
  await organizer({ entries: [second, entry], claims: [entry, second].map(e => ({ ...e, blockers: [] })) })
  expect(screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual(['#1 · T · Orbit · Waiting', '#2 · T · Later · Waiting'])
})
it('U22 closed organizer view retains roster without reason form', async () => {
  await organizer({ state: 'Closed', claims: [], entries: [{ ...entry, status: 'Expired' }] })
  screen.getByText('Ali (Captain), Bo, Cam')
  expect(screen.queryByLabelText('Withdrawal reason')).toBeNull()
})
it('U23 create form excludes competitions already represented', async () => {
  await teams({ open: [event, { ...event, code: 'U' }] })
  expect(screen.getAllByRole('option').map(o => o.value)).toEqual(['U'])
  await userEvent.type(screen.getByLabelText('Team name'), 'Nova')
  await click('Create team')
  expect(post).toHaveBeenCalledWith('/participant/teams', { code: 'U', name: 'Nova' })
})
it('U24 captain invites by email on the selected team', async () => {
  await teams()
  await userEvent.type(screen.getByLabelText('Participant email'), 'p@example.com')
  await click('Invite')
  expect(post).toHaveBeenCalledWith('/participant/teams/t/invite', { email: 'p@example.com' })
})
it('U25 captain revokes an outstanding record by ID', async () => {
  await teams({ teams: [{ ...team, pending: [{ _id: 'i', recipient: { name: 'Dan' } }] }] })
  await click('Revoke')
  expect(post).toHaveBeenCalledWith('/participant/teams/invitations/i/revoke', undefined)
})
it('U26 leadership controls target another accepted member only', async () => {
  await teams()
  const actions = screen.getAllByRole('button', { name: 'Transfer captaincy' })
  expect(actions).toHaveLength(2)
  await userEvent.click(actions[1])
  expect(post).toHaveBeenCalledWith('/participant/teams/t/transfer', { member: 'c' })
})
it('U27 member can leave but cannot invite', async () => {
  await teams({ actor: 'c' })
  expect(btn('Invite')).toBeNull()
  await click('Leave team')
  expect(post).toHaveBeenCalledWith('/participant/teams/t/leave', undefined)
})
it('U28 waiting locks captain changes and invitation controls', async () => {
  await teams({ teams: [{ ...team, status: 'Waiting' }] })
  screen.getByText(/Roster locked/)
  expect(btn('Invite')).toBeNull()
  expect(btn('Transfer captaincy')).toBeNull()
})
it('U29 closed unlocked roster still prevents departure', async () => {
  await teams({ actor: 'b', open: [] })
  screen.getByText(/Registration closed/)
  expect(btn('Leave team')).toBeNull()
})
it('U30 sent invitations show parties but no recipient actions', async () => {
  await teams({ sent: [invitation] })
  screen.getByText('From a@example.com to b@example.com')
  expect(btn('Accept')).toBeNull()
  expect(btn('Decline')).toBeNull()
})
it('U31 recipient decline uses received invitation ID', async () => {
  await teams({ teams: [], received: [invitation] })
  await click('Decline')
  expect(post).toHaveBeenCalledWith('/participant/teams/invitations/i/decline', undefined)
})
it('U32 all resolved invitation outcomes retain times without active controls', async () => {
  await teams({ received: ['Accepted', 'Declined', 'Revoked', 'Expired'].map(outcome =>
    ({ ...invitation, _id: outcome, outcome, resolvedMinute: 120 })) })
  expect(screen.getAllByText(formatEventTime(120) + ' PKT')).toHaveLength(4)
  expect(btn('Accept')).toBeNull()
})
it('U33 notice identifies original entry, reason and date', async () => {
  show(<Notices />, { notices: [notice], unread: 1 })
  await screen.findByText('Withdrawal reason: Room changed')
  screen.getByText('original')
  screen.getByText(formatEventTime(150) + ' PKT')
})
it('U34 refreshes server count after marking read', async () => {
  get.mockResolvedValueOnce({ data: { notices: [notice], unread: 1 } })
  show(<Notices />, { notices: [{ ...notice, read: true }], unread: 0 })
  await click('Mark as read')
  await screen.findByText('(0 unread)')
  expect(patch).toHaveBeenCalledWith('/participant/teams/notices/n/read')
  expect(btn('Mark as read')).toBeNull()
})
it('U35 failed read preserves unread state', async () => {
  patch.mockRejectedValue({ response: { data: { message: 'Notice not found' } } })
  show(<Notices />, { notices: [notice], unread: 1 })
  await click('Mark as read')
  await screen.findByText('Notice not found')
  screen.getByText('(1 unread)')
})
it('U36 empty notification centre does not fabricate notices', async () => {
  show(<Notices />, { notices: [], unread: 0 })
  await screen.findByText('No notices yet.')
  expect(btn('Mark as read')).toBeNull()
})
