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
const Program = lazy(() => import('./Program.jsx'))
const Schedule = lazy(() => import('./Schedule.jsx'))
const Venues = lazy(() => import('./Venues.jsx'))
const SignIn = lazy(() => import('./SignIn.jsx'))
const Register = lazy(() => import('./Register.jsx'))
const ParticipantDashboard = lazy(() => import('./ParticipantDashboard.jsx'))
const MyProfile = lazy(() => import('./MyProfile.jsx'))
const Teams = lazy(() => import('./Teams.jsx'))
const Entries = lazy(() => import('./Entries.jsx'))
const Statement = lazy(() => import('./Statement.jsx'))
const Attendance = lazy(() => import('./Attendance.jsx'))
const FinanceAdmin = lazy(() => import('./FinanceAdmin.jsx'))
const JudgeDashboard = lazy(() => import('./JudgeDashboard.jsx'))
const Results = lazy(() => import('./Results.jsx'))
const ResultsIndex = lazy(() => import('./Results.jsx').then(m => ({ default: m.ResultsIndex })))
const MemberResults = lazy(() => import('./CompetitionActions.jsx').then(m => ({ default: m.MemberResults })))
const OrganizerResults = lazy(() => import('./CompetitionActions.jsx').then(m => ({ default: m.OrganizerResults })))
const AppealReview = lazy(() => import('./AppealReview.jsx'))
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
      { path: 'program', element: <Program /> },
      { path: 'results', element: <ResultsIndex /> },
      { path: 'results/:code', element: <Results /> },
      { path: 'judge', element: only(['Judge'], <JudgeDashboard />) },
      { path: 'participant/entries/:id/results', element: only(['Participant'], <MemberResults />) },
      { path: 'organizer/events/:code/results', element: only(['Organizer'], <OrganizerResults />) },
      { path: 'admin/appeals', element: only(['Administrator'], <AppealReview />) },
      { path: 'sign-in', element: <SignIn /> },
      { path: 'register', element: <Register /> },
      { path: 'participant', element: only(['Participant'], <ParticipantDashboard />) },
      { path: 'participant/profile', element: only(['Participant'], <MyProfile />) },
      { path: 'participant/teams', element: only(['Participant'], <Teams />) },
      { path: 'participant/entries', element: only(['Participant'], <Entries />) },
      { path: 'participant/entries/:id/statement', element: only(['Participant'], <Statement />) },
      { path: 'organizer/events/:code/attendance', element: only(['Organizer'], <Attendance />) },
      { path: 'admin/finance', element: only(['Administrator'], <FinanceAdmin />) },
      { path: 'participant/notices', element: only(['Participant'], <Notices />) },
      { path: 'organizer/events/:code/entries', element: only(['Organizer'], <Entries organizer />) },
      { path: 'organizer/events/:code/schedule', element: only(['Organizer'], <Schedule />) },
      { path: 'organizer', element: only(['Organizer'], <OrganizerDashboard />) },
      { path: 'organizer/events', element: only(['Organizer'], <ManageEvents />) },
      { path: 'admin', element: only(['Administrator'], <AdminDashboard />) },
      { path: 'admin/users', element: only(['Administrator'], <Users />) },
      { path: 'admin/venues', element: only(['Administrator'], <Venues />) },
      { path: '*', element: <NotFound /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
