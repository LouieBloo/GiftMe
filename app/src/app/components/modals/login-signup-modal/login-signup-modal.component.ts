import { Component, OnInit, ViewChild, ElementRef, ChangeDetectionStrategy } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

@Component({
    selector: 'app-login-signup-modal',
    templateUrl: './login-signup-modal.component.html',
    styleUrls: ['./login-signup-modal.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class LoginSignupModalComponent implements OnInit {

  @ViewChild('content') input: ElementRef;

  activeTabId:string = "registerTab";

  constructor(private modalService: NgbModal) { }

  ngOnInit() {
  }

  open(activeTabId:string){
    this.activeTabId = activeTabId;
    this.modalService.open(this.input, { centered: true });
  }

}
