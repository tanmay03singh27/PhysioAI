import { Router } from 'express'
import { listExercises, getExercise } from '../controllers/exercises.controller'
import { asyncHandler } from '../middleware/errorHandler'

const router = Router()
router.get('/', asyncHandler(listExercises))
router.get('/:id', asyncHandler(getExercise))

export default router
