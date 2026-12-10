import { ChangeDetectionStrategy, Component, output } from '@angular/core';

@Component({
  selector: 'app-close',
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './close.component.html',
  styleUrls: ['./close.component.css'],
})
export class CloseComponent {
  readonly callback = output<void>();
}
