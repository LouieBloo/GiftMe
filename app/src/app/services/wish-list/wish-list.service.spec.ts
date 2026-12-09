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

  it('edit patches /wishlist/:id', () => {
    service.edit(list);
    expect(request).toHaveBeenCalledWith('patch', '/wishlist/l1', list);
  });

  it('get queries with params when provided', () => {
    service.get({ owner: 'u1' });
    expect(request).toHaveBeenCalledWith('post', '/wishlist/query', { owner: 'u1' });
  });

  it('get queries without params otherwise', () => {
    service.get();
    expect(request).toHaveBeenCalledWith('post', '/wishlist/query');
  });

  it('getExists / getSingle / delete hit the id routes', () => {
    service.getExists('l1');
    service.getSingle('l1');
    service.delete('l1');
    expect(request).toHaveBeenNthCalledWith(1, 'get', '/wishlist/l1/exists');
    expect(request).toHaveBeenNthCalledWith(2, 'get', '/wishlist/l1');
    expect(request).toHaveBeenNthCalledWith(3, 'delete', '/wishlist/l1');
  });

  it('manages subscribers on /wishlist/:id/subscriber', () => {
    service.addSubscriber(list);
    service.deleteSubscriber(list);
    expect(request).toHaveBeenNthCalledWith(1, 'post', '/wishlist/l1/subscriber', list);
    expect(request).toHaveBeenNthCalledWith(2, 'delete', '/wishlist/l1/subscriber', list);
  });

  it('returns the observable from AuthService', () => {
    const result$ = of({ ok: 1 });
    request.mockReturnValue(result$);
    expect(service.getSingle('l1')).toBe(result$);
  });
});
