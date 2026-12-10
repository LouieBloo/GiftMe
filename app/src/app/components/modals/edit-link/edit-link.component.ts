import { ChangeDetectionStrategy, Component, Input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { WishListItem } from 'src/app/models/wish-list';
import { CloseComponent } from '../../buttons/close/close.component';
import { TemplateModal } from '../template-modal';

@Component({
  selector: 'app-edit-link',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [FormsModule, CloseComponent],
  templateUrl: './edit-link.component.html',
  styleUrls: ['./edit-link.component.css'],
})
export class EditLinkComponent extends TemplateModal {
  @Input() item: WishListItem;
  readonly saved = output<void>();

  /** Edited in a copy so dismissing the modal doesn't leave an unsaved change on the item. */
  link = '';

  override open() {
    this.link = this.item.link ?? '';
    super.open();
  }

  save() {
    this.item.link = this.normalizeUrl(this.link);
    this.saved.emit();
    this.close();
  }

  /** Links without a scheme would otherwise be treated as relative paths by the browser. */
  private normalizeUrl(url: string): string {
    const trimmed = url.trim();
    return trimmed && !/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? `https://${trimmed}` : trimmed;
  }
}
