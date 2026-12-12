import { Router } from 'express';
import routeManager from './route-manager.js';
import { rateLimit } from 'express-rate-limit';
import config from '../config/main-app-config.js';
import { requireAuth, optionalAuth } from '../src/authentication/tokens.js';

import createList from '../src/wish-list/list/create.js';
import getList from '../src/wish-list/list/get.js';
import viewList from '../src/wish-list/list/view.js';
import deleteList from '../src/wish-list/list/delete.js';
import updateList from '../src/wish-list/list/update.js';
import reorderList from '../src/wish-list/list/reorder.js';

import addItem from '../src/wish-list/list/item/add.js';
import updateItem from '../src/wish-list/list/item/update.js';
import deleteItem from '../src/wish-list/list/item/delete.js';
import claimItem from '../src/wish-list/list/item/claim.js';
import unClaimItem from '../src/wish-list/list/item/un-claim.js';
import getClaimed from '../src/wish-list/list/item/getClaimed.js';
import purchaseItem from '../src/wish-list/list/item/purchase.js';
import unPurchaseItem from '../src/wish-list/list/item/un-purchase.js';
import getIcons from '../src/wish-list/list/item/icons.js';
import getAllIcons from '../src/wish-list/list/item/iconsAll.js';

import addSubscriber from '../src/wish-list/list/subscribers/add-subscriber.js';
import deleteSubscriber from '../src/wish-list/list/subscribers/delete-subscriber.js';

const router = Router();

/** Slows down scraping and share-token guessing (per client IP). Much looser than the auth limiter. */
router.use(rateLimit({
  windowMs: config.rateLimit.windowMs,
  limit: config.rateLimit.apiMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => !config.rateLimit.enabled,
  message: { message: 'Too many requests, please try again later.' }
}));

// items (static paths first so they are never shadowed by /:id)
router.get('/item/icons', routeManager(getIcons));
router.get('/item/icons/all', routeManager(getAllIcons));
router.get('/item/claimed', requireAuth, routeManager(getClaimed));
router.post('/item', requireAuth, routeManager(addItem));
router.patch('/item/:id', requireAuth, routeManager(updateItem));
router.delete('/item/:id', requireAuth, routeManager(deleteItem));
// claiming works for logged-in users and guests (X-Guest-Token), so the token is optional here
router.patch('/item/:id/claim', optionalAuth, routeManager(claimItem));
router.patch('/item/:id/unclaim', optionalAuth, routeManager(unClaimItem));
router.patch('/item/:id/purchase', optionalAuth, routeManager(purchaseItem));
router.patch('/item/:id/unpurchase', optionalAuth, routeManager(unPurchaseItem));

// lists
router.post('/', requireAuth, routeManager(createList));
router.post('/query', requireAuth, routeManager(getList));
// public view of a list through its share link (only while the owner has enabled link sharing)
router.get('/shared/:token', optionalAuth, routeManager(viewList));
// the owner's own list, by id
router.get('/:id', requireAuth, routeManager(getList));
router.delete('/:id', requireAuth, routeManager(deleteList));
router.patch('/:id', requireAuth, routeManager(updateList));
router.put('/:id/order', requireAuth, routeManager(reorderList));

// subscribers
router.post('/:id/subscriber', requireAuth, routeManager(addSubscriber));
router.delete('/:id/subscriber', requireAuth, routeManager(deleteSubscriber));

export default router;
