import { ChangeDetectionStrategy, Component, ViewChild } from '@angular/core';
import { NgbTooltip, NgbTooltipModule } from '@ng-bootstrap/ng-bootstrap';
import { copyToClipboard } from 'src/app/utils/clipboard';

@Component({
  selector: 'app-contact',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [NgbTooltipModule],
  templateUrl: './contact.component.html',
  styleUrls: ['./contact.component.css'],
})
export class ContactComponent {
  readonly email = 'giftgimmie@gmail.com';

  @ViewChild('copiedTooltip') copiedTooltip: NgbTooltip;

  async copyEmail() {
    await copyToClipboard(this.email);
    this.copiedTooltip.open();
    setTimeout(() => this.copiedTooltip?.close(), 2000);
  }
}
