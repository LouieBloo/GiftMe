import { Component, OnInit, ViewChild, ElementRef, Input, ChangeDetectionStrategy } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

@Component({
    selector: 'app-delete-modal',
    templateUrl: './delete-modal.component.html',
    styleUrls: ['./delete-modal.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class DeleteModalComponent implements OnInit {

  @ViewChild('content') input: ElementRef;
  @Input('callback') callback: any;

  constructor(private modalService: NgbModal) { }

  ngOnInit() {
  }

  open() {
    this.modalService.open(this.input, { centered: true });
  }

  delete = () => {
    if(this.callback){
      this.callback();
    }
    this.modalService.dismissAll();
  }
}
