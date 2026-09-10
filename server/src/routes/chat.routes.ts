import { Router } from 'express'
import { askChat } from '../controllers/chat.controller'
import { requireAuth } from '../middleware/auth'
import { asyncHandler } from '../middleware/errorHandler'
import { rateLimit } from '../middleware/rateLimit'

const router = Router()
router.use(requireAuth)
router.post('/', rateLimit({ windowMs: 60 * 1000, max: 20, message: 'Too many assistant requests. Please wait a moment and try again.' }), asyncHandler(askChat))

export default router
