import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { IconsService } from './icons.service';
import { AuthService } from '../auth-service/auth.service';

describe('IconsService', () => {
  let service: IconsService;
  let response$: Subject<any>;
  let request: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    response$ = new Subject();
    request = vi.fn().mockReturnValue(response$);
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { request } }] });
    service = TestBed.inject(IconsService);
  });

  it('fetches icons from the api and hands them to the callback', () => {
    const cb = vi.fn();
    service.get(cb);

    expect(request).toHaveBeenCalledWith('get', '/wishlist/item/icons');
    expect(cb).not.toHaveBeenCalled();

    response$.next(['cake', 'gift']);

    expect(cb).toHaveBeenCalledWith(['cake', 'gift']);
  });

  it('coalesces concurrent callers into a single request', () => {
    const a = vi.fn();
    const b = vi.fn();
    service.get(a);
    service.get(b);

    expect(request).toHaveBeenCalledTimes(1);

    response$.next(['cake']);

    expect(a).toHaveBeenCalledWith(['cake']);
    expect(b).toHaveBeenCalledWith(['cake']);
  });

  it('clears pending callbacks and the waiting flag after a response', () => {
    service.get(vi.fn());
    response$.next(['cake']);

    expect(service.waitingForCache).toBe(false);
    expect(service.callbacks).toEqual([]);
    expect(service.savedIcons).toEqual(['cake']);
  });
});

describe('IconsService caching', () => {
  it('serves cached icons within the ttl and refetches after it', () => {
    vi.useFakeTimers();
    const request = vi.fn().mockReturnValue({ subscribe: (o: any) => o.next(['cake']) });
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { request } }] });
    const service = TestBed.inject(IconsService);

    service.get(vi.fn());
    service.get(vi.fn());
    expect(request).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(61000);
    service.get(vi.fn());
    expect(request).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('recovers when the request fails', () => {
    const request = vi.fn().mockReturnValue({ subscribe: (o: any) => o.error(new Error('x')) });
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { request } }] });
    const service = TestBed.inject(IconsService);
    const cb = vi.fn();

    service.get(cb);

    expect(cb).toHaveBeenCalledWith([]);
    expect(service.waitingForCache).toBe(false);
  });
});
