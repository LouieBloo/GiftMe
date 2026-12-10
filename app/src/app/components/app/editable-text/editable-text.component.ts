import { ChangeDetectionStrategy, Component, ElementRef, Input, ViewChild, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgStyle } from '@angular/common';
import { AutofocusDirective } from 'src/app/directives/autofocus/autofocus.directive';

/** Text that turns into a textarea when tapped, emitting `saved` with the new value once editing finishes. */
@Component({
  selector: 'app-editable-text',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [FormsModule, NgStyle, AutofocusDirective],
  templateUrl: './editable-text.component.html',
  styleUrls: ['./editable-text.component.css'],
})
export class EditableTextComponent {
  /** Placeholder shown to the owner while the text is empty. */
  @Input('default') defaultText: string;
  @Input() fontSize: string;
  @Input() fontColor: string;
  @Input() width: string;
  @Input() editable: boolean;
  @Input() hyphen: boolean;
  @Input() textAlign = 'center';
  @Input() text: string;
  @Input() ariaLabel?: string;
  @Input() headingLevel: 'h1' | 'h2' | 'h3' | 'p' = 'p';

  readonly saved = output<string>();

  @ViewChild('input') textEl: ElementRef<HTMLTextAreaElement>;
  editing = false;

  get effectiveAriaLabel(): string {
    return this.ariaLabel || this.defaultText || 'Editable text';
  }

  startEditing() {
    if (!this.editable) { return; }
    this.editing = true;
    setTimeout(() => this.textEl?.nativeElement.select());
  }

  onSpaceKey(event: Event) {
    if (!this.editable) { return; }
    event.preventDefault();
    this.startEditing();
  }

  finishEditing() {
    // Enter and the resulting blur both land here; only report once.
    if (!this.editing) { return; }
    this.editing = false;
    this.saved.emit(this.text);
  }
}
