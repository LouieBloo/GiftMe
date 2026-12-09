import { Component, OnInit, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-picture-with-text-small',
    templateUrl: './picture-with-text-small.component.html',
    styleUrls: ['./picture-with-text-small.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class PictureWithTextSmallComponent implements OnInit {

  @Input() pictureUrl :string;
  @Input() text :string;
  @Input() icon :string;
  @Input() fontColor :string;
  @Input() borderColor :string;
  @Output() callback: EventEmitter<any> = new EventEmitter();

  constructor() { }

  ngOnInit() {
  }

  clicked(){
    this.callback.emit();
  }

}
