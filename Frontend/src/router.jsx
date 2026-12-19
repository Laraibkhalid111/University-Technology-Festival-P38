import { lazy } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import ProtectedRoute from './ProtectedRoute.jsx'
import Home from './Home.jsx'
import NotFound from './NotFound.jsx'

// Every view except Home loads its own code on demand, which keeps the first download
// small. The forms libraries, for example, load only with the views that use them.
const Events = lazy(() => import('./Events.jsx'))
const EventDetails = lazy(() => import('./EventDetails.jsx'))
const SignIn = lazy(() => import('./SignIn.jsx'))
const Register = lazy(() => import('./Register.jsx'))
const ParticipantDashboard = lazy(() => import('./ParticipantDashboard.jsx'))
const MyProfile = lazy(() => import('./MyProfile.jsx'))
const Teams = lazy(() => import('./Teams.jsx'))
const Entries = lazy(() => import('./Entries.jsx'))
const Notices = lazy(() => import('./Notices.jsx'))
const OrganizerDashboard = lazy(() => import('./OrganizerDashboard.jsx'))
const ManageEvents = lazy(() => import('./ManageEvents.jsx'))
const AdminDashboard = lazy(() => import('./AdminDashboard.jsx'))
const Users = lazy(() => import('./Users.jsx'))

const only = (roles, element) => <ProtectedRoute roles={roles}>{element}</ProtectedRoute>

// Each view is directly reachable by URL so refresh keeps the current view.
// Restricted views are guarded here for navigation; the server enforces every request.
export const routes = [
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <Home /> },
      { path: 'events', element: <Events /> },
      { path: 'events/:code', element: <EventDetails /> },
      { path: 'sign-in', element: <SignIn /> },
      { path: 'register', element: <Register /> },
      { path: 'participant', element: only(['Participant'], <ParticipantDashboard />) },
      { path: 'participant/profile', element: only(['Participant'], <MyProfile />) },
      { path: 'participant/teams', element: only(['Participant'], <Teams />) },
      { path: 'participant/entries', element: only(['Participant'], <Entries />) },
      { path: 'participant/notices', element: only(['Participant'], <Notices />) },
      { path: 'organizer/events/:code/entries', element: only(['Organizer'], <Entries organizer />) },
      { path: 'organizer', element: only(['Organizer'], <OrganizerDashboard />) },
      { path: 'organizer/events', element: only(['Organizer'], <ManageEvents />) },
      { path: 'admin', element: only(['Administrator'], <AdminDashboard />) },
      { path: 'admin/users', element: only(['Administrator'], <Users />) },
      { path: '*', element: <NotFound /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
