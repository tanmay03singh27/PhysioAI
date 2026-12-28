import { Response } from 'express'
import { z } from 'zod'
import { answerFromCatalogue, type CatalogueExercise } from '../assistant/catalogueAnswers'
import { hasRedFlag, SEEK_CARE_REPLY } from '../assistant/safety'
import { getPool } from '../config/db'
import { env } from '../config/env'
import type { AuthedRequest } from '../middleware/auth'

const MAX_HISTORY = 10

const chatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    text: z.string().max(4000),
  })).max(50).default([]),
})

type ChatTurn = z.infer<typeof chatSchema>['history'][number]

export async function askChat(req: AuthedRequest, res: Response) {
  const parsed = chatSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid chat message.' })
  const { message } = parsed.data
  const history = parsed.data.history.slice(-MAX_HISTORY)

  // Decided here, never by the model, so this reply is guaranteed.
  if (hasRedFlag(message)) return res.json({ reply: SEEK_CARE_REPLY, source: 'safety' })

  const exercises = await loadCatalogue()
  if (!env.aiApiKey) {
    const previousQuestions = history.filter((turn) => turn.role === 'user').map((turn) => turn.text)
    return res.json({ reply: answerFromCatalogue(message, exercises, previousQuestions), source: 'catalogue' })
  }

  try {
    res.json({ reply: await askModel(message, history, exercises), source: 'ai' })
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    console.error('[chat] AI provider failed:', error instanceof Error ? error.message : error)
    res.status(timedOut ? 504 : 502).json({
      error: timedOut ? 'The assistant took too long to answer. Please try again.' : 'The assistant is unavailable. Please try again later.',
    })
  }
}

async function loadCatalogue(): Promise<CatalogueExercise[]> {
  const { rows } = await getPool().query(
    `SELECT id, name, body_area AS "bodyArea", difficulty, description, instructions,
            camera_positioning AS "cameraPositioning", target_reps AS "targetReps",
            target_sets AS "targetSets", estimated_duration_min AS "estimatedDurationMin"
     FROM exercises ORDER BY name`,
  )
  return rows
}

function systemPrompt(exercises: CatalogueExercise[]): string {
  return [
    'You are the assistant inside Physio AI, an exercise guidance app. You are not a doctor or physiotherapist.',
    'Give short, general exercise guidance based on the catalogue below. Do not diagnose, name likely injuries, suggest medication or promise recovery.',
    'If the user mentions severe pain, numbness, sudden weakness or any worrying symptom, tell them to stop exercising and seek medical care.',
    `Catalogue: ${JSON.stringify(exercises)}`,
  ].join('\n')
}

async function askModel(message: string, history: ChatTurn[], exercises: CatalogueExercise[]): Promise<string> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.aiApiKey}` },
    signal: AbortSignal.timeout(env.aiTimeoutMs),
    body: JSON.stringify({
      model: env.aiModel,
      messages: [
        { role: 'system', content: systemPrompt(exercises) },
        ...history.map((turn) => ({ role: turn.role, content: turn.text })),
        { role: 'user', content: message },
      ],
      // Includes reasoning tokens on reasoning models, hence the generous limit.
      max_completion_tokens: 2000,
    }),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`)

  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] }
  const reply = data.choices?.[0]?.message?.content?.trim()
  if (!reply) throw new Error('The provider returned an empty reply.')
  return reply
}
