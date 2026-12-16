import { ChangeDetectionStrategy, Component, Input, ViewChild, inject, output } from '@angular/core';
import { NgClass } from '@angular/common';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { RouterLink } from '@angular/router';
import { NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap';
import { NotifierService } from 'angular-notifier';
import { Observable } from 'rxjs';
import { WishListItem, WishList } from 'src/app/models/wish-list';
import { WishListItemService } from 'src/app/services/wish-list-item/wish-list-item.service';
import { apiErrorMessage } from 'src/app/utils/api-error';
import { EditableTextComponent } from '../../../app/editable-text/editable-text.component';
import { EditLinkComponent } from '../../../modals/edit-link/edit-link.component';
import { EditIconComponent } from '../../../modals/edit-icon/edit-icon.component';
import { ClaimModalComponent } from '../../../modals/claim-modal/claim-modal.component';

const DEFAULT_ICON = 'card_giftcard';

@Component({
  selector: 'app-list-item-single',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [NgClass, CdkDragHandle, RouterLink, NgbDropdownModule, EditableTextComponent, EditLinkComponent, EditIconComponent, ClaimModalComponent],
  templateUrl: './list-item-single.component.html',
  styleUrls: ['./list-item-single.component.css'],
})
export class ListItemSingleComponent {
  private wishListItemService = inject(WishListItemService);
  private notifierService = inject(NotifierService);

  @Input() item: WishListItem;
  @Input() editable: boolean;
  /** Set on the "claimed gifts" page, where items are shown to the buyer rather than the list's audience. */
  @Input() claimedOnly: boolean;
  @Input() claimedList: WishList;

  readonly deleted = output<void>();

  @ViewChild('linkModal') linkModal: EditLinkComponent;
  @ViewChild('iconModal') iconModal: EditIconComponent;
  @ViewChild('claimModal') claimModal: ClaimModalComponent;

  get icon() { return this.item.icon || DEFAULT_ICON; }
  get isClaimed() { return !!this.item.claimedUser; }
  get isBought() { return !!this.item.purchased; }
  get isClaimedByMe() { return !!this.item.claimedByMe; }
  get claimedByName() { return typeof this.item.claimedUser === 'object' ? this.item.claimedUser?.name : undefined; }
  /** Where the claimed-gifts page sends people: the list's share link, if it is still shared. */
  get claimedListLink() { return this.claimedList?.shareToken ? '/l/' + this.claimedList.shareToken : null; }
  /** Visitors can claim unclaimed items, and yield ones they claimed themselves. */
  get canClaimOrYield() {
    return !this.claimedOnly && !this.editable && (!this.isClaimed || this.isClaimedByMe);
  }

  nameEdited(name: string) {
    if (name == this.item.name) { return; }
    this.item.name = name;
    // The name is what turns a blank draft row into a real item.
    this.save(true);
  }

  descriptionEdited(description: string) {
    if (description == this.item.description) { return; }
    this.item.description = description;
    this.save();
  }

  save(createIfNew = false) {
    if (this.item._id) {
      this.run(this.wishListItemService.edit(this.item), 'Item Updated', 'Failed to save item');
    } else if (createIfNew) {
      this.run(this.wishListItemService.create(this.item), 'Item Created', 'Failed to create item');
    }
  }

  deleteItem() {
    if (!this.item._id) {
      this.deleted.emit();
      return;
    }
    this.run(this.wishListItemService.delete(this.item._id), 'Item Deleted', 'Error deleting item', () => this.deleted.emit());
  }

  purchaseButtonClicked() {
    if (this.isBought) {
      this.run(this.wishListItemService.unPurchase(this.item), 'Item Marked as Un-Bought!', 'Error un-purchasing item',
        () => this.item.purchased = null);
    } else {
      this.run(this.wishListItemService.purchase(this.item), 'Item Marked as Bought!', 'Error purchasing item',
        result => this.item.purchased = result.purchased);
    }
  }

  /** Subscribes to an API call, toasting the outcome. Saves keep the item's identity so parents holding it stay in sync. */
  private run(request: Observable<any>, success: string, failure: string, onSuccess?: (result: any) => void) {
    request.subscribe({
      next: result => {
        if (onSuccess) {
          onSuccess(result);
        } else if (result?._id) {
          Object.assign(this.item, result);
        } else {
          return;
        }
        this.notifierService.notify('success', success);
      },
      error: error => this.notifierService.notify('error', `${failure}: ${apiErrorMessage(error)}`),
    });
  }
}
