import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

test('SEO e ativos PWA obrigatórios existem e estão padronizados', () => {
  const requiredPublicFiles = [
    'public/icon.svg',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
    'public/apple-touch-icon.png',
    'public/og-image.jpg',
    'public/robots.txt',
    'public/sitemap.xml',
  ];

  for (const rel of requiredPublicFiles) {
    const fullPath = path.join(rootDir, rel);
    assert.equal(fs.existsSync(fullPath), true, `Arquivo ausente: ${rel}`);
    assert.ok(fs.statSync(fullPath).size > 0, `Arquivo vazio: ${rel}`);
  }

  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
  assert.match(indexHtml, /Associação Julieta Barros/);
  assert.match(indexHtml, /property="og:image"\s+content="\/og-image\.jpg"/);
  assert.match(indexHtml, /rel="apple-touch-icon"\s+href="\/apple-touch-icon\.png"/);
  assert.match(indexHtml, /application\/ld\+json/);
});

test('Build de produção gera manifesto PWA, HTML e Service Worker válidos sem SDK legado', () => {
  const distIndexPath = path.join(rootDir, 'dist', 'index.html');
  const manifestPath = path.join(rootDir, 'dist', 'manifest.webmanifest');
  const swPath = path.join(rootDir, 'dist', 'sw.js');
  const assetsDir = path.join(rootDir, 'dist', 'assets');

  assert.equal(fs.existsSync(distIndexPath), true, 'dist/index.html ausente (rode npm run build antes)');
  assert.equal(fs.existsSync(manifestPath), true, 'dist/manifest.webmanifest ausente (rode npm run build antes)');
  assert.equal(fs.existsSync(swPath), true, 'dist/sw.js ausente (rode npm run build antes)');

  const builtHtml = fs.readFileSync(distIndexPath, 'utf-8');
  assert.match(builtHtml, /Associação Julieta Barros/);

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  assert.equal(manifest.id, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.short_name.length <= 12, `short_name deve ter <= 12 caracteres (${manifest.short_name})`);

  const purposes = (manifest.icons || []).map((i) => i.purpose);
  assert.ok(purposes.includes('any'), 'Manifesto deve conter ícones purpose=any');
  assert.ok(purposes.includes('maskable'), 'Manifesto deve conter ícone purpose=maskable separado');
  assert.equal(purposes.includes('any maskable'), false, 'Não misturar any e maskable no mesmo ícone');

  const assetFiles = fs.readdirSync(assetsDir);
  assert.equal(
    assetFiles.some((f) => f.startsWith('firebase-vendor')),
    false,
    'Bundle de produção não deve incluir chunk legado firebase-vendor'
  );
});

test('Blindagem arquitetural: TypeScript strict, desacoplamento e contratos com Backend Django', () => {
  assert.equal(fs.existsSync(path.join(rootDir, 'server.ts')), false, 'server.ts deve permanecer removido');
  assert.equal(fs.existsSync(path.join(rootDir, '.env.example')), true, '.env.example deve existir no Frontend');

  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));
  assert.equal(pkg.scripts.dev, 'vite', 'Script dev deve usar Vite diretamente');
  assert.equal(pkg.dependencies?.express, undefined, 'express não deve constar nas dependências do Frontend');

  const tsconfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'tsconfig.json'), 'utf-8'));
  assert.equal(tsconfig.compilerOptions?.strict, true, 'tsconfig.json deve manter strict=true habilitado');

  const swSource = fs.readFileSync(path.join(rootDir, 'src', 'sw.ts'), 'utf-8');
  assert.match(
    swSource,
    /!request\.headers\.has\('authorization'\)/,
    'Service Worker nunca deve cachear respostas autenticadas com header Authorization'
  );
});
