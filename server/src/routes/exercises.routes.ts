import { Router } from 'express'
import {
  listExercises,
  getExercise,
  createExercise,
  updateExercise,
  deleteExercise,
} from '../controllers/exercises.controller'
import { requireAuth } from '../middleware/auth'
import { asyncHandler } from '../middleware/errorHandler'

const router = Router()
router.get('/', asyncHandler(listExercises))
router.get('/:id', asyncHandler(getExercise))
router.post('/', requireAuth, asyncHandler(createExercise))
router.put('/:id', requireAuth, asyncHandler(updateExercise))
router.delete('/:id', requireAuth, asyncHandler(deleteExercise))

export default router
