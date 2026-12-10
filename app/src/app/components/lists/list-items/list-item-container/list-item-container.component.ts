import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { WishList, WishListItem } from 'src/app/models/wish-list';
import { ListItemSingleComponent } from '../list-item-single/list-item-single.component';

@Component({
  selector: 'app-list-item-container',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ListItemSingleComponent],
  templateUrl: './list-item-container.component.html',
  styleUrls: ['./list-item-container.component.css'],
})
export class ListItemContainerComponent {
  @Input() list: WishList = null;
  @Input() editable: boolean;

  createItem() {
    this.list.items.unshift({ listId: this.list._id });
  }

  itemDeleted(item: WishListItem) {
    const index = this.list.items.indexOf(item);
    if (index >= 0) {
      this.list.items.splice(index, 1);
    }
  }
}
