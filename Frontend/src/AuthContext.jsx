import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getErrorMessage, getMe, submitSignIn, submitSignOut } from './api.jsx'

// Where each role lands after Sign In. Judges have no dashboard: Home shows their identity.
export const HOME_BY_ROLE = {
  Participant: '/participant',
  Organizer: '/organizer',
  Administrator: '/admin',
  Judge: '/',
}

const AuthContext = createContext(null)

// Holds the signed-in account. On every page load (including refresh) it asks the server
// who is signed in, so the role always comes from the server, never from the browser.
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, message: '' })

  const refresh = useCallback(async () => {
    try {
      const response = await getMe()
      setState({ status: 'ready', user: response.data.user, message: '' })
    } catch (error) {
      if (error.response?.status === 401) {
        setState({ status: 'ready', user: null, message: '' })
      } else {
        setState({ status: 'error', user: null, message: getErrorMessage(error, 'Could not reach the server.') })
      }
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  // If any request reports 401, the session has ended (expired or signed out elsewhere):
  // forget the account so restricted views close immediately.
  useEffect(() => {
    const id = api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          setState((current) => (current.user ? { status: 'ready', user: null, message: '' } : current))
        }
        return Promise.reject(error)
      },
    )
    return () => api.interceptors.response.eject(id)
  }, [])

  const signIn = useCallback(async (credentials) => {
    const response = await submitSignIn(credentials)
    setState({ status: 'ready', user: response.data.user, message: '' })
    return response.data.user
  }, [])

  // signedOut marks a deliberate Sign Out: restricted pages then redirect to Sign In
  // without a return path, so the next account never lands on the previous one's page.
  const signOut = useCallback(async () => {
    try {
      await submitSignOut()
    } finally {
      setState({ status: 'ready', user: null, message: '', signedOut: true })
    }
  }, [])

  const updateUser = useCallback((user) => {
    setState({ status: 'ready', user, message: '' })
  }, [])

  const value = useMemo(
    () => ({ ...state, refresh, signIn, signOut, updateUser }),
    [state, refresh, signIn, signOut, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return context
}
