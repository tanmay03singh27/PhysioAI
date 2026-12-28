import { FormEvent, KeyboardEvent, useState } from 'react'
import { getApiErrorMessage } from '../services/api'
import { askAssistant, type ChatMessage } from '../services/chat'

export default function Chat() {
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function send() {
    const question = message.trim()
    if (!question || loading) return
    setLoading(true)
    setError(null)
    try {
      const reply = await askAssistant(question, messages)
      // Added together, so a failed question stays in the box instead of being half-sent.
      setMessages([...messages, { role: 'user', text: question }, { role: 'assistant', text: reply }])
      setMessage('')
    } catch (cause) {
      setError(getApiErrorMessage(cause, 'The assistant could not be reached. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void send()
  }
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    void send()
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold text-ink-900">AI Assistant</h1>
      <p className="mt-2 text-ink-500">Ask how to do an exercise, how many reps, or where to put the camera.</p>

      <div className="mt-8 space-y-4" role="log" aria-label="Conversation">
        {messages.length === 0 && (
          <div className="rounded-3xl border border-ink-900/10 bg-ink-50 p-6 text-sm text-ink-600">
            Try: “How do I do a squat?” or “Where do I put the camera for arm curls?”
          </div>
        )}
        {messages.map((msg, index) => (
          <div key={index} className={`rounded-3xl p-5 shadow-sm ${msg.role === 'user' ? 'border border-ink-900/5 bg-white' : 'bg-brand-50'}`}>
            <div className="mb-2 text-xs uppercase tracking-[0.2em] text-ink-500">{msg.role === 'user' ? 'You' : 'Assistant'}</div>
            <p className="whitespace-pre-wrap text-sm leading-6 text-ink-900">{msg.text}</p>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-4">
        <label className="block text-sm font-medium text-ink-700">
          Your question
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={3}
            maxLength={2000}
            className="field"
            placeholder="How many reps should I do for knee extension?"
          />
        </label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={loading || !message.trim()} className="btn-primary px-6 py-3">{loading ? 'Asking…' : 'Send question'}</button>
      </form>

      <p className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        General guidance only. It is not a substitute for a physiotherapist or doctor. If you have severe pain, numbness or
        sudden weakness, stop exercising and seek medical care.
      </p>
    </div>
  )
}
