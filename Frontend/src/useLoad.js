import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from './api.jsx'

// Loads data from one API function and exposes { data, error, loading, reload, setData }.
// Stale replies (after unmount or a newer reload) are ignored.
export function useLoad(loader, fallbackMessage) {
  const [state, setState] = useState({ data: null, error: '', loading: true })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setState((current) => ({ ...current, error: '', loading: true }))
    loader()
      .then((response) => {
        if (active) setState({ data: response.data, error: '', loading: false })
      })
      .catch((error) => {
        if (active) setState({ data: null, error: getErrorMessage(error, fallbackMessage), loading: false })
      })
    return () => {
      active = false
    }
  }, [loader, fallbackMessage, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  const setData = useCallback((update) => {
    setState((current) => ({ ...current, data: typeof update === 'function' ? update(current.data) : update }))
  }, [])

  return { ...state, reload, setData }
}
