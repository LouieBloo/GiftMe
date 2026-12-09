import { Component, DestroyRef, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TitleCasePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { NgbDate, NgbDatepickerModule, NgbTooltip, NgbTooltipModule } from '@ng-bootstrap/ng-bootstrap';
import { NotifierService } from 'angular-notifier';
import { combineLatest, switchMap, tap } from 'rxjs';
import { WishList } from 'src/app/models/wish-list';
import { WishListService } from 'src/app/services/wish-list/wish-list.service';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { EventService } from 'src/app/services/event/event.service';
import { apiErrorMessage } from 'src/app/utils/api-error';
import { copyToClipboard } from 'src/app/utils/clipboard';
import { environment } from '../../../../environments/environment';
import { EditableTextComponent } from '../../app/editable-text/editable-text.component';
import { LoadingSpinnerComponent } from '../../app/loading-spinner/loading-spinner.component';
import { ListItemContainerComponent } from '../../lists/list-items/list-item-container/list-item-container.component';

@Component({
  selector: 'app-list-page',
  imports: [FormsModule, TitleCasePipe, RouterLink, NgbDatepickerModule, NgbTooltipModule, EditableTextComponent,
    LoadingSpinnerComponent, ListItemContainerComponent],
  templateUrl: './list-page.component.html',
  styleUrls: ['./list-page.component.css'],
})
export class ListPageComponent implements OnInit {
  private notifierService = inject(NotifierService);
  private wishListService = inject(WishListService);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);
  private eventService = inject(EventService);
  private titleService = inject(Title);
  private destroyRef = inject(DestroyRef);

  list: WishList = {};
  editable = false;
  isMyList = false;
  loading = true;
  notFound = false;

  @ViewChild('titleTooltip') titleTooltip: NgbTooltip;

  ngOnInit() {
    this.titleService.setTitle('Gift List');

    // Reload when the route changes or the user logs in/out, since ownership decides what is editable.
    combineLatest([this.route.paramMap, this.auth.userDetailsSubject]).pipe(
      switchMap(([params]) => this.wishListService.getSingle(params.get('id'))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: result => this.showList(result?.[0]),
      error: () => {
        this.notFound = true;
        this.loading = false;
      },
    });

    // Claiming an item also subscribes the user on the API, so mirror that locally.
    this.eventService.userClaimedItem.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (!this.isSubscribed()) {
        this.list.subscribers = [...(this.list.subscribers ?? []), { userId: this.auth.getUserID() }];
      }
    });
  }

  private showList(list: WishList) {
    this.loading = false;
    this.notFound = !list;
    if (!list) { return; }

    this.list = list;
    if (list.finishDate) {
      const date = new Date(list.finishDate);
      list.datePickerDate = new NgbDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
    }
    this.isMyList = !!list.owner && list.owner._id == this.auth.getUserID();
    // Kept separate from isMyList: the owner can toggle editing off to preview their list.
    this.editable = this.isMyList;
    this.showTooltip();
  }

  nameEdited(name: string) {
    if (name == this.list.name) { return; }
    this.list.name = name;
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
    const userId = this.auth.getUserID();
    return !!userId && !!this.list.subscribers?.some(sub => sub.userId == userId);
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
        this.list.subscribers = result.subscribers;
        this.notifierService.notify('success', subscribed ? 'Un-Subscribed Successfully' : 'You are subscribed!');
      },
      error: error => this.notifierService.notify('error', apiErrorMessage(error, 'Could not update your subscription')),
    });
  }

  async share() {
    await copyToClipboard(`${environment.appUrl}/wishlists/${this.list._id}`);
    this.notifierService.notify('success', 'Share Link Copied To Clipboard');
  }
}
