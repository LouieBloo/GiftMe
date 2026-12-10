import { Directive, TemplateRef, ViewChild, inject } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

/** Shared plumbing for components whose template is a single `<ng-template #content>` shown in an ng-bootstrap modal. */
@Directive()
export abstract class TemplateModal {
  @ViewChild('content', { static: true }) protected content: TemplateRef<unknown>;
  protected modalService = inject(NgbModal);

  open(): void {
    // ng-bootstrap marks the rest of the page aria-hidden; a still-focused opener button would be hidden while focused.
    (document.activeElement as HTMLElement | null)?.blur();
    this.modalService.open(this.content, { centered: true });
  }

  protected close(): void {
    this.modalService.dismissAll();
  }
}
