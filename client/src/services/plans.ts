import api, { DEMO_MODE } from './api'

export interface PlanResponse {
  plan: {
    id: string
    name: string
    description: string
    bodyArea: string
    difficulty: string
    durationMinutes: number
    goal: string
    exerciseIds: string[]
    createdAt: string
    updatedAt: string
  }
  disclaimer?: string
}

export async function createPlan(payload: {
  bodyArea: string
  difficulty: string
  durationMinutes: number
  goal: string
  exerciseIds?: string[]
  name?: string
  description?: string
}): Promise<PlanResponse> {
  if (DEMO_MODE) {
    return {
      plan: {
        id: 'demo-plan',
        name: payload.name || `${payload.difficulty} ${payload.bodyArea} plan`,
        description: payload.description || `A ${payload.durationMinutes}-minute plan for ${payload.goal.toLowerCase()} focused on ${payload.bodyArea.toLowerCase()}.`,
        bodyArea: payload.bodyArea,
        difficulty: payload.difficulty,
        durationMinutes: payload.durationMinutes,
        goal: payload.goal,
        exerciseIds: payload.exerciseIds || [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      disclaimer: 'Demo plan created locally.',
    }
  }
  const { data } = await api.post<PlanResponse>('/plans', payload)
  return data
}

export async function listPlans() {
  if (DEMO_MODE) return []
  const { data } = await api.get<PlanResponse['plan'][]>('/plans')
  return data
}

export async function getPlanById(id: string) {
  if (DEMO_MODE) return null
  const { data } = await api.get<PlanResponse>(`/plans/${id}`)
  return data.plan
}
