import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { NotifierService } from 'angular-notifier';
import { WishListItem } from 'src/app/models/wish-list';
import { WishListItemService } from 'src/app/services/wish-list-item/wish-list-item.service';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { EventService } from 'src/app/services/event/event.service';
import { apiErrorMessage } from 'src/app/utils/api-error';
import { FormsModule } from '@angular/forms';
import { CloseComponent } from '../../buttons/close/close.component';
import { TemplateModal } from '../template-modal';

@Component({
  selector: 'app-claim-modal',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [FormsModule, CloseComponent],
  templateUrl: './claim-modal.component.html',
})
export class ClaimModalComponent extends TemplateModal {
  @Input() item: WishListItem;

  private wishListItemService = inject(WishListItemService);
  private notifierService = inject(NotifierService);
  private auth = inject(AuthService);
  private eventService = inject(EventService);

  /** Optional name shown on the list in place of an account name when claiming as a guest. */
  guestName = '';

  get isLoggedIn() { return this.auth.isLoggedIn(); }

  /** Claims as the logged-in user, or as a guest (identified by a token this browser keeps) when logged out. */
  claim = () => {
    if (!this.auth.isLoggedIn()) {
      this.auth.ensureGuestToken();
    }
    const guestName = this.auth.isLoggedIn() ? undefined : this.guestName.trim() || undefined;

    this.wishListItemService.claim(this.item, guestName).subscribe({
      next: result => {
        this.item.claimedUser = result.claimedUser;
        this.item.claimedByMe = true;
        this.notifierService.notify('success', 'Item Claimed!');
        this.eventService.userClaimedItem.next({ listId: null });
        this.close();
      },
      error: error => this.notifyError('claiming', error),
    });
  }

  /** Lets a guest sign in or register instead, so claims follow them across devices. */
  logInInstead() {
    this.close();
    this.eventService.loginModalEvent.next({ callback: this.claim, showRegister: true });
  }

  unClaim() {
    this.wishListItemService.unclaim(this.item).subscribe({
      next: () => {
        this.item.claimedUser = null;
        this.item.claimedByMe = false;
        this.notifierService.notify('success', 'Item Un-Claimed!');
        this.eventService.userClaimedItem.next({ listId: null });
        this.close();
      },
      error: error => this.notifyError('un-claiming', error),
    });
  }

  private notifyError(action: string, error: any) {
    this.notifierService.notify('error', `Error ${action} item: ${apiErrorMessage(error)}`);
  }
}
