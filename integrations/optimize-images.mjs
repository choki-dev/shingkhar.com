// @ts-check
// After the build: serve PNG/JPG images as WebP, add smaller versions for phones to images that
// declare `sizes`, and fill in width/height so pages do not jump while loading.
// Originals stay in place, so old links keep working. Results are cached in node_modules/.cache.
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const WIDTHS = [480, 800, 1200, 1600];
const CACHE = join(process.cwd(), 'node_modules', '.cache', 'site-images');

/** @param {string} dir @returns {Promise<string[]>} */
async function htmlFiles(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await htmlFiles(p)));
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

/** @param {string} tag @param {string} name */
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

/** @param {string} base site base path without trailing slash */
export default function optimizeImages(base = '') {
  /** @param {string} root */
  async function run(root) {
    await mkdir(CACHE, { recursive: true });
    await mkdir(join(root, '_img'), { recursive: true });

    /** @param {Buffer} buf @param {string} id @param {number | null} width */
    async function variant(buf, id, width) {
      const name = `${id}-${width ?? 'full'}.webp`;
      const cached = join(CACHE, name);
      const found = await stat(cached).catch(() => null);
      if (!found) {
        const img = sharp(buf).rotate();
        await writeFile(cached, await (width ? img.resize({ width }) : img).webp({ quality: 85, alphaQuality: 100 }).toBuffer());
      }
      await copyFile(cached, join(root, '_img', name));
      return { url: `${base}/_img/${name}`, size: (await stat(cached)).size };
    }

    /** @param {string} src @param {boolean} responsive */
    async function process_(src, responsive) {
      const buf = await readFile(join(root, decodeURI(src))).catch(() => null);
      if (!buf) return null;
      const { width = 0, height = 0 } = await sharp(buf).metadata();
      const id = createHash('sha1').update(buf).digest('hex').slice(0, 12);
      let url = base + src;
      let size = buf.length;
      if (!src.endsWith('.webp')) {
        const full = await variant(buf, id, null);
        if (full.size < size) ({ url, size } = full);
      }
      /** @type {string[]} */
      const set = [];
      if (responsive) {
        for (const w of WIDTHS.filter((x) => x < width * 0.9)) {
          const v = await variant(buf, id, w);
          if (v.size < size) set.push(`${v.url} ${w}w`);
        }
        if (set.length) set.push(`${url} ${width}w`);
      }
      return { url, width, height, srcset: set.join(', ') };
    }

    const files = await Promise.all((await htmlFiles(root)).map(async (path) => ({ path, html: await readFile(path, 'utf8') })));
    const TAG = /<img\b[^>]*>/g;
    /** @param {string} tag */
    const source = (tag) => {
      const src = attr(tag, 'src') ?? attr(tag, 'data-src');
      return src && /^\/(?!\/).+\.(png|jpe?g|webp)$/i.test(src) ? src : null;
    };
    /** @type {Map<string, boolean>} */
    const wanted = new Map();
    for (const { html } of files)
      for (const [tag] of html.matchAll(TAG)) {
        const src = source(tag);
        if (src) wanted.set(src, wanted.get(src) || attr(tag, 'sizes') !== undefined);
      }

    /** @type {Map<string, Awaited<ReturnType<typeof process_>>>} */
    const done = new Map();
    const queue = [...wanted];
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) done.set(next[0], await process_(...next));
    }));

    for (const { path, html } of files) {
      const out = html.replace(TAG, (tag) => {
        const src = source(tag);
        const r = src && done.get(src);
        if (!r) return tag;
        const lazy = attr(tag, 'src') === undefined;
        let t = tag.replace(lazy ? ` data-src="${src}"` : ` src="${src}"`, () => ` ${lazy ? 'data-src' : 'src'}="${r.url}"`);
        let extra = '';
        if (r.srcset && attr(tag, 'sizes') !== undefined) extra += ` ${lazy ? 'data-srcset' : 'srcset'}="${r.srcset}"`;
        if (attr(tag, 'width') === undefined && attr(tag, 'height') === undefined && r.width) extra += ` width="${r.width}" height="${r.height}"`;
        if (attr(tag, 'decoding') === undefined && attr(tag, 'fetchpriority') !== 'high') extra += ' decoding="async"';
        return t.replace(/^<img/, () => `<img${extra}`);
      });
      if (out !== html) await writeFile(path, out);
    }
  }

  return {
    name: 'optimize-images',
    hooks: {
      /** @param {{ dir: URL }} opts */
      'astro:build:done': ({ dir }) => run(fileURLToPath(dir)),
    },
  };
}
