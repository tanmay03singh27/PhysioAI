import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/authContextValue'

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const location = useLocation()
  // Remember where the user was going, so logging in takes them there.
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  return <>{children}</>
}
