import { lazy, Suspense } from 'react'
import { Outlet, Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import ProtectedRoute from './components/ProtectedRoute'
import ScrollToTop from './components/ScrollToTop'
import StatusMessage from './components/StatusMessage'
import Landing from './pages/Landing'
import NotFound from './pages/NotFound'

// Everything behind the landing page loads on demand. The dashboard (charts)
// and the live session (pose engine) are by far the heaviest.
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const ExerciseLibrary = lazy(() => import('./pages/ExerciseLibrary'))
const ExerciseDetail = lazy(() => import('./pages/ExerciseDetail'))
const LiveExercise = lazy(() => import('./pages/LiveExercise'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const History = lazy(() => import('./pages/History'))
const SessionDetails = lazy(() => import('./pages/SessionDetails'))
const Plan = lazy(() => import('./pages/Plan'))
const PlanDetail = lazy(() => import('./pages/PlanDetail'))
const Chat = lazy(() => import('./pages/Chat'))

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <ScrollToTop />
      <Navbar />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Suspense fallback={<div className="mx-auto max-w-4xl px-4 py-10"><StatusMessage>Loading…</StatusMessage></div>}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/exercises" element={<ExerciseLibrary />} />
            <Route path="/exercise/:id" element={<ExerciseDetail />} />
            <Route element={<ProtectedRoute><Outlet /></ProtectedRoute>}>
              <Route path="/exercise/:id/live" element={<LiveExercise />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/history" element={<History />} />
              <Route path="/history/:id" element={<SessionDetails />} />
              <Route path="/plan" element={<Plan />} />
              <Route path="/plan/:id" element={<PlanDetail />} />
              <Route path="/chat" element={<Chat />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  )
}
