import { defineConfig } from 'vite';
import { readFileSync, writeFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

const single = !!process.env.SINGLE;
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

// 出力された全ファイルを Service Worker の事前保存リストに入れる
const pwa = () => ({
  name: 'pwa', apply: 'build', closeBundle() {
    const out = 'dist', files = walk(out).map((f) => relative(out, f).replaceAll('\\', '/')).filter((f) => !/^(sw\.js|404\.html|\.nojekyll)$/.test(f));
    const hash = createHash('sha256'); files.forEach((f) => hash.update(f).update(readFileSync(join(out, f))));
    writeFileSync(join(out, 'sw.js'), readFileSync('src/sw.template.js', 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(['./', ...files.map((f) => './' + f)])));
  },
});
// 1ファイルだけで動く試遊版(ランキングなし)
const inline = () => ({
  name: 'inline', enforce: 'post', generateBundle(_, b) {
    const html = b['index.html']; let s = html.source;
    for (const [k, v] of Object.entries(b)) {
      if (k.endsWith('.js')) { s = s.replace(/<script type="module"[^>]*><\/script>/, '').replace('</body>', () => `<script type="module">${v.code.replaceAll('</script', '<\\/script')}</script></body>`); delete b[k]; }
      if (k.endsWith('.css')) { s = s.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${v.source}</style>`); delete b[k]; }
    }
    html.source = s.replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '');
  },
});
export default defineConfig({
  base: './', // どのリポジトリ名でも動くよう相対パスにする
  publicDir: single ? false : 'public',
  define: single ? { 'import.meta.env.VITE_SINGLE': '"1"', 'import.meta.env.VITE_API_BASE': '""' } : {},
  build: { target: 'es2022', chunkSizeWarningLimit: 900, assetsInlineLimit: single ? 1e8 : 0, modulePreload: false },
  plugins: [single ? inline() : pwa()],
});
