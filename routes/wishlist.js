import { Router } from 'express';
import routeManager from './route-manager.js';
import { requireAuth, optionalAuth } from '../src/authentication/tokens.js';

import createList from '../src/wish-list/list/create.js';
import getList from '../src/wish-list/list/get.js';
import getListExists from '../src/wish-list/list/exists.js';
import deleteList from '../src/wish-list/list/delete.js';
import updateList from '../src/wish-list/list/update.js';

import addItem from '../src/wish-list/list/item/add.js';
import updateItem from '../src/wish-list/list/item/update.js';
import deleteItem from '../src/wish-list/list/item/delete.js';
import claimItem from '../src/wish-list/list/item/claim.js';
import unClaimItem from '../src/wish-list/list/item/un-claim.js';
import getClaimed from '../src/wish-list/list/item/getClaimed.js';
import purchaseItem from '../src/wish-list/list/item/purchase.js';
import unPurchaseItem from '../src/wish-list/list/item/un-purchase.js';
import getIcons from '../src/wish-list/list/item/icons.js';

import addSubscriber from '../src/wish-list/list/subscribers/add-subscriber.js';
import deleteSubscriber from '../src/wish-list/list/subscribers/delete-subscriber.js';

const router = Router();

// items (static paths first so they are never shadowed by /:id)
router.get('/item/icons', routeManager(getIcons));
router.get('/item/claimed', requireAuth, routeManager(getClaimed));
router.post('/item', requireAuth, routeManager(addItem));
router.patch('/item/:id', requireAuth, routeManager(updateItem));
router.delete('/item/:id', requireAuth, routeManager(deleteItem));
router.patch('/item/:id/claim', requireAuth, routeManager(claimItem));
router.patch('/item/:id/unclaim', requireAuth, routeManager(unClaimItem));
router.patch('/item/:id/purchase', requireAuth, routeManager(purchaseItem));
router.patch('/item/:id/unpurchase', requireAuth, routeManager(unPurchaseItem));

// lists
router.post('/', requireAuth, routeManager(createList));
router.post('/query', requireAuth, routeManager(getList));
router.get('/:id', optionalAuth, routeManager(getList));
router.get('/:id/exists', optionalAuth, routeManager(getListExists));
router.delete('/:id', requireAuth, routeManager(deleteList));
router.patch('/:id', requireAuth, routeManager(updateList));

// subscribers
router.post('/:id/subscriber', requireAuth, routeManager(addSubscriber));
router.delete('/:id/subscriber', requireAuth, routeManager(deleteSubscriber));

export default router;
