import { Router } from 'express';
import routeManager from './route-manager.js';
import { requireAuth } from '../src/authentication/tokens.js';
import getList from '../src/engagement/list/get.js';

const router = Router();

router.get('/list', requireAuth, routeManager(getList));

export default router;
