import { Component, OnInit, ViewChild, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { NgbTooltip, NgbTooltipModule } from '@ng-bootstrap/ng-bootstrap';
import { copyToClipboard } from 'src/app/utils/clipboard';

@Component({
  selector: 'app-contact',
  imports: [NgbTooltipModule],
  templateUrl: './contact.component.html',
  styleUrls: ['./contact.component.css'],
})
export class ContactComponent implements OnInit {
  private titleService = inject(Title);

  readonly email = 'giftgimmie@gmail.com';

  @ViewChild('copiedTooltip') copiedTooltip: NgbTooltip;

  ngOnInit() {
    this.titleService.setTitle('Contact');
  }

  async copyEmail() {
    await copyToClipboard(this.email);
    this.copiedTooltip.open();
    setTimeout(() => this.copiedTooltip?.close(), 2000);
  }
}
