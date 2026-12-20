import { Router } from 'express';
import routeManager from './route-manager.js';
import { requireAuth } from '../src/authentication/tokens.js';
import { requireAdmin } from '../src/authentication/admin.js';
import stats from '../src/admin/stats.js';
import listUsers from '../src/admin/users.js';
import updateUser from '../src/admin/update-user.js';
import listLogs from '../src/admin/logs.js';
import deleteLogs from '../src/admin/delete-logs.js';

const router = Router();

router.use(requireAuth, requireAdmin);

/** The client calls this to learn whether to show the admin pages (403 for everyone else). */
router.get('/check', (_req, res) => { res.json({ isAdmin: true }); });
router.get('/stats', routeManager(stats));
router.get('/users', routeManager(listUsers));
router.patch('/users/:id', routeManager(updateUser));
router.get('/logs', routeManager(listLogs));
router.delete('/logs', routeManager(deleteLogs));

export default router;
