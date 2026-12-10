import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { CloseComponent } from '../../buttons/close/close.component';
import { TemplateModal } from '../template-modal';

@Component({
  selector: 'app-delete-modal',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CloseComponent],
  templateUrl: './delete-modal.component.html',
})
export class DeleteModalComponent extends TemplateModal {
  readonly confirmed = output<void>();

  confirm() {
    this.confirmed.emit();
    this.close();
  }
}
