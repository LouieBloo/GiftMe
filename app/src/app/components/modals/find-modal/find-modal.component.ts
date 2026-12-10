import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CloseComponent } from '../../buttons/close/close.component';
import { TemplateModal } from '../template-modal';

@Component({
  selector: 'app-find-modal',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [FormsModule, CloseComponent],
  templateUrl: './find-modal.component.html',
  styleUrls: ['./find-modal.component.css'],
})
export class FindModalComponent extends TemplateModal {
  private router = inject(Router);

  listId = '';
  findError: string = null;

  override open() {
    this.listId = '';
    this.findError = null;
    super.open();
  }

  /** Accepts a pasted share link (or just its token) and opens the list; the list page reports unknown links. */
  searchForList() {
    const token = this.parseToken(this.listId);
    if (!token) {
      this.findError = 'That does not look like a list link';
      return;
    }
    this.findError = null;
    this.router.navigateByUrl('/l/' + token);
    this.close();
  }

  private parseToken(input: string): string | null {
    const trimmed = input.trim().replace(/[?#].*$/, '').replace(/\/+$/, '');
    const token = trimmed.split('/').pop();
    return token && /^[A-Za-z0-9_-]{16,64}$/.test(token) ? token : null;
  }
}
