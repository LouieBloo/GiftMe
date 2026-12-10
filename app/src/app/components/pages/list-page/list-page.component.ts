import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TitleCasePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgbDate, NgbDatepickerModule, NgbTooltip, NgbTooltipModule } from '@ng-bootstrap/ng-bootstrap';
import { NotifierService } from 'angular-notifier';
import { catchError, combineLatest, of, switchMap } from 'rxjs';
import { WishList } from 'src/app/models/wish-list';
import { WishListService } from 'src/app/services/wish-list/wish-list.service';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { EventService } from 'src/app/services/event/event.service';
import { SeoService } from 'src/app/services/seo/seo.service';
import { apiErrorMessage } from 'src/app/utils/api-error';
import { copyToClipboard } from 'src/app/utils/clipboard';
import { environment } from '../../../../environments/environment';
import { EditableTextComponent } from '../../app/editable-text/editable-text.component';
import { LoadingSpinnerComponent } from '../../app/loading-spinner/loading-spinner.component';
import { ListItemContainerComponent } from '../../lists/list-items/list-item-container/list-item-container.component';

@Component({
  selector: 'app-list-page',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [FormsModule, TitleCasePipe, RouterLink, NgbDatepickerModule, NgbTooltipModule, EditableTextComponent,
    LoadingSpinnerComponent, ListItemContainerComponent],
  templateUrl: './list-page.component.html',
  styleUrls: ['./list-page.component.css'],
})
export class ListPageComponent implements OnInit {
  private notifierService = inject(NotifierService);
  private wishListService = inject(WishListService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private auth = inject(AuthService);
  private eventService = inject(EventService);
  private seo = inject(SeoService);
  private destroyRef = inject(DestroyRef);

  list: WishList = {};
  editable = false;
  isMyList = false;
  loading = true;
  notFound = false;

  @ViewChild('titleTooltip') titleTooltip: NgbTooltip;

  ngOnInit() {
    // Reload when the route changes or the user logs in/out, since ownership decides what is editable.
    combineLatest([this.route.paramMap, this.auth.userDetailsSubject]).pipe(
      switchMap(([params]) => this.load().pipe(
        // a failed load shows "not found" instead of ending the stream, so later route changes still work
        catchError(() => of(null)),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(result => this.showList(result?.[0]));

    // Claiming (or yielding) an item changes what this viewer may see, like the address, and claiming also
    // subscribes a logged-in user on the API, so refresh quietly.
    this.eventService.userClaimedItem.pipe(
      switchMap(() => this.load().pipe(catchError(() => of(null)))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(result => this.refreshFrom(result?.[0]));
  }

  /** The owner opens their list by id; everyone else comes in through the share link's token. */
  private load() {
    const params = this.route.snapshot.paramMap;
    const token = params.get('token');
    return token ? this.wishListService.getShared(token) : this.wishListService.getSingle(params.get('id'));
  }

  /** Updates what the viewer can see (address, subscription, claims) without rebuilding the page. */
  private refreshFrom(fresh: WishList) {
    if (!fresh) { return; }
    this.list.address = fresh.address;
    this.list.addressHidden = fresh.addressHidden;
    this.list.isSubscribed = fresh.isSubscribed;
    for (const item of this.list.items ?? []) {
      const updated = fresh.items?.find(i => i._id === item._id);
      if (updated) {
        item.claimedUser = updated.claimedUser;
        item.claimedByMe = updated.claimedByMe;
      }
    }
  }

  private showList(list: WishList) {
    this.loading = false;
    this.notFound = !list;
    if (!list) {
      this.seo.updateForList({ notFound: true }, this.router.url);
      return;
    }

    this.list = list;
    if (list.finishDate) {
      const date = new Date(list.finishDate);
      list.datePickerDate = new NgbDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
    }
    this.isMyList = !!list.isOwner;
    // Kept separate from isMyList: the owner can toggle editing off to preview their list.
    this.editable = this.isMyList;
    this.seo.updateForList(
      {
        name: list.name,
        ownerName: this.isMyList ? undefined : list.owner?.name,
        itemCount: list.items?.length ?? 0,
      },
      this.router.url,
    );
    this.showTooltip();
  }

  nameEdited(name: string) {
    if (name == this.list.name) { return; }
    this.list.name = name;
    this.seo.updateForList(
      {
        name,
        ownerName: this.isMyList ? undefined : this.list.owner?.name,
        itemCount: this.list.items?.length ?? 0,
      },
      this.router.url,
    );
    this.flushEditsToServer();
  }

  addressEdited(address: string) {
    if (address == this.list.address) { return; }
    this.list.address = address;
    this.flushEditsToServer();
  }

  finishDateChanged() {
    const date = this.list.datePickerDate;
    if (!date) { return; }
    this.list.finishDate = new Date(date.year, date.month - 1, date.day);
    this.flushEditsToServer();
  }

  flushEditsToServer() {
    this.wishListService.edit(this.list).subscribe({
      next: () => this.notifierService.notify('success', 'List Updated'),
      error: error => this.notifierService.notify('error', `Failed to save: ${apiErrorMessage(error)}`),
    });
  }

  toggleEditable() {
    if (this.editable) {
      this.notifierService.notify('success', 'List Saved!');
    }
    this.editable = !this.editable;
  }

  /** Points owners of a brand new, unnamed list at the title. */
  private showTooltip() {
    if (this.editable && !this.list.name) {
      setTimeout(() => this.titleTooltip?.open(), 1000);
    }
  }

  isSubscribed() {
    return !!this.list.isSubscribed;
  }

  subscribeClicked() {
    if (!this.auth.isLoggedIn()) {
      this.eventService.loginModalEvent.next({ callback: null, showRegister: true });
      return;
    }
    const subscribed = this.isSubscribed();
    const request = subscribed
      ? this.wishListService.deleteSubscriber(this.list)
      : this.wishListService.addSubscriber(this.list);
    request.subscribe({
      next: result => {
        this.list.isSubscribed = result.isSubscribed;
        this.notifierService.notify('success', subscribed ? 'Un-Subscribed Successfully' : 'You are subscribed!');
      },
      error: error => this.notifierService.notify('error', apiErrorMessage(error, 'Could not update your subscription')),
    });
  }

  get shareUrl() {
    const origin = globalThis.location?.origin || environment.appUrl;
    return this.list.visibility === 'link' && this.list.shareToken
      ? `${origin}/l/${this.list.shareToken}`
      : null;
  }

  async share() {
    if (!this.shareUrl) {
      this.notifierService.notify('warning', 'Turn on link sharing first, so people can open this list');
      return;
    }
    await copyToClipboard(this.shareUrl);
    this.notifierService.notify('success', 'Share Link Copied To Clipboard');
  }

  /** Switches the list between private (only you) and link sharing (anyone with the link, no account needed). */
  setSharing(on: boolean) {
    this.wishListService.setVisibility(this.list, on ? 'link' : 'private').subscribe({
      next: result => {
        this.list.visibility = result.visibility;
        this.list.shareToken = result.shareToken;
        this.notifierService.notify(
          'success',
          result.visibility === 'link' ? 'Your list is now public. Anyone with the link can view it' : 'Your list is now a draft',
        );
      },
      error: error => this.notifierService.notify('error', `Could not change sharing: ${apiErrorMessage(error)}`),
    });
  }
}
