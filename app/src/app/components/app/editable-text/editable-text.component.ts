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
  /** A required field can't be emptied: blanking it restores the previous text instead of saving. */
  @Input() required = false;
  @Input() headingLevel: 'h1' | 'h2' | 'h3' | 'p' = 'p';

  readonly saved = output<string>();

  @ViewChild('input') textEl: ElementRef<HTMLTextAreaElement>;
  editing = false;
  private original: string;

  get effectiveAriaLabel(): string {
    return this.ariaLabel || this.defaultText || 'Editable text';
  }

  startEditing() {
    if (!this.editable) { return; }
    this.editing = true;
    this.original = this.text;
    setTimeout(() => {
      const el = this.textEl?.nativeElement;
      if (!el) { return; }
      el.select();
      this.autoGrow();
      // Keep the field visible once the mobile keyboard opens.
      el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    });
  }

  /** Resizes the textarea to fit its content so wrapped lines are never hidden behind an inner scroll. */
  autoGrow() {
    const el = this.textEl?.nativeElement;
    if (!el) { return; }
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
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
    if (this.required && !this.text?.trim()) {
      this.text = this.original;
      return;
    }
    this.saved.emit(this.text);
  }
}
