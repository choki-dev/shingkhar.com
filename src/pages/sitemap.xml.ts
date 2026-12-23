import type { APIRoute } from 'astro';
import { allModels, insideKia, mainNav } from '../data/site';
import posts from '../data/posts.json';
import specs from '../data/specs.json';

export const GET: APIRoute = ({ site }) => {
  const paths = [
    '/',
    ...allModels.map((m) => `/${m.slug}/`),
    ...Object.values(specs).map((s) => `/${s.slug}/`),
    ...insideKia.map((l) => l.href),
    ...mainNav.map((l) => l.href),
    ...posts.filter((p) => p.category !== 'sales').map((p) => `/${p.slug}/`),
    '/sitemap/',
    '/disclaimer/',
  ];
  const urls = [...new Set(paths)].map((p) => `  <url><loc>${new URL(p, site)}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'content-type': 'application/xml; charset=utf-8' },
  });
};
