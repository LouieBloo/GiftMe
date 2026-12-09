import { Component, OnInit, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing-page',
  imports: [RouterLink],
  templateUrl: './landing-page.component.html',
  styleUrls: ['./landing-page.component.css'],
})
export class LandingPageComponent implements OnInit {
  private titleService = inject(Title);

  readonly features = [
    { icon: 'alarm', text: 'Create lists with haste' },
    { icon: 'smart_button', text: 'Dummy proof interface' },
    { icon: 'face', text: 'Share lists among friends' },
  ];

  ngOnInit() {
    this.titleService.setTitle('Gimmie Gifts');
  }
}
