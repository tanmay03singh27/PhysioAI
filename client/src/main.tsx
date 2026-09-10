import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import './index.css'

class AppErrorBoundary extends React.Component<React.PropsWithChildren, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[App] Unhandled render error.', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <main className="mx-auto max-w-xl px-6 py-16 text-center">
          <h1 className="text-2xl font-bold text-ink-900">Physio AI could not load</h1>
          <p className="mt-3 text-ink-500">Refresh the page. If the problem continues, check the browser console and confirm you are running the Vite development server.</p>
          {import.meta.env.DEV && <p className="mt-4 text-left text-xs text-red-600">{this.state.error.message}</p>}
        </main>
      )
    }
    return this.props.children
  }
}

const root = document.getElementById('root')
if (!root) throw new Error('The application root element was not found.')

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  </React.StrictMode>,
)
