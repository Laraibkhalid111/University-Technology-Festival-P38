import { describe, expect, it } from 'vitest'
import { api, getErrorMessage } from '../src/api.jsx'

describe('api instance', () => {
  it('calls same-origin /api by default', () => {
    expect(api.defaults.baseURL).toBe('/api')
  })

  it('sends credentials and the custom request header', () => {
    expect(api.defaults.withCredentials).toBe(true)
    expect(api.defaults.headers['X-Requested-With']).toBe('XMLHttpRequest')
  })
})

describe('getErrorMessage', () => {
  it('returns the reason sent by the server', () => {
    const error = { response: { data: { message: 'Event code already exists.' } } }
    expect(getErrorMessage(error)).toBe('Event code already exists.')
  })

  it('falls back when the server gave no reason', () => {
    expect(getErrorMessage(new Error('Network Error'), 'Could not reach the server.')).toBe(
      'Could not reach the server.',
    )
  })
})
