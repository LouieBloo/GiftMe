import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { WishListService } from './wish-list.service';
import { AuthService } from '../auth-service/auth.service';

describe('WishListService', () => {
  let service: WishListService;
  let request: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    request = vi.fn().mockReturnValue(of({}));
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { request } }] });
    service = TestBed.inject(WishListService);
  });

  const list = { _id: 'l1', name: 'Birthday' } as any;

  it('create posts the list to /wishlist', () => {
    service.create(list);
    expect(request).toHaveBeenCalledWith('post', '/wishlist', list);
  });

  it('edit patches only the editable fields to /wishlist/:id', () => {
    service.edit({ ...list, shareToken: 'secret', visibility: 'link' });
    expect(request).toHaveBeenCalledWith('patch', '/wishlist/l1', { name: 'Birthday', address: undefined, finishDate: undefined });
  });

  it('manages sharing through the list route', () => {
    service.setVisibility(list, 'link');
    service.regenerateShareToken(list);
    service.getShared('tok en');
    expect(request).toHaveBeenNthCalledWith(1, 'patch', '/wishlist/l1', { visibility: 'link' });
    expect(request).toHaveBeenNthCalledWith(2, 'patch', '/wishlist/l1', { regenerateShareToken: true });
    expect(request).toHaveBeenNthCalledWith(3, 'get', '/wishlist/shared/tok%20en');
  });

  it('reorder puts the ids to /wishlist/:id/order', () => {
    service.reorder(list, ['a', 'b']);
    expect(request).toHaveBeenCalledWith('put', '/wishlist/l1/order', { items: ['a', 'b'] });
  });

  it('get queries with params when provided', () => {
    service.get({ owner: 'u1' });
    expect(request).toHaveBeenCalledWith('post', '/wishlist/query', { owner: 'u1' });
  });

  it('get queries without params otherwise', () => {
    service.get();
    expect(request).toHaveBeenCalledWith('post', '/wishlist/query');
  });

  it('getSingle / delete hit the id routes', () => {
    service.getSingle('l1');
    service.delete('l1');
    expect(request).toHaveBeenNthCalledWith(1, 'get', '/wishlist/l1');
    expect(request).toHaveBeenNthCalledWith(2, 'delete', '/wishlist/l1');
  });

  it('manages subscribers on /wishlist/:id/subscriber', () => {
    service.addSubscriber(list);
    service.deleteSubscriber(list);
    expect(request).toHaveBeenNthCalledWith(1, 'post', '/wishlist/l1/subscriber', list);
    expect(request).toHaveBeenNthCalledWith(2, 'delete', '/wishlist/l1/subscriber');
  });

  it('returns the observable from AuthService', () => {
    const result$ = of({ ok: 1 });
    request.mockReturnValue(result$);
    expect(service.getSingle('l1')).toBe(result$);
  });
});
