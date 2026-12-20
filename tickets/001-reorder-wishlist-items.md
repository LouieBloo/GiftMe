# 001 - Re-order wishlist items

**Status:** Executed - **Depends on:** none

## Problem
The owner can't choose the order of items in a list. New items always go to the top and stay wherever they land. The owner wants to put the gifts they care most about first. It has to be easy on a phone and stay minimal, like the rest of the UI.

## Decisions (2026-12-11, from the owner)
1. Re-ordering uses a drag handle on each item (Angular CDK drag-drop, already a dependency). Only the handle starts a drag, so scrolling and tapping the rest of the row still work on touch.
2. The order saves on drop. The UI updates optimistically and reverts with an error message if the save fails.
3. There is one shared order. Everyone who can see the list (owner, claimers, link viewers) sees the owner's order. New items still go to the top, as today.
4. An unsaved (blank, no id) item shows no handle and stays pinned at the top until it is saved.
5. The server accepts only an exact permutation of the list's current item ids: owner only, no missing, extra or duplicate ids. Otherwise 400, so a stale tab cannot drop items added elsewhere.
6. Re-ordering does not notify subscribers.

## Proposed design
- No schema change. Order is already the order of `items` in `server/src/models/wishlist.ts`.
- New route `PUT /wishlist/:id/order` in `server/routes/wishlist.ts` (`requireAuth`), handler `server/src/wish-list/list/reorder.ts`. Body: `{ items: string[] }`. Validate ids with `mongoId`, load the list with `{ owner: req.credentials._id, _id }` (404 if not found), compare as sets with the stored ids (400 on mismatch or duplicates), set `list.items`, save, return 200 with the order. No call to `notification-service`.
- `app/src/app/services/wish-list/wish-list.service.ts`: add `reorder(list, ids)`.
- `list-item-container.component`: wrap the `@for` in `cdkDropList` (owner only, `editable`), handle `cdkDropListDropped` with `moveItemInArray` on `list.items`, call the service, restore the previous order on error. Only saved items (with `_id`) are draggable; the unsaved item stays at index 0 and the move indices are offset or clamped so nothing can be dropped above it.
- `list-item-single.component.html`: when `editable` and the item has an `_id`, add a small grip icon (`drag_indicator`, material icons, muted colour) with `cdkDragHandle`. Use the existing muted style, no new colours. Handle needs a touch target of about 44px and `touch-action: none` on the handle only.
- Keep the existing row layout; place the handle without breaking the 2/8/2 column grid on small screens.

## Tests (planned)
- Server (`server/test/wishlist.test.ts`): owner reorders and the new order persists; non-owner gets 404; unauthenticated gets 401; missing id, extra id, duplicate id and invalid id each get 400; no notification is queued.
- App: `wish-list.service.spec.ts` for the request; `list-item-container` spec for drop reordering, revert on error, and no handles for non-editable or unsaved items.
- Manual: drag on a phone-width viewport and on desktop; confirm the page still scrolls when touching outside the handle.
