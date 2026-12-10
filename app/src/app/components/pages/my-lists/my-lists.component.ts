import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, finalize, map, of, switchMap } from 'rxjs';
import { NotifierService } from 'angular-notifier';
import { apiErrorMessage } from 'src/app/utils/api-error';
import { WishList } from 'src/app/models/wish-list';
import { SearchParameter } from 'src/app/models/auth';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { EventService } from 'src/app/services/event/event.service';
import { WishListService } from 'src/app/services/wish-list/wish-list.service';
import { LoadingSpinnerComponent } from '../../app/loading-spinner/loading-spinner.component';
import { ListOverviewItemComponent } from '../../lists/list-overview-item/list-overview-item.component';

@Component({
  selector: 'app-my-lists',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [LoadingSpinnerComponent, ListOverviewItemComponent],
  templateUrl: './my-lists.component.html',
  styleUrls: ['./my-lists.component.css'],
})
export class MyListsComponent implements OnInit {
  private auth = inject(AuthService);
  private eventService = inject(EventService);
  private wishListService = inject(WishListService);
  private notifierService = inject(NotifierService);
  private destroyRef = inject(DestroyRef);

  allLists: WishList[] = [];
  readonly editable = true;
  loading = true;

  ngOnInit() {
    // Only your own lists are listed: other people's are reached through the link they share.
    this.auth.userDetailsSubject.pipe(
      switchMap(() => {
        if (!this.auth.isLoggedIn()) {
          // Logged out: nothing to list yet. Creating a list prompts sign up.
          this.loading = false;
          return of([] as WishList[]);
        }
        this.loading = true;
        return this.fetchLists();
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(lists => this.allLists = lists);
  }

  private fetchLists(showEditHint = false) {
    const params: SearchParameter = { sort: '-dateCreated' };
    return this.wishListService.get(params).pipe(
      map((lists: WishList[]) => {
        const result = lists ?? [];
        // Newly created lists sort first; point the owner at its Edit button.
        if (showEditHint && result.length) { result[0].showToolTip = true; }
        return result;
      }),
      catchError(error => {
        console.error(error);
        this.notifierService.notify('error', `Could not load lists: ${apiErrorMessage(error)}`);
        return of([] as WishList[]);
      }),
      finalize(() => this.loading = false),
    );
  }

  createList() {
    if (!this.auth.isLoggedIn()) {
      // Create the list as soon as the user has logged in or registered.
      this.eventService.loginModalEvent.next({ callback: () => this.createList(), showRegister: true });
      return;
    }
    this.wishListService.create({}).subscribe({
      next: () => this.fetchLists(true).subscribe(lists => this.allLists = lists),
      error: error => this.notifierService.notify('error', `Could not create list: ${apiErrorMessage(error)}`),
    });
  }

  listDeleted(list: WishList) {
    this.wishListService.delete(list._id).subscribe({
      next: () => this.allLists = this.allLists.filter(existing => existing !== list),
      error: error => this.notifierService.notify('error', `Could not delete list: ${apiErrorMessage(error)}`),
    });
  }
}
