import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { catchError, combineLatest, finalize, map, of, switchMap } from 'rxjs';
import { NotifierService } from 'angular-notifier';
import { apiErrorMessage } from 'src/app/utils/api-error';
import { WishList } from 'src/app/models/wish-list';
import { SearchParameter } from 'src/app/models/auth';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { EventService } from 'src/app/services/event/event.service';
import { UserService } from 'src/app/services/user/user.service';
import { WishListService } from 'src/app/services/wish-list/wish-list.service';
import { LoadingSpinnerComponent } from '../../app/loading-spinner/loading-spinner.component';
import { ListOverviewItemComponent } from '../../lists/list-overview-item/list-overview-item.component';

@Component({
  selector: 'app-my-lists',
  imports: [LoadingSpinnerComponent, ListOverviewItemComponent],
  templateUrl: './my-lists.component.html',
  styleUrls: ['./my-lists.component.css'],
})
export class MyListsComponent implements OnInit {
  private auth = inject(AuthService);
  private eventService = inject(EventService);
  private wishListService = inject(WishListService);
  private userService = inject(UserService);
  private route = inject(ActivatedRoute);
  private titleService = inject(Title);
  private notifierService = inject(NotifierService);
  private destroyRef = inject(DestroyRef);

  allLists: WishList[] = [];
  /** Whose lists are shown: the signed-in user's own (editable) or another user's (read only). */
  editable = true;
  userName = 'Loading...';
  loading = true;

  ngOnInit() {
    this.titleService.setTitle('My Lists');

    combineLatest([this.route.paramMap, this.auth.userDetailsSubject]).pipe(
      switchMap(([params]) => {
        this.loading = true;
        const ownerId = params.get('id');
        this.editable = !ownerId || ownerId == this.auth.getUserID();
        if (!this.editable) {
          this.loadOwnerName(ownerId);
        }
        return this.fetchLists(this.editable ? this.auth.getUserID() : ownerId);
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(lists => this.allLists = lists);
  }

  private fetchLists(ownerId: string, showEditHint = false) {
    const params: SearchParameter = { sort: '-dateCreated', owner: ownerId };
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

  private loadOwnerName(ownerId: string) {
    this.userName = 'Loading...';
    this.userService.get(ownerId).subscribe({
      next: user => this.userName = user.name,
      error: error => {
        console.error('Error getting user: ', error);
        this.userName = 'Failed to Load';
      },
    });
  }

  createList() {
    if (!this.auth.isLoggedIn()) {
      // Create the list as soon as the user has logged in or registered.
      this.eventService.loginModalEvent.next({ callback: () => this.createList(), showRegister: true });
      return;
    }
    this.wishListService.create({}).subscribe({
      next: () => this.fetchLists(this.auth.getUserID(), true).subscribe(lists => this.allLists = lists),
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
