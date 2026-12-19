import { useRef } from 'react'
import { api } from './api.jsx'

// If a reply is lost, resubmitting the same form in this view reuses the key.
export function useIdempotentWrite() {
  const pending = useRef(new Map())
  return async (method, path, body) => {
    const request = JSON.stringify([method, path, body])
    const key = pending.current.get(request) ?? crypto.randomUUID()
    pending.current.set(request, key)
    try {
      const result = await api[method](path, body, { headers: { 'Idempotency-Key': key } })
      pending.current.delete(request)
      return result
    } catch (error) {
      if (error.response?.status >= 400 && error.response.status < 500) pending.current.delete(request)
      throw error
    }
  }
}
