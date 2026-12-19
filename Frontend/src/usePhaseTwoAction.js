import { useState } from 'react'
import { getErrorMessage } from './api.jsx'
import { useIdempotentWrite } from './useIdempotentWrite.js'

export function usePhaseTwoAction() {
  const send = useIdempotentWrite()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function run(method, path, body, onSaved) {
    setBusy(true)
    setMessage('')
    try {
      const { data } = await send(method, path, body)
      onSaved(data)
    } catch (error) {
      setMessage(getErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  return { busy, message, run }
}
