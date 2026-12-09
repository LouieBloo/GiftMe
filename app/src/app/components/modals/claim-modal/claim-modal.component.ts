import { Component, Input, inject } from '@angular/core';
import { NotifierService } from 'angular-notifier';
import { WishListItem } from 'src/app/models/wish-list';
import { WishListItemService } from 'src/app/services/wish-list-item/wish-list-item.service';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { EventService } from 'src/app/services/event/event.service';
import { apiErrorMessage } from 'src/app/utils/api-error';
import { CloseComponent } from '../../buttons/close/close.component';
import { TemplateModal } from '../template-modal';

@Component({
  selector: 'app-claim-modal',
  imports: [CloseComponent],
  templateUrl: './claim-modal.component.html',
})
export class ClaimModalComponent extends TemplateModal {
  @Input() item: WishListItem;

  private wishListItemService = inject(WishListItemService);
  private notifierService = inject(NotifierService);
  private auth = inject(AuthService);
  private eventService = inject(EventService);

  claim = () => {
    if (!this.auth.isLoggedIn()) {
      // Ask the user to log in, then retry the claim once they have.
      this.close();
      this.eventService.loginModalEvent.next({ callback: this.claim, showRegister: true });
      return;
    }

    this.wishListItemService.claim(this.item).subscribe({
      next: result => {
        this.item.claimedUser = result.claimedUser;
        this.notifierService.notify('success', 'Item Claimed!');
        this.eventService.userClaimedItem.next({ listId: null });
        this.close();
      },
      error: error => this.notifyError('claiming', error),
    });
  }

  unClaim() {
    this.wishListItemService.unclaim(this.item).subscribe({
      next: () => {
        this.item.claimedUser = null;
        this.notifierService.notify('success', 'Item Un-Claimed!');
        this.close();
      },
      error: error => this.notifyError('un-claiming', error),
    });
  }

  private notifyError(action: string, error: any) {
    this.notifierService.notify('error', `Error ${action} item: ${apiErrorMessage(error)}`);
  }
}
