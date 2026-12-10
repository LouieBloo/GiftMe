import { ChangeDetectionStrategy, Component, ViewChild, inject } from '@angular/core';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { EventService } from 'src/app/services/event/event.service';
import { PictureWithTextComponent } from '../../buttons/picture-with-text/picture-with-text.component';
import { FindModalComponent } from '../../modals/find-modal/find-modal.component';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [PictureWithTextComponent, FindModalComponent],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css'],
})
export class HomeComponent {
  private eventService = inject(EventService);
  auth = inject(AuthService);

  @ViewChild('findModal') findModal: FindModalComponent;

  findButtonClicked() {
    this.findModal.open();
  }

  registerButtonClicked() {
    this.eventService.loginModalEvent.next({ showRegister: true, callback: null });
  }
}
