import { Router } from 'express'
import { createSession, listSessions, getSession } from '../controllers/sessions.controller'
import { requireAuth } from '../middleware/auth'
import { asyncHandler } from '../middleware/errorHandler'
import { validateUuidParam } from '../middleware/validateId'

const router = Router()
router.use(requireAuth)
router.param('id', validateUuidParam)
router.post('/', asyncHandler(createSession))
router.get('/', asyncHandler(listSessions))
router.get('/:id', asyncHandler(getSession))

export default router
