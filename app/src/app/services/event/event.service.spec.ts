import { TestBed } from '@angular/core/testing';
import { EventService } from './event.service';

describe('EventService', () => {
  it('is a singleton that broadcasts login modal events to subscribers', () => {
    const service = TestBed.inject(EventService);
    expect(TestBed.inject(EventService)).toBe(service);

    const received: any[] = [];
    service.loginModalEvent.subscribe(e => received.push(e));
    service.loginModalEvent.next({ showRegister: true, callback: null });

    expect(received).toEqual([{ showRegister: true, callback: null }]);
  });

  it('broadcasts claimed item and welcome events', () => {
    const service = TestBed.inject(EventService);
    const claimed = vi.fn();
    const welcome = vi.fn();
    service.userClaimedItem.subscribe(claimed);
    service.welcomeModalEvent.subscribe(welcome);

    service.userClaimedItem.next({ listId: 'l1' });
    service.welcomeModalEvent.next();

    expect(claimed).toHaveBeenCalledWith({ listId: 'l1' });
    expect(welcome).toHaveBeenCalledTimes(1);
  });
});
