import { NgbDate } from '@ng-bootstrap/ng-bootstrap';
import type { WishList as SharedWishList } from '@giftme/shared';

export type { WishListItem, WishListUser, ListSubscriber } from '@giftme/shared';

/** The shared API shape plus view-only state used by the Angular components. */
export interface WishList extends SharedWishList {
  datePickerDate?: NgbDate;
  showToolTip?: boolean;
}
