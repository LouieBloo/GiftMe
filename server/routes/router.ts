import { Router } from 'express';
import index from './index.js';
import users from './users.js';
import wishList from './wishlist.js';
import engagement from './engagement.js';

const router = Router();

router.use('/', index);
router.use('/users', users);
router.use('/wishlist', wishList);
router.use('/engagement', engagement);

export default router;
