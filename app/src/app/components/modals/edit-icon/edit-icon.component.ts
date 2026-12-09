import { Component, Input, OnInit, inject, output } from '@angular/core';
import { IconsService } from 'src/app/services/icons/icons.service';
import { WishListItem } from 'src/app/models/wish-list';
import { CloseComponent } from '../../buttons/close/close.component';
import { TemplateModal } from '../template-modal';

@Component({
  selector: 'app-edit-icon',
  imports: [CloseComponent],
  templateUrl: './edit-icon.component.html',
  styleUrls: ['./edit-icon.component.css'],
})
export class EditIconComponent extends TemplateModal implements OnInit {
  @Input() item: WishListItem;
  readonly saved = output<void>();

  private iconService = inject(IconsService);
  allIcons: string[] = [];

  ngOnInit() {
    this.iconService.get(icons => this.allIcons = icons ?? []);
  }

  iconClicked(iconName: string) {
    this.item.icon = iconName;
    this.saved.emit();
    this.close();
  }
}
