import { Router } from 'express'
import { login, register, me, logout } from '../controllers/auth.controller'
import { requireAuth } from '../middleware/auth'
import { asyncHandler } from '../middleware/errorHandler'
import { rateLimit } from '../middleware/rateLimit'

const router = Router()
const authRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: 'Too many authentication attempts. Please try again later.' })
router.post('/register', authRateLimit, asyncHandler(register))
router.post('/login', authRateLimit, asyncHandler(login))
router.get('/me', requireAuth, asyncHandler(me))
router.post('/logout', requireAuth, logout)

export default router
