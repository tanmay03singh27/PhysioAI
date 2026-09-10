import { Response } from 'express'
import { z } from 'zod'
import { env } from '../config/env'
import type { AuthedRequest } from '../middleware/auth'

const chatSchema = z.object({
  message: z.string().min(1),
  context: z.string().optional(),
})

const safeDisclaimer = `I am a virtual physiotherapy assistant. I can provide general exercise guidance and explain movement cues, but I am not a doctor or physiotherapist. If you experience severe or sudden pain, weakness, numbness, or any concerning symptoms, please seek professional medical care immediately.`

export async function askChat(req: AuthedRequest, res: Response) {
  const parsed = chatSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid chat message.' })
  }

  const { message, context } = parsed.data
  const prompt = `${safeDisclaimer}\n\nUser question: ${message}\nContext: ${context || 'General physiotherapy exercise guidance.'}\n\nPlease answer in a supportive, safety-conscious way.`

  if (!env.aiApiKey) {
    return res.json({
      reply: `${safeDisclaimer} In this local mode, the AI assistant is running with a safe fallback. Set AI_API_KEY on the server to enable an external assistant.`,
    })
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.aiApiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'system', content: 'You are a safe physiotherapy assistant. Provide general exercise guidance only.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 400,
      }),
    })

    if (!response.ok) {
      const body = await response.text()
      console.error('AI provider error', response.status, body)
      return res.status(502).json({ error: 'AI provider returned an error. Please try again later.' })
    }

    const data = await response.json()
    const reply = data?.choices?.[0]?.message?.content?.trim()
    if (!reply) {
      throw new Error('Invalid AI response shape')
    }

    res.json({ reply })
  } catch (error) {
    console.error('AI assistant failed', error)
    res.status(502).json({ error: 'Unable to contact the AI assistant. Please try again later.' })
  }
}
