/**
 * Build da demonstração estática.
 *
 * `output: 'export'` não convive com rotas de API nem com páginas que leem
 * sessão. Este script tira essas rotas do caminho, roda a build e devolve tudo
 * ao lugar — inclusive se a build falhar.
 *
 * Uso:  npm run build:demo
 *       DEMO_BASE_PATH=/painel-engel npm run build:demo
 */

import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const raiz = process.cwd();
const abrigo = join(raiz, '.demo-stash');

/** Rotas com servidor, que não existem na demo. */
const COM_SERVIDOR = [
  'src/app/api',
  'src/app/acesso',
  'src/app/processos',
  'src/app/page.tsx',
];

function guardar() {
  mkdirSync(abrigo, { recursive: true });
  for (const alvo of COM_SERVIDOR) {
    const de = join(raiz, alvo);
    if (!existsSync(de)) continue;
    const para = join(abrigo, alvo.replaceAll('/', '__'));
    renameSync(de, para);
  }
}

function devolver() {
  if (!existsSync(abrigo)) return;
  for (const alvo of COM_SERVIDOR) {
    const de = join(abrigo, alvo.replaceAll('/', '__'));
    if (!existsSync(de)) continue;
    const para = join(raiz, alvo);
    mkdirSync(join(para, '..'), { recursive: true });
    renameSync(de, para);
  }
  rmSync(abrigo, { recursive: true, force: true });
}

/** Sem a raiz do app, o Next precisa de uma página em "/". A demo vai para lá. */
function redirecionarRaiz() {
  const conteudo = `import { redirect } from 'next/navigation';

export default function Raiz() {
  redirect('/demo');
}
`;
  return conteudo;
}

process.on('exit', devolver);
process.on('SIGINT', () => {
  devolver();
  process.exit(130);
});

try {
  guardar();

  // Página raiz da demo: manda para /demo.
  const { writeFileSync } = await import('node:fs');
  writeFileSync(join(raiz, 'src/app/page.tsx'), redirecionarRaiz(), 'utf-8');

  rmSync(join(raiz, '.next'), { recursive: true, force: true });
  rmSync(join(raiz, 'out'), { recursive: true, force: true });

  execSync('npx next build', {
    stdio: 'inherit',
    env: { ...process.env, BUILD_TARGET: 'demo' },
  });

  // O Pages não serve nada de uma pasta que comece com _ sem este arquivo.
  writeFileSync(join(raiz, 'out/.nojekyll'), '', 'utf-8');

  console.log('\nDemonstração gerada em ./out');
} finally {
  // A página raiz temporária é descartada antes de devolver a original.
  rmSync(join(raiz, 'src/app/page.tsx'), { force: true });
  devolver();
}
