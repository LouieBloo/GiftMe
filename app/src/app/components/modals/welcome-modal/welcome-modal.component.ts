import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TemplateModal } from '../template-modal';

@Component({
  selector: 'app-welcome-modal',
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './welcome-modal.component.html',
  styleUrls: ['./welcome-modal.component.css'],
})
export class WelcomeModalComponent extends TemplateModal {
  /** Slight delay so the welcome lands after the login modal has finished closing. */
  override open() {
    setTimeout(() => {
      (document.activeElement as HTMLElement | null)?.blur();
      this.modalService.open(this.content, { centered: true, windowClass: 'welcomeModalWindowClass' });
    }, 500);
  }
}
