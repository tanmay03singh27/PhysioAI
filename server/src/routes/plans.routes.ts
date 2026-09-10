import { Router } from 'express'
import {
  createPlan,
  listPlans,
  getPlan,
  updatePlan,
  deletePlan,
} from '../controllers/plans.controller'
import { requireAuth } from '../middleware/auth'
import { asyncHandler } from '../middleware/errorHandler'

const router = Router()
router.use(requireAuth)
router.get('/', asyncHandler(listPlans))
router.get('/:id', asyncHandler(getPlan))
router.post('/', asyncHandler(createPlan))
router.put('/:id', asyncHandler(updatePlan))
router.delete('/:id', asyncHandler(deletePlan))

export default router
