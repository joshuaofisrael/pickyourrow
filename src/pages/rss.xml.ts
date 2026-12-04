import type { APIRoute } from 'astro';
import guides from '../data/guides.json';
import news from '../data/news.json';

type Guide = {
  slug: string;
  title: string;
  description: string;
  datePublished?: string;
  dateModified?: string;
  published?: string;
  updated?: string;
};

type NewsItem = {
  slug: string;
  title: string;
  description: string;
  datePublished: string;
  dateModified?: string;
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function rfc822(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toUTCString();
}

function item(entry: { title: string; link: string; description: string; date: string }): string {
  return [
    '<item>',
    `<title>${escapeXml(entry.title)}</title>`,
    `<link>${escapeXml(entry.link)}</link>`,
    `<guid isPermaLink="true">${escapeXml(entry.link)}</guid>`,
    `<pubDate>${escapeXml(rfc822(entry.date))}</pubDate>`,
    `<description>${escapeXml(entry.description)}</description>`,
    '</item>',
  ].join('');
}

export const GET: APIRoute = () => {
  const guideEntries = (guides as Guide[]).map((guide) => ({
    title: guide.title,
    link: `https://pickyourrow.com/guides/${guide.slug}/`,
    description: guide.description,
    date: guide.dateModified ?? guide.updated ?? guide.datePublished ?? guide.published ?? '2026-01-01',
  }));
  const newsEntries = (news as NewsItem[]).map((post) => ({
    title: post.title,
    link: `https://pickyourrow.com/news/${post.slug}/`,
    description: post.description,
    date: post.dateModified ?? post.datePublished,
  }));
  const entries = [...guideEntries, ...newsEntries].sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '<channel>',
    '<title>Pick Your Row</title>',
    '<link>https://pickyourrow.com/</link>',
    '<description>Seat maps, cabin notes, and guides from the Pick Your Row editorial team.</description>',
    '<language>en-us</language>',
    ...entries.map(item),
    '</channel>',
    '</rss>',
  ].join('');
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
    },
  });
};
