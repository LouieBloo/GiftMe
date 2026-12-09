import { Component, OnInit, ViewChild, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { EventService } from 'src/app/services/event/event.service';
import { PictureWithTextComponent } from '../../buttons/picture-with-text/picture-with-text.component';
import { FindModalComponent } from '../../modals/find-modal/find-modal.component';

@Component({
  selector: 'app-home',
  imports: [PictureWithTextComponent, FindModalComponent],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css'],
})
export class HomeComponent implements OnInit {
  private eventService = inject(EventService);
  private titleService = inject(Title);
  auth = inject(AuthService);

  @ViewChild('findModal') findModal: FindModalComponent;

  ngOnInit() {
    this.titleService.setTitle('Home');
  }

  findButtonClicked() {
    this.findModal.open();
  }

  registerButtonClicked() {
    this.eventService.loginModalEvent.next({ showRegister: true, callback: null });
  }
}
