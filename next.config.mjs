/**
 * Duas builds saem deste mesmo código:
 *
 *  - padrão: o app completo, com servidor, API e integração com o Bitrix24;
 *  - `BUILD_TARGET=demo`: uma build estática só com as rotas /demo, para o
 *    GitHub Pages. Sem servidor, sem webhook, sem dado de cliente real.
 *
 * O workflow de Pages remove as rotas com servidor antes de rodar a build da
 * demo, porque `output: 'export'` não convive com rotas de API.
 */
const isDemo = process.env.BUILD_TARGET === 'demo';
// O servidor autocontido só é gerado quando a imagem Docker vai usá-lo.
// Sem isso, `next start` avisa que não funciona com output standalone.
const isStandalone = process.env.BUILD_STANDALONE === '1';
// Caminho em que o app é servido. Vazio na raiz do domínio; '/appcliente'
// quando um proxy reverso o publica dentro do site da Engel.
const appBasePath = process.env.APP_BASE_PATH ?? '';

async function securityHeaders() {
  return [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
    {
      // Nenhuma resposta da API pode ser cacheada por intermediários.
      source: '/api/:path*',
      headers: [{ key: 'Cache-Control', value: 'no-store, max-age=0' }],
    },
  ];
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // HTML estático na demo; servidor autocontido quando a build é para Docker.
  output: isDemo ? 'export' : isStandalone ? 'standalone' : undefined,
  reactStrictMode: true,
  poweredByHeader: false,
  // No Pages o site vive em /<repositorio>, não na raiz do domínio.
  ...(isDemo
    ? {
        basePath: process.env.DEMO_BASE_PATH ?? '',
        trailingSlash: true,
        images: { unoptimized: true },
        // O cliente precisa saber o prefixo para montar URLs absolutas
        // (manifesto, service worker). Sem isso, tudo aponta para a raiz do
        // domínio, que no GitHub Pages não é onde o site está.
        env: {
          NEXT_PUBLIC_BASE_PATH: process.env.DEMO_BASE_PATH ?? '',
          NEXT_PUBLIC_DEMO: '1',
        },
      }
    : {
        headers: securityHeaders,
        ...(appBasePath ? { basePath: appBasePath } : {}),
        env: { NEXT_PUBLIC_BASE_PATH: appBasePath },
      }),
};

export default nextConfig;
