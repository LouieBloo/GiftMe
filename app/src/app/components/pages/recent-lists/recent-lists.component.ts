import { Component, OnInit, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { WishList } from 'src/app/models/wish-list';
import { EngagementService } from 'src/app/services/engagement/engagement.service';
import { LoadingSpinnerComponent } from '../../app/loading-spinner/loading-spinner.component';
import { ListOverviewItemComponent } from '../../lists/list-overview-item/list-overview-item.component';

@Component({
  selector: 'app-recent-lists',
  imports: [LoadingSpinnerComponent, ListOverviewItemComponent],
  templateUrl: './recent-lists.component.html',
  styleUrls: ['./recent-lists.component.css'],
})
export class RecentListsComponent implements OnInit {
  private engagementService = inject(EngagementService);
  private titleService = inject(Title);

  recentLists: WishList[] = [];
  loading = true;

  ngOnInit() {
    this.titleService.setTitle('Recent Lists');

    this.engagementService.getLists().subscribe({
      next: result => {
        this.recentLists = result ?? [];
        this.loading = false;
      },
      error: error => {
        console.error('Error fetching recent lists: ', error);
        this.loading = false;
      },
    });
  }
}
