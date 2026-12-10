import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { WishListItem } from 'src/app/models/wish-list';
import { WishListItemService } from 'src/app/services/wish-list-item/wish-list-item.service';
import { LoadingSpinnerComponent } from '../../app/loading-spinner/loading-spinner.component';
import { ListItemSingleComponent } from '../../lists/list-items/list-item-single/list-item-single.component';

@Component({
  selector: 'app-claimed-items',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [LoadingSpinnerComponent, ListItemSingleComponent],
  templateUrl: './claimed-items.component.html',
  styleUrls: ['./claimed-items.component.css'],
})
export class ClaimedItemsComponent implements OnInit {
  private itemService = inject(WishListItemService);

  claimedItems: WishListItem[] = [];
  loading = true;

  ngOnInit() {
    this.itemService.getClaimed().subscribe({
      next: result => {
        this.claimedItems = result ?? [];
        this.loading = false;
      },
      error: error => {
        console.error('Error fetching claimed Items: ', error);
        this.loading = false;
      },
    });
  }
}
