import { Component, Input, OnInit, ViewChild, inject, output } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NgbTooltip } from '@ng-bootstrap/ng-bootstrap';
import { NotifierService } from 'angular-notifier';
import { WishList } from 'src/app/models/wish-list';
import { copyToClipboard } from 'src/app/utils/clipboard';
import { environment } from '../../../../environments/environment';
import { DeleteModalComponent } from '../../modals/delete-modal/delete-modal.component';

@Component({
  selector: 'app-list-overview-item',
  imports: [RouterLink, TitleCasePipe, NgbTooltip, DeleteModalComponent],
  templateUrl: './list-overview-item.component.html',
  styleUrls: ['./list-overview-item.component.css'],
})
export class ListOverviewItemComponent implements OnInit {
  private notifierService = inject(NotifierService);

  @Input() list: WishList;
  @Input() editable: boolean;
  readonly deleted = output<WishList>();

  @ViewChild('editButton') editButton: NgbTooltip;

  /** Newly created lists point the owner at the Edit button. */
  get showEditHint() {
    return !!(this.editable && this.list?.showToolTip);
  }

  ngOnInit() {
    if (this.showEditHint) {
      // Wait for the Edit button to render before opening its tooltip.
      setTimeout(() => this.editButton?.open(), 100);
    }
  }

  async share() {
    await copyToClipboard(`${environment.appUrl}/wishlists/${this.list._id}`);
    this.notifierService.notify('success', 'Share Link Copied To Clipboard');
  }
}
