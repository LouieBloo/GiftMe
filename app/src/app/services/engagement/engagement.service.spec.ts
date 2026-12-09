import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { EngagementService } from './engagement.service';
import { AuthService } from '../auth-service/auth.service';

describe('EngagementService', () => {
  it('getLists requests up to 20 engagement lists', () => {
    const request = vi.fn().mockReturnValue(of([]));
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { request } }] });

    TestBed.inject(EngagementService).getLists();

    expect(request).toHaveBeenCalledWith('get', '/engagement/list', { limit: 20 });
  });
});
