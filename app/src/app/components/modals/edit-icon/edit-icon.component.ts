import { ChangeDetectionStrategy, Component, Input, OnInit, inject, output } from '@angular/core';
import { IconsService } from 'src/app/services/icons/icons.service';
import { WishListItem } from 'src/app/models/wish-list';
import { CloseComponent } from '../../buttons/close/close.component';
import { TemplateModal } from '../template-modal';

@Component({
  selector: 'app-edit-icon',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CloseComponent],
  templateUrl: './edit-icon.component.html',
  styleUrls: ['./edit-icon.component.css'],
})
export class EditIconComponent extends TemplateModal implements OnInit {
  @Input() item: WishListItem;
  readonly saved = output<void>();

  private iconService = inject(IconsService);
  private static readonly PAGE_SIZE = 60;

  defaultIcons: string[] = [];
  allIcons: string[] = [];
  query = '';
  limit = EditIconComponent.PAGE_SIZE;
  loadingAll = false;

  ngOnInit() {
    this.iconService.get(icons => this.defaultIcons = icons ?? []);
  }

  /** Icons to render: the defaults until the user searches, then matches only, a page at a time. */
  get filtered(): string[] {
    const q = this.query.trim().toLowerCase().replace(/\s+/g, '_');
    return q ? this.allIcons.filter(i => i.includes(q)) : this.defaultIcons;
  }

  get visible(): string[] {
    return this.filtered.slice(0, this.limit);
  }

  onSearch(value: string) {
    this.query = value;
    this.limit = EditIconComponent.PAGE_SIZE;
    if (value.trim() && !this.allIcons.length && !this.loadingAll) {
      this.loadingAll = true;
      this.iconService.getAll(icons => {
        this.allIcons = icons;
        this.loadingAll = false;
      });
    }
  }

  showMore() {
    this.limit += EditIconComponent.PAGE_SIZE;
  }

  iconClicked(iconName: string) {
    this.item.icon = iconName;
    this.saved.emit();
    this.close();
  }
}
