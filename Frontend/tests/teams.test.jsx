import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { api } from '../src/api.jsx'
import Teams from '../src/Teams.jsx'

it('loads participant history, accepts an invitation and refreshes the roster', async () => {
  const user = userEvent.setup()
  const data = { actor: 'me', open: [{ code: 'A', title: 'Build' }], teams: [], sent: [],
    notices: [], unread: 0, received: [{ _id: 'x', code: 'A', teamName: 'Orbit', minute: 10,
      sender: { email: 'a@example.com' }, recipient: { email: 'b@example.com' }, outcome: 'Pending' }] }
  vi.spyOn(api, 'get').mockResolvedValueOnce({ data }).mockResolvedValue({ data: {
    ...data, received: [{ ...data.received[0], outcome: 'Accepted' }],
    teams: [{ _id: 't', code: 'A', name: 'Orbit', status: 'Unregistered', pending: [],
      members: [{ _id: 'me', name: 'Pat' }, { _id: 'c', name: 'Jo' }], captain: 'c' }],
  } })
  const post = vi.spyOn(api, 'post').mockResolvedValue({})
  render(<Teams />)
  await user.click(await screen.findByRole('button', { name: 'Accept' }))
  expect(post).toHaveBeenCalledWith('/participant/teams/invitations/x/accept', undefined)
  expect(await screen.findByRole('button', { name: 'Leave team' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Invite' })).toBeNull()
  vi.restoreAllMocks()
})
