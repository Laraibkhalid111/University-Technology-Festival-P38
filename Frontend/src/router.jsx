import { createBrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import ProtectedRoute from './ProtectedRoute.jsx'
import Home from './Home.jsx'
import Events from './Events.jsx'
import EventDetails from './EventDetails.jsx'
import SignIn from './SignIn.jsx'
import Register from './Register.jsx'
import ParticipantDashboard from './ParticipantDashboard.jsx'
import MyProfile from './MyProfile.jsx'
import OrganizerDashboard from './OrganizerDashboard.jsx'
import ManageEvents from './ManageEvents.jsx'
import AdminDashboard from './AdminDashboard.jsx'
import Users from './Users.jsx'
import NotFound from './NotFound.jsx'

const only = (roles, element) => <ProtectedRoute roles={roles}>{element}</ProtectedRoute>

// The 11 P38 views, each directly reachable by URL so refresh keeps the current view.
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
      { path: 'organizer', element: only(['Organizer'], <OrganizerDashboard />) },
      { path: 'organizer/events', element: only(['Organizer'], <ManageEvents />) },
      { path: 'admin', element: only(['Administrator'], <AdminDashboard />) },
      { path: 'admin/users', element: only(['Administrator'], <Users />) },
      { path: '*', element: <NotFound /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
