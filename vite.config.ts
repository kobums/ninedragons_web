import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { GAMES } from './src/config/games';

const SITE = 'https://ninedragons.gowoobro.com';

// 검색 엔진용 robots.txt · sitemap.xml 을 빌드 때 만든다.
// 게임 목록은 레지스트리(GAMES)에서 읽으므로 게임을 추가하면 자동으로 들어간다.
function seoFiles(): Plugin {
  return {
    name: 'seo-files',
    apply: 'build',
    generateBundle() {
      const urls = ['/', ...Object.keys(GAMES).map((id) => `/${id}`)];
      const sitemap =
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n') +
        '\n</urlset>\n';
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`,
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), seoFiles()],
  server: {
    host: '0.0.0.0',
    port: 9003,
    allowedHosts: ['all'], // 개발 서버용
  },
  preview: {
    host: '0.0.0.0',
    port: 9003,
    allowedHosts: ['ninedragons.gowoobro.com'],
  },
});
