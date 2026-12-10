export interface SeoRouteConfig {
  title: string;
  description: string;
  /** Canonical path relative to origin, e.g. '/', '/wishlists', '/contact'. */
  path: string;
  /** Whether search engines and AI search crawlers should index this route. */
  indexable: boolean;
  ogType?: 'website' | 'article';
}

export const SEO_SITE = {
  name: 'Gimmie Gifts',
  shortName: 'Gimmie Gifts',
  tagline: 'The Forever Free Gift Registry & Wishlist App',
  defaultOrigin: 'https://www.gimmie.gifts',
  defaultDescription:
    'Create, organize, and share gift wishlists for birthdays, weddings, holidays, and every occasion. Forever free—friends can claim gifts without an account, and delivery addresses stay private until claimed.',
  ogImagePath: '/assets/img/branding/gimmie-gifts-gift-registry.png',
  ogImageAlt: 'Gimmie Gifts — The Forever Free Gift Registry & Wishlist App',
  themeColor: '#0095ff',
  backgroundColor: '#ffffff',
  contactEmail: 'giftgimmie@gmail.com',
  features: [
    'Forever free gift registry with no fees or subscriptions',
    'Create unlimited wishlists for birthdays, weddings, baby showers, and holidays',
    'Add gifts from any online or local store with custom links, icons, and notes',
    'Share lists via a private link—friends can view and claim gifts without creating an account',
    'Surprise protection keeps who claimed each gift hidden from the list owner',
    'Delivery addresses stay hidden until someone claims a gift from the list',
    'Subscribe to wishlists for instant email notifications when items are added'
  ]
} as const;

export const SEO_ROUTES: Record<string, SeoRouteConfig> = {
  landing: {
    title: 'Gimmie Gifts — The Forever Free Gift Registry & Wishlist App',
    description: SEO_SITE.defaultDescription,
    path: '/',
    indexable: true,
    ogType: 'website'
  },
  wishlists: {
    title: 'Create & Manage Wishlists — Gimmie Gifts',
    description:
      'Build and manage your free gift wishlists on Gimmie Gifts. Add items from any store, set an event date, and share a private link with friends and family.',
    path: '/wishlists',
    indexable: true,
    ogType: 'website'
  },
  contact: {
    title: 'Contact Us — Gimmie Gifts',
    description:
      'Get in touch with the Gimmie Gifts team for support, feedback, or questions about our free online gift registry and wishlist app.',
    path: '/contact',
    indexable: true,
    ogType: 'website'
  },
  home: {
    title: 'Home — Gimmie Gifts',
    description: 'Access your wishlists, recent lists, and claimed gifts on Gimmie Gifts.',
    path: '/home',
    indexable: false,
    ogType: 'website'
  },
  myList: {
    title: 'Edit Wishlist — Gimmie Gifts',
    description: 'Edit your wishlist items, links, delivery address, and sharing settings on Gimmie Gifts.',
    path: '/wishlists',
    indexable: false,
    ogType: 'website'
  },
  sharedList: {
    title: 'Shared Wishlist — Gimmie Gifts',
    description: 'View and claim gifts on this shared Gimmie Gifts wishlist—no account required.',
    path: '/l',
    indexable: false,
    ogType: 'article'
  },
  claimedItems: {
    title: 'Claimed Gifts — Gimmie Gifts',
    description: 'Track the gifts you have claimed and mark them as bought on Gimmie Gifts.',
    path: '/items/claimed',
    indexable: false,
    ogType: 'website'
  },
  recentLists: {
    title: 'Recent Lists — Gimmie Gifts',
    description: 'Revisit gift wishlists you have recently viewed on Gimmie Gifts.',
    path: '/engagement/wishlists',
    indexable: false,
    ogType: 'website'
  },
  resetPassword: {
    title: 'Reset Password — Gimmie Gifts',
    description: 'Choose a new password for your Gimmie Gifts account.',
    path: '/reset-password',
    indexable: false,
    ogType: 'website'
  },
  notFound: {
    title: 'Page Not Found — Gimmie Gifts',
    description: 'The requested page could not be found on Gimmie Gifts.',
    path: '/',
    indexable: false,
    ogType: 'website'
  }
};

/** Public routes included in sitemap.xml and llms.txt. */
export const INDEXABLE_ROUTES: ReadonlyArray<SeoRouteConfig & { changefreq: string; priority: string }> = [
  { ...SEO_ROUTES.landing, changefreq: 'weekly', priority: '1.0' },
  { ...SEO_ROUTES.wishlists, changefreq: 'weekly', priority: '0.8' },
  { ...SEO_ROUTES.contact, changefreq: 'monthly', priority: '0.5' }
];

/** Normalizes an origin (removes trailing slash) and falls back to the canonical domain. */
export function normalizeOrigin(origin?: string): string {
  const trimmed = (origin || '').trim().replace(/\/+$/, '');
  return trimmed || SEO_SITE.defaultOrigin;
}

/** Resolves route-level SEO metadata from a URL pathname. */
export function resolveRouteSeo(pathname: string): SeoRouteConfig {
  const clean = (pathname || '/').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (clean === '/') return SEO_ROUTES.landing;
  if (clean === '/wishlists') return SEO_ROUTES.wishlists;
  if (clean === '/contact') return SEO_ROUTES.contact;
  if (clean === '/home') return SEO_ROUTES.home;
  if (clean === '/items/claimed') return SEO_ROUTES.claimedItems;
  if (clean === '/engagement/wishlists') return SEO_ROUTES.recentLists;
  if (clean.startsWith('/wishlists/')) return { ...SEO_ROUTES.myList, path: clean };
  if (clean.startsWith('/l/')) return { ...SEO_ROUTES.sharedList, path: clean };
  if (clean.startsWith('/reset-password/')) return { ...SEO_ROUTES.resetPassword, path: clean };
  return SEO_ROUTES.notFound;
}

/** Builds the unified Schema.org JSON-LD graph for public pages. */
export function buildSiteJsonLd(origin: string, pathname = '/'): Record<string, unknown> {
  const base = normalizeOrigin(origin);
  const ogImage = `${base}${SEO_SITE.ogImagePath}`;
  const clean = (pathname || '/').split(/[?#]/)[0].replace(/\/+$/, '') || '/';

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'Organization',
      '@id': `${base}/#organization`,
      name: SEO_SITE.name,
      url: base,
      logo: {
        '@type': 'ImageObject',
        url: ogImage
      },
      email: SEO_SITE.contactEmail
    },
    {
      '@type': 'WebSite',
      '@id': `${base}/#website`,
      url: base,
      name: SEO_SITE.name,
      description: SEO_SITE.defaultDescription,
      publisher: { '@id': `${base}/#organization` },
      inLanguage: 'en-US'
    },
    {
      '@type': 'WebApplication',
      '@id': `${base}/#app`,
      name: SEO_SITE.name,
      url: base,
      description: SEO_SITE.defaultDescription,
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'Web',
      browserRequirements: 'Requires JavaScript',
      isAccessibleForFree: true,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD'
      },
      featureList: [...SEO_SITE.features],
      image: ogImage,
      publisher: { '@id': `${base}/#organization` }
    }
  ];

  if (clean === '/') {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${base}/#faq`,
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Is Gimmie Gifts really free?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. Gimmie Gifts is forever free to create wishlists, add items from any store, and share with friends and family.'
          }
        },
        {
          '@type': 'Question',
          name: 'Do my friends need an account to view my wishlist or claim a gift?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'No. Anyone with your private share link can view your wishlist and claim a gift without creating an account.'
          }
        },
        {
          '@type': 'Question',
          name: 'Is my delivery address kept private?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. Your delivery address is hidden from visitors and is only shown to someone after they claim a gift from your list.'
          }
        },
        {
          '@type': 'Question',
          name: 'Can I add gifts from any store?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. You can add any item by name, description, icon, and optional link from any online retailer or local shop.'
          }
        }
      ]
    });
  } else if (clean === '/contact') {
    graph.push({
      '@type': 'ContactPage',
      '@id': `${base}/contact#webpage`,
      url: `${base}/contact`,
      name: SEO_ROUTES.contact.title,
      description: SEO_ROUTES.contact.description,
      isPartOf: { '@id': `${base}/#website` }
    });
  } else if (clean === '/wishlists') {
    graph.push({
      '@type': 'WebPage',
      '@id': `${base}/wishlists#webpage`,
      url: `${base}/wishlists`,
      name: SEO_ROUTES.wishlists.title,
      description: SEO_ROUTES.wishlists.description,
      isPartOf: { '@id': `${base}/#website` }
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph
  };
}
