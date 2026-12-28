import api, { DEMO_MODE } from './api'
import * as demo from './demoStore'
import { isFoundOrMissing } from './sessions'

export interface NewPlan {
  bodyArea: string
  difficulty: string
  durationMinutes: number
  goal: string
  exerciseIds: string[]
  name?: string
}

export interface PlanDetails extends NewPlan {
  id: string
  name: string
  description: string
  createdAt: string
  updatedAt: string
}

export async function createPlan(plan: NewPlan): Promise<PlanDetails> {
  if (DEMO_MODE) return demo.createPlan(plan)
  const { data } = await api.post<{ plan: PlanDetails }>('/plans', plan)
  return data.plan
}

export async function listPlans(): Promise<PlanDetails[]> {
  if (DEMO_MODE) return demo.listPlans()
  const { data } = await api.get<PlanDetails[]>('/plans')
  return data
}

/** Returns null when the plan does not exist (or belongs to someone else). */
export async function getPlanById(id: string): Promise<PlanDetails | null> {
  if (DEMO_MODE) return demo.getPlan(id)
  const { data, status } = await api.get(`/plans/${encodeURIComponent(id)}`, { validateStatus: isFoundOrMissing })
  return status === 200 ? data.plan : null
}

export async function renamePlan(id: string, name: string): Promise<PlanDetails> {
  if (DEMO_MODE) return demo.renamePlan(id, name)
  const { data } = await api.put<{ plan: PlanDetails }>(`/plans/${id}`, { name })
  return data.plan
}

export async function deletePlan(id: string): Promise<void> {
  if (DEMO_MODE) return demo.deletePlan(id)
  await api.delete(`/plans/${id}`)
}
