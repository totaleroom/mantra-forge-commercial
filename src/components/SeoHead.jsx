import { useEffect } from 'react';
import {
  getSiteUrl,
  SEO_BRAND,
  SEO_DEFAULT,
  SEO_FAQ,
  SEO_OFFERS,
  SEO_VIEWS,
} from '../data/seoConstants';

function upsertMeta(attr, key, content) {
  if (!content || typeof document === 'undefined') return;
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel, href, extra = {}) {
  if (!href || typeof document === 'undefined') return;
  let el = document.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
  Object.entries(extra).forEach(([k, v]) => el.setAttribute(k, v));
}

function upsertJsonLd(id, data) {
  if (typeof document === 'undefined') return;
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('script');
    el.type = 'application/ld+json';
    el.id = id;
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

function buildJsonLd(siteUrl) {
  const image = `${siteUrl}${SEO_DEFAULT.ogImagePath}`;
  return {
    org: {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SEO_BRAND.name,
      legalName: SEO_BRAND.legalName,
      url: siteUrl,
      logo: `${siteUrl}/favicon.svg`,
      email: SEO_BRAND.email,
      sameAs: [],
    },
    webSite: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SEO_BRAND.name,
      url: siteUrl,
      description: SEO_DEFAULT.description,
      inLanguage: ['en', 'id'],
    },
    app: {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: SEO_BRAND.name,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Web',
      description: SEO_DEFAULT.description,
      url: siteUrl,
      image,
      offers: SEO_OFFERS.map((o) => ({
        '@type': 'Offer',
        name: o.name,
        price: o.price,
        priceCurrency: 'USD',
        description: o.description,
      })),
      creator: { '@type': 'Organization', name: SEO_BRAND.legalName },
    },
    faq: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: SEO_FAQ.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    },
  };
}

/**
 * Updates document head for SPA views — SEO, Open Graph, Twitter, canonical, JSON-LD.
 */
export default function SeoHead({ view = 'landing' }) {
  useEffect(() => {
    const siteUrl = getSiteUrl();
    const meta = SEO_VIEWS[view] || SEO_DEFAULT;
    const title = meta.title || SEO_DEFAULT.title;
    const description = meta.description || SEO_DEFAULT.description;
    const robots = meta.robots || 'index, follow';
    const canonical = `${siteUrl}/`;
    const image = `${siteUrl}${SEO_DEFAULT.ogImagePath}`;

    document.title = title;
    document.documentElement.lang = view === 'landing' ? 'en' : 'en';

    upsertMeta('name', 'description', description);
    upsertMeta('name', 'keywords', SEO_DEFAULT.keywords);
    upsertMeta('name', 'robots', robots);
    upsertMeta('name', 'author', SEO_BRAND.name);
    upsertMeta('name', 'geo.region', SEO_BRAND.geoRegion);
    upsertMeta('name', 'geo.placename', SEO_BRAND.geoPlacename);

    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:url', canonical);
    upsertMeta('property', 'og:site_name', SEO_BRAND.name);
    upsertMeta('property', 'og:locale', SEO_BRAND.locale);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:image', image);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', image);

    upsertLink('canonical', canonical);

    if (view === 'landing') {
      const ld = buildJsonLd(siteUrl);
      upsertJsonLd('seo-jsonld-org', ld.org);
      upsertJsonLd('seo-jsonld-website', ld.webSite);
      upsertJsonLd('seo-jsonld-app', ld.app);
      upsertJsonLd('seo-jsonld-faq', ld.faq);
    }
  }, [view]);

  return null;
}
