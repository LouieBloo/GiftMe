import { ChangeDetectionStrategy, Component, Input, OnInit, inject } from '@angular/core';
import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { NotifierService } from 'angular-notifier';
import { WishListService } from 'src/app/services/wish-list/wish-list.service';
import { apiErrorMessage } from 'src/app/utils/api-error';
import { WishList, WishListItem } from 'src/app/models/wish-list';
import { ListItemSingleComponent } from '../list-item-single/list-item-single.component';

@Component({
  selector: 'app-list-item-container',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ListItemSingleComponent, CdkDropList, CdkDrag],
  templateUrl: './list-item-container.component.html',
  styleUrls: ['./list-item-container.component.css'],
})
export class ListItemContainerComponent implements OnInit {
  private wishListService = inject(WishListService);
  private notifierService = inject(NotifierService);

  @Input() list: WishList = null;
  @Input() editable: boolean;

  /** Set once the rows have faded in, so moving a row in the DOM (reorder, revert) doesn't replay the fade. */
  settled = false;

  ngOnInit() {
    setTimeout(() => this.settled = true, 800);
  }

  createItem() {
    this.list.items.unshift({ listId: this.list._id });
  }

  itemDeleted(item: WishListItem) {
    const index = this.list.items.indexOf(item);
    if (index >= 0) {
      this.list.items.splice(index, 1);
    }
  }

  /** Unsaved items are pinned at the top, so nothing may be sorted above the first saved one. */
  private get firstMovable() {
    const index = this.list.items.findIndex(i => i._id);
    return index < 0 ? this.list.items.length : index;
  }

  canSort = (index: number) => index >= this.firstMovable;

  dropped(event: CdkDragDrop<unknown>) {
    const from = event.previousIndex;
    const to = Math.max(event.currentIndex, this.firstMovable);
    if (from === to || from < this.firstMovable) { return; }

    if (this.list.items.filter(i => i._id).length < 2) { return; }

    const previous = [...this.list.items];
    moveItemInArray(this.list.items, from, to);
    const ids = this.list.items.filter(i => i._id).map(i => i._id);

    this.wishListService.reorder(this.list, ids).subscribe({
      error: error => {
        this.list.items.splice(0, this.list.items.length, ...previous);
        this.notifierService.notify('error', `Failed to reorder items: ${apiErrorMessage(error)}`);
      },
    });
  }
}
