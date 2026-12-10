import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { NotifierService } from 'angular-notifier';
import { AuthService } from './services/auth-service/auth.service';
import { WishListService } from './services/wish-list/wish-list.service';
import { WishListItemService } from './services/wish-list-item/wish-list-item.service';
import { LandingPageComponent } from './components/pages/landing-page/landing-page.component';
import { HomeComponent } from './components/pages/home/home.component';
import { ContactComponent } from './components/pages/contact/contact.component';
import { ListPageComponent } from './components/pages/list-page/list-page.component';
import { ListOverviewItemComponent } from './components/lists/list-overview-item/list-overview-item.component';
import { ListItemSingleComponent } from './components/lists/list-items/list-item-single/list-item-single.component';
import { EditableTextComponent } from './components/app/editable-text/editable-text.component';
import { LoginSignupModalComponent } from './components/modals/login-signup-modal/login-signup-modal.component';
import { EditLinkComponent } from './components/modals/edit-link/edit-link.component';

/** Renders the real templates so wiring mistakes (missing imports, bad bindings) fail here rather than in the browser. */
describe('component smoke tests', () => {
  const auth = {
    isLoggedIn: () => true,
    getUserID: () => 'u1',
    userDetailsSubject: of({ _id: 'u1' }),
    request: () => of([]),
  };
  const list = {
    _id: 'l1', name: 'Birthday', owner: { _id: 'u1', name: 'ann' }, isOwner: true,
    items: [{ _id: 'i1', name: 'Book', listId: 'l1' }],
  };
  const wishLists = { getSingle: vi.fn(() => of([list])), edit: vi.fn(() => of({})) };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
        { provide: WishListService, useValue: wishLists },
        { provide: WishListItemService, useValue: {} },
        { provide: NotifierService, useValue: { notify: vi.fn() } },
      ],
    });
  });

  function render<T>(type: new (...args: any[]) => T, inputs: Partial<T> = {}) {
    const fixture = TestBed.createComponent(type);
    Object.assign(fixture.componentInstance as any, inputs);
    fixture.detectChanges();
    return fixture;
  }

  it('renders the landing page with semantic heading and sized hero image', () => {
    const el = render(LandingPageComponent).nativeElement as HTMLElement;
    expect(el.querySelectorAll('li').length).toBe(3);
    expect(el.querySelector('h1')?.textContent).toContain('Forever Free Gift Registry');
    const img = el.querySelector('img');
    expect(img?.getAttribute('width')).toBe('1018');
    expect(img?.getAttribute('height')).toBe('380');
  });

  it('renders the home tiles as links when logged in', () => {
    const el = render(HomeComponent).nativeElement as HTMLElement;
    expect(el.querySelectorAll('a.tile').length).toBe(2);
  });

  it('renders the contact page', () => {
    expect(render(ContactComponent).nativeElement.textContent).toContain('giftgimmie@gmail.com');
  });

  it('renders an owned list with its items and edit controls', async () => {
    const fixture = render(ListPageComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(fixture.componentInstance.isMyList).toBe(true);
    expect(el.textContent).toContain('Birthday');
    expect(el.querySelectorAll('app-list-item-single').length).toBe(1);
    expect(el.textContent).toContain('Create Item');
  });

  it('shows a not-found message when the list is missing', async () => {
    wishLists.getSingle.mockReturnValueOnce(of([]));
    const fixture = render(ListPageComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('List not found');
  });

  it('renders list overview cards for owners and visitors', () => {
    const owner = render(ListOverviewItemComponent, { list: list as any, editable: true }).nativeElement as HTMLElement;
    expect(owner.textContent).toContain('Edit');
    const visitor = render(ListOverviewItemComponent, { list: list as any, editable: false }).nativeElement as HTMLElement;
    expect(visitor.textContent).toContain('by Ann');
  });

  it('renders an item with a claim button for visitors', () => {
    const el = render(ListItemSingleComponent, { item: { _id: 'i1', name: 'Book' } as any, editable: false }).nativeElement as HTMLElement;
    expect(el.textContent).toContain('Claim');
  });

  it('emits trimmed text once when editable text is saved', () => {
    const fixture = render(EditableTextComponent, { text: 'old', editable: true });
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);

    fixture.componentInstance.startEditing();
    fixture.detectChanges();
    fixture.componentInstance.text = 'new';
    fixture.componentInstance.finishEditing();
    fixture.componentInstance.finishEditing();

    expect(saved).toHaveBeenCalledTimes(1);
    expect(saved).toHaveBeenCalledWith('new');
  });

  it('opens the auth modal on either tab', () => {
    const fixture = render(LoginSignupModalComponent);
    const appRef = TestBed.inject(ApplicationRef);
    fixture.componentInstance.open('loginTab');
    appRef.tick();
    expect(document.body.textContent).toContain('Welcome back!');
    fixture.componentInstance.open('registerTab');
    appRef.tick();
    expect(document.body.textContent).toContain("Let's get you signed up!");
  });

  it('edit link normalizes urls without a scheme and does not mutate until saved', () => {
    const item: any = { link: 'old.com' };
    const fixture = render(EditLinkComponent, { item });
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);

    fixture.componentInstance.open();
    fixture.componentInstance.link = 'example.com/gift';
    expect(item.link).toBe('old.com');

    fixture.componentInstance.save();
    expect(item.link).toBe('https://example.com/gift');
    expect(saved).toHaveBeenCalled();
  });
});
