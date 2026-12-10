import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NgbNavModule } from '@ng-bootstrap/ng-bootstrap';
import { CloseComponent } from '../../buttons/close/close.component';
import { LoginComponent } from '../../users/login/login.component';
import { RegisterComponent } from '../../users/register/register.component';
import { TemplateModal } from '../template-modal';

export type AuthTab = 'registerTab' | 'loginTab';

@Component({
  selector: 'app-login-signup-modal',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [NgbNavModule, CloseComponent, LoginComponent, RegisterComponent],
  templateUrl: './login-signup-modal.component.html',
})
export class LoginSignupModalComponent extends TemplateModal {
  activeTabId: AuthTab = 'registerTab';

  override open(activeTabId: AuthTab = this.activeTabId) {
    this.activeTabId = activeTabId;
    super.open();
  }
}
