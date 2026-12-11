import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import {
  SEO_ROUTES,
  SEO_SITE,
  SeoRouteConfig,
  buildSiteJsonLd,
  normalizeOrigin,
  resolveRouteSeo
} from '@giftme/shared';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SeoService {
  private title = inject(Title);
  private meta = inject(Meta);
  private doc = inject(DOCUMENT);
  private router = inject(Router);
  private initialized = false;

  private get origin(): string {
    return normalizeOrigin(environment.appUrl || SEO_SITE.defaultOrigin);
  }

  /** Starts syncing document head metadata on every Angular navigation. */
  init() {
    if (this.initialized) return;
    this.initialized = true;

    this.applyForUrl(this.router.url || '/');
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(event => this.applyForUrl(event.urlAfterRedirects || event.url));
  }

  applyForUrl(url: string) {
    const cleanPath = (url || '/').split(/[?#]/)[0] || '/';
    const route = resolveRouteSeo(cleanPath);
    this.update(route, cleanPath);
  }

  update(route: SeoRouteConfig, pathname?: string) {
    const base = this.origin;
    const cleanPath = (pathname || route.path || '/').split(/[?#]/)[0] || '/';
    const canonicalUrl = route.path === '/' ? `${base}/` : `${base}${route.path}`;
    const ogUrl = cleanPath === '/' ? `${base}/` : `${base}${cleanPath}`;
    const ogImage = `${base}${SEO_SITE.ogImagePath}`;
    const robots = route.indexable
      ? 'index, follow, max-image-preview:large, max-snippet:-1'
      : 'noindex, nofollow';

    this.title.setTitle(route.title);

    this.meta.updateTag({ name: 'description', content: route.description });
    this.meta.updateTag({ name: 'robots', content: robots });

    this.meta.updateTag({ property: 'og:site_name', content: SEO_SITE.name });
    this.meta.updateTag({ property: 'og:type', content: route.ogType || 'website' });
    this.meta.updateTag({ property: 'og:title', content: route.title });
    this.meta.updateTag({ property: 'og:description', content: route.description });
    this.meta.updateTag({ property: 'og:url', content: ogUrl });
    this.meta.updateTag({ property: 'og:image', content: ogImage });
    this.meta.updateTag({ property: 'og:image:width', content: String(SEO_SITE.ogImageWidth) });
    this.meta.updateTag({ property: 'og:image:height', content: String(SEO_SITE.ogImageHeight) });
    this.meta.updateTag({ property: 'og:image:alt', content: SEO_SITE.ogImageAlt });

    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: route.title });
    this.meta.updateTag({ name: 'twitter:description', content: route.description });
    this.meta.updateTag({ name: 'twitter:image', content: ogImage });
    this.meta.updateTag({ name: 'twitter:image:alt', content: SEO_SITE.ogImageAlt });

    this.setCanonical(route.indexable ? canonicalUrl : null);
    this.setJsonLd(route.indexable ? buildSiteJsonLd(base, cleanPath) : null);
  }

  /** Updates head metadata for a loaded wishlist without exposing private fields like delivery addresses. */
  updateForList(
    info: { name?: string; ownerName?: string; itemCount?: number; notFound?: boolean },
    pathname?: string
  ) {
    if (info.notFound) {
      this.update(
        {
          ...SEO_ROUTES.notFound,
          title: `List Not Found — ${SEO_SITE.name}`,
          description: 'This wishlist could not be found or is no longer shared.'
        },
        pathname
      );
      return;
    }

    const listName = (info.name || 'Gift List').trim();
    const ownerPrefix = info.ownerName ? `${info.ownerName.trim()}'s ` : '';
    const count = info.itemCount ?? 0;
    const itemLabel = count === 1 ? '1 gift idea' : `${count} gift ideas`;
    const description = count > 0
      ? `View ${ownerPrefix}${listName} on ${SEO_SITE.name} (${itemLabel}). Claim a gift without creating an account.`
      : `View ${ownerPrefix}${listName} on ${SEO_SITE.name}. Claim gifts without creating an account.`;

    this.update(
      {
        title: `${ownerPrefix}${listName} — ${SEO_SITE.name}`,
        description,
        path: pathname || '/l',
        indexable: false,
        ogType: 'article'
      },
      pathname
    );
  }

  private setCanonical(href: string | null) {
    let link = this.doc.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!href) {
      link?.remove();
      return;
    }
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', href);
  }

  private setJsonLd(data: Record<string, unknown> | null) {
    const existing = this.doc.querySelector<HTMLScriptElement>('script[type="application/ld+json"]');
    if (!data) {
      existing?.remove();
      return;
    }
    const script = existing ?? this.doc.createElement('script');
    script.setAttribute('type', 'application/ld+json');
    script.textContent = JSON.stringify(data);
    if (!existing) {
      this.doc.head.appendChild(script);
    }
  }
}
