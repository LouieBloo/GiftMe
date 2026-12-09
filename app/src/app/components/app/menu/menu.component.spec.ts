import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { MenuComponent } from './menu.component';
import { AuthService } from 'src/app/services/auth-service/auth.service';

describe('MenuComponent', () => {
  const auth = { logout: vi.fn() };

  beforeEach(async () => {
    auth.logout.mockClear();
    await TestBed.configureTestingModule({
      imports: [MenuComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    }).compileComponents();
  });

  it('renders the navigation links', () => {
    const fixture = TestBed.createComponent(MenuComponent);
    fixture.detectChanges();
    const links = fixture.nativeElement.querySelectorAll('a');
    expect(links.length).toBe(6);
  });

  it('logout signs out and returns to the landing page', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(MenuComponent);

    fixture.componentInstance.logout();

    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/');
  });
});
