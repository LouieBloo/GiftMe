import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { SeoService } from './seo.service';

describe('SeoService', () => {
  let service: SeoService;
  let title: Title;
  let meta: Meta;
  let doc: Document;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([])],
    });
    service = TestBed.inject(SeoService);
    title = TestBed.inject(Title);
    meta = TestBed.inject(Meta);
    doc = TestBed.inject(DOCUMENT);
  });

  it('sets full SEO metadata, canonical link, and JSON-LD for public routes', () => {
    service.applyForUrl('/');

    expect(title.getTitle()).toContain('Gimmie Gifts');
    expect(meta.getTag('name="robots"')?.content).toContain('index, follow');
    expect(meta.getTag('property="og:title"')?.content).toContain('Gimmie Gifts');
    expect(meta.getTag('property="og:image"')?.content).toContain('/assets/img/branding/og-image.png');
    expect(meta.getTag('property="og:image:width"')?.content).toBe('1200');
    expect(meta.getTag('property="og:image:height"')?.content).toBe('630');
    expect(meta.getTag('name="twitter:card"')?.content).toBe('summary_large_image');

    const canonical = doc.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    expect(canonical?.href).toContain('/');

    const jsonLd = doc.querySelector<HTMLScriptElement>('script[type="application/ld+json"]');
    expect(jsonLd?.textContent).toContain('WebApplication');
    expect(jsonLd?.textContent).toContain('logo-square.png');
    expect(jsonLd?.textContent).not.toContain('FAQPage');
  });

  it('sets noindex and removes canonical and JSON-LD for private routes', () => {
    service.applyForUrl('/');
    service.applyForUrl('/home');

    expect(title.getTitle()).toContain('Home');
    expect(meta.getTag('name="robots"')?.content).toBe('noindex, nofollow');
    expect(doc.querySelector('link[rel="canonical"]')).toBeNull();
    expect(doc.querySelector('script[type="application/ld+json"]')).toBeNull();
  });

  it('updates head metadata safely for loaded wishlists while staying noindex', () => {
    service.updateForList({ name: 'Holiday List', ownerName: 'Sam', itemCount: 4 }, '/l/abc');

    expect(title.getTitle()).toBe("Sam's Holiday List — Gimmie Gifts");
    expect(meta.getTag('name="description"')?.content).toContain('4 gift ideas');
    expect(meta.getTag('name="robots"')?.content).toBe('noindex, nofollow');
    expect(doc.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it('sets not-found metadata when a list is missing', () => {
    service.updateForList({ notFound: true }, '/l/missing');

    expect(title.getTitle()).toContain('List Not Found');
    expect(meta.getTag('name="robots"')?.content).toBe('noindex, nofollow');
  });
});
