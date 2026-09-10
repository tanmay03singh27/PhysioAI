import api, { DEMO_MODE } from './api'

export interface ChatResponse {
  reply: string
}

export async function askAssistant(message: string, context?: string): Promise<ChatResponse> {
  if (DEMO_MODE) {
    return {
      reply: `Demo assistant: I heard you ask about "${message}". In a real deployment, this will send your request to the Physio AI backend and return an exercise guidance response.`,
    }
  }

  const { data } = await api.post<ChatResponse>('/chat', { message, context })
  return data
}
