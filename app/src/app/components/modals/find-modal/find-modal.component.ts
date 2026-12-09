import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { WishListService } from 'src/app/services/wish-list/wish-list.service';
import { CloseComponent } from '../../buttons/close/close.component';
import { TemplateModal } from '../template-modal';

@Component({
  selector: 'app-find-modal',
  imports: [FormsModule, CloseComponent],
  templateUrl: './find-modal.component.html',
  styleUrls: ['./find-modal.component.css'],
})
export class FindModalComponent extends TemplateModal {
  private router = inject(Router);
  private wishListService = inject(WishListService);

  listId = '';
  findError: string = null;

  override open() {
    this.listId = '';
    this.findError = null;
    super.open();
  }

  searchForList() {
    const id = this.listId.trim();
    if (!id) { return; }

    this.findError = null;
    this.wishListService.getExists(id).subscribe({
      next: () => {
        this.router.navigateByUrl('/wishlists/' + id);
        this.close();
      },
      error: () => this.findError = 'List not found',
    });
  }
}
