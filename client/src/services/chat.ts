import api, { DEMO_MODE } from './api'
import { answerFromCatalogue } from '../assistant/catalogueAnswers'
import { hasRedFlag, SEEK_CARE_REPLY } from '../assistant/safety'
import { EXERCISES } from '../exercises/library'

export interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
}

const MAX_HISTORY = 10

/** @param history earlier messages, oldest first, without the new one */
export async function askAssistant(message: string, history: ChatMessage[]): Promise<string> {
  if (DEMO_MODE) {
    if (hasRedFlag(message)) return SEEK_CARE_REPLY
    return answerFromCatalogue(message, EXERCISES, history.filter((m) => m.role === 'user').map((m) => m.text))
  }
  // The server gives up on the AI provider after 15 seconds; wait slightly longer than that.
  const { data } = await api.post<{ reply: string }>('/chat', { message, history: history.slice(-MAX_HISTORY) }, { timeout: 25_000 })
  return data.reply
}
