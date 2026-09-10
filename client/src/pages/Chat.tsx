import { FormEvent, useState } from 'react'
import { askAssistant } from '../services/chat'

interface Message {
  role: 'user' | 'assistant'
  text: string
}

export default function Chat() {
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!message.trim()) return

    const userMessage: Message = { role: 'user', text: message.trim() }
    setMessages((prev) => [...prev, userMessage])
    setLoading(true)
    setError(null)

    try {
      const response = await askAssistant(message.trim())
      setMessages((prev) => [...prev, { role: 'assistant', text: response.reply }])
      setMessage('')
    } catch {
      setError('Unable to reach the AI assistant. Please try again later.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-ink-900">AI Assistant</h1>
        <p className="mt-2 text-ink-500">Ask about recovery, form tips, or exercise guidance and get a helpful response.</p>
      </div>

      <div className="space-y-4">
        {messages.length === 0 ? (
          <div className="rounded-3xl border border-ink-900/10 bg-ink-50 p-8 text-sm text-ink-600">
            Ask the assistant a question to get started.
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg, index) => (
              <div
                key={`${msg.role}-${index}`}
                className={`rounded-3xl p-5 shadow-sm ${msg.role === 'user' ? 'bg-white border border-ink-900/5 text-ink-900' : 'bg-brand-50 text-ink-900'}`}
              >
                <div className="mb-2 text-xs uppercase tracking-[0.2em] text-ink-500">{msg.role === 'user' ? 'You' : 'Assistant'}</div>
                <p className="whitespace-pre-wrap text-sm leading-6">{msg.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-4">
        <div>
          <label htmlFor="chatInput" className="block text-sm font-medium text-ink-700">
            Your question
          </label>
          <textarea
            id="chatInput"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            className="mt-2 w-full rounded-3xl border border-ink-900/10 bg-white px-4 py-3 text-sm outline-none focus:border-brand-500"
            placeholder="How should I adjust my knee exercise if I feel stiffness?"
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button type="submit" disabled={loading} className="btn-primary inline-flex items-center justify-center px-6 py-3">
          {loading ? 'Asking assistant…' : 'Send question'}
        </button>
      </form>

      <div className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <p className="font-semibold">Note</p>
        <p className="mt-2">
          This assistant provides general guidance. It is not a substitute for clinical advice from a licensed physiotherapist or medical professional.
        </p>
      </div>
    </div>
  )
}
