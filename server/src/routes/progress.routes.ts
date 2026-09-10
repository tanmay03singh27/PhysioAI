import { Router } from 'express'
import { getProgress } from '../controllers/progress.controller'
import { requireAuth } from '../middleware/auth'
import { asyncHandler } from '../middleware/errorHandler'

const router = Router()
router.use(requireAuth)
router.get('/', asyncHandler(getProgress))

export default router
