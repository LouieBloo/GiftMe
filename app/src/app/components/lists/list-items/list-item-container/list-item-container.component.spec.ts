import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotifierService } from 'angular-notifier';
import { of, throwError } from 'rxjs';
import { ListItemContainerComponent } from './list-item-container.component';
import { WishListService } from 'src/app/services/wish-list/wish-list.service';
import { AuthService } from 'src/app/services/auth-service/auth.service';

describe('ListItemContainerComponent reordering', () => {
  let reorder: ReturnType<typeof vi.fn>;
  let notify: ReturnType<typeof vi.fn>;

  const setup = (items: any[], editable = true) => {
    TestBed.resetTestingModule();
    reorder = vi.fn().mockReturnValue(of({}));
    notify = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: WishListService, useValue: { reorder } },
        { provide: NotifierService, useValue: { notify } },
        { provide: AuthService, useValue: { request: vi.fn().mockReturnValue(of({})) } },
      ],
    });
    const fixture = TestBed.createComponent(ListItemContainerComponent);
    fixture.componentInstance.list = { _id: 'l1', items } as any;
    fixture.componentInstance.editable = editable;
    fixture.detectChanges();
    return fixture;
  };
  const drop = (c: ListItemContainerComponent, previousIndex: number, currentIndex: number) =>
    c.dropped({ previousIndex, currentIndex } as any);
  const ids = (c: ListItemContainerComponent) => c.list.items.map(i => i._id);

  it('moves the item and saves the saved ids in the new order', () => {
    const c = setup([{ _id: 'a', name: 'a' }, { _id: 'b', name: 'b' }, { _id: 'c', name: 'c' }]).componentInstance;
    drop(c, 2, 0);
    expect(ids(c)).toEqual(['c', 'a', 'b']);
    expect(reorder).toHaveBeenCalledWith(c.list, ['c', 'a', 'b']);
  });

  it('keeps the unsaved item at the top and clamps drops above it', () => {
    const c = setup([{ name: '' }, { _id: 'a', name: 'a' }, { _id: 'b', name: 'b' }]).componentInstance;
    drop(c, 2, 0);
    expect(ids(c)).toEqual([undefined, 'b', 'a']);
    expect(reorder).toHaveBeenCalledWith(c.list, ['b', 'a']);
    expect(c.canSort(0)).toBe(false);
    expect(c.canSort(1)).toBe(true);
  });

  it('keeps several unsaved items above every saved one', () => {
    const c = setup([{ name: '' }, { name: '' }, { _id: 'a', name: 'a' }, { _id: 'b', name: 'b' }]).componentInstance;
    drop(c, 3, 1);
    expect(ids(c)).toEqual([undefined, undefined, 'b', 'a']);
    expect(reorder).toHaveBeenCalledWith(c.list, ['b', 'a']);
    expect(c.canSort(1)).toBe(false);
    expect(c.canSort(2)).toBe(true);
  });

  it('does nothing when the position is unchanged or fewer than 2 items are saved', () => {
    const c = setup([{ _id: 'a', name: 'a' }, { _id: 'b', name: 'b' }]).componentInstance;
    drop(c, 1, 1);
    expect(reorder).not.toHaveBeenCalled();
    const d = setup([{ name: '' }, { _id: 'a', name: 'a' }]).componentInstance;
    drop(d, 1, 0);
    expect(reorder).not.toHaveBeenCalled();
    expect(ids(d)).toEqual([undefined, 'a']);
  });

  it('restores the previous order and toasts an error when saving fails', () => {
    const c = setup([{ _id: 'a', name: 'a' }, { _id: 'b', name: 'b' }]).componentInstance;
    reorder.mockReturnValue(throwError(() => ({ status: 400 })));
    drop(c, 1, 0);
    expect(ids(c)).toEqual(['a', 'b']);
    expect(notify).toHaveBeenCalledWith('error', expect.stringContaining('Failed to reorder'));
  });

  it('shows handles only for saved items when editable', () => {
    const f = setup([{ name: '' }, { _id: 'a', name: 'a' }, { _id: 'b', name: 'b' }]);
    expect(f.nativeElement.querySelectorAll('.drag-handle').length).toBe(2);
    const g = setup([{ _id: 'a', name: 'a' }], false);
    expect(g.nativeElement.querySelectorAll('.drag-handle').length).toBe(0);
  });
});
