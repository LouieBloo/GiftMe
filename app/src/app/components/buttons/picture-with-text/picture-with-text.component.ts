import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';

/** A large tile button. Renders a link when `route` is set, otherwise a button that emits `callback`. */
@Component({
  selector: 'app-picture-with-text',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './picture-with-text.component.html',
  styleUrls: ['./picture-with-text.component.css'],
})
export class PictureWithTextComponent {
  readonly pictureUrl = input<string>();
  readonly text = input<string>();
  readonly route = input<string>();
  readonly icon = input<string>();
  readonly callback = output<void>();
}
