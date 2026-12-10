import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { WishListItemService } from './wish-list-item.service';
import { AuthService } from '../auth-service/auth.service';

describe('WishListItemService', () => {
  let service: WishListItemService;
  let request: ReturnType<typeof vi.fn>;
  const item = { _id: 'i1', name: 'Book' };

  beforeEach(() => {
    request = vi.fn().mockReturnValue(of({}));
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { request } }] });
    service = TestBed.inject(WishListItemService);
  });

  it('create / edit / delete use the item routes', () => {
    service.create(item);
    service.edit(item);
    service.delete('i1');
    expect(request).toHaveBeenNthCalledWith(1, 'post', '/wishlist/item', item);
    expect(request).toHaveBeenNthCalledWith(2, 'patch', '/wishlist/item/i1', item);
    expect(request).toHaveBeenNthCalledWith(3, 'delete', '/wishlist/item/i1');
  });

  it('get filters by owner only when given one', () => {
    service.get('u1');
    service.get();
    expect(request).toHaveBeenNthCalledWith(1, 'get', '/wishlist/item', { owner: 'u1' });
    expect(request).toHaveBeenNthCalledWith(2, 'get', '/wishlist/item');
  });

  it('claim / unclaim patch the claim routes', () => {
    service.claim(item);
    service.claim(item, 'Bob');
    service.unclaim(item);
    expect(request).toHaveBeenNthCalledWith(1, 'patch', '/wishlist/item/i1/claim', {});
    expect(request).toHaveBeenNthCalledWith(2, 'patch', '/wishlist/item/i1/claim', { guestName: 'Bob' });
    expect(request).toHaveBeenNthCalledWith(3, 'patch', '/wishlist/item/i1/unclaim', {});
  });

  it('purchase / unPurchase patch the purchase routes', () => {
    service.purchase(item);
    service.unPurchase(item);
    expect(request).toHaveBeenNthCalledWith(1, 'patch', '/wishlist/item/i1/purchase', {});
    expect(request).toHaveBeenNthCalledWith(2, 'patch', '/wishlist/item/i1/unpurchase', {});
  });

  it('getClaimed reads /wishlist/item/claimed', () => {
    service.getClaimed();
    expect(request).toHaveBeenCalledWith('get', '/wishlist/item/claimed');
  });
});
