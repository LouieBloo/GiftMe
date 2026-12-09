import { Component, OnInit, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { WishListItem } from 'src/app/models/wish-list';
import { WishListItemService } from 'src/app/services/wish-list-item/wish-list-item.service';
import { LoadingSpinnerComponent } from '../../app/loading-spinner/loading-spinner.component';
import { ListItemSingleComponent } from '../../lists/list-items/list-item-single/list-item-single.component';

@Component({
  selector: 'app-claimed-items',
  imports: [LoadingSpinnerComponent, ListItemSingleComponent],
  templateUrl: './claimed-items.component.html',
  styleUrls: ['./claimed-items.component.css'],
})
export class ClaimedItemsComponent implements OnInit {
  private itemService = inject(WishListItemService);
  private titleService = inject(Title);

  claimedItems: WishListItem[] = [];
  loading = true;

  ngOnInit() {
    this.titleService.setTitle('Claimed Items');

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
