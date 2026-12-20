import { Router } from 'express';
import index from './index.js';
import users from './users.js';
import wishList from './wishlist.js';
import engagement from './engagement.js';
import admin from './admin.js';

const router = Router();

router.use('/', index);
router.use('/users', users);
router.use('/wishlist', wishList);
router.use('/engagement', engagement);
router.use('/admin', admin);

export default router;
