import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing-page',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterLink],
  templateUrl: './landing-page.component.html',
  styleUrls: ['./landing-page.component.css'],
})
export class LandingPageComponent {
  readonly features = [
    { icon: 'alarm', text: 'Create lists with haste' },
    { icon: 'smart_button', text: 'Dummy proof interface' },
    { icon: 'face', text: 'Share lists among friends' },
  ];
}
