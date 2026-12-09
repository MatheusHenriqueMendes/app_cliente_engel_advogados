'use client';

import { useEffect } from 'react';

/**
 * Registra o service worker apenas em produção, e nunca na demonstração.
 *
 * Na demo o service worker só atrapalharia: serviria tela em cache enquanto os
 * gestores revisam, e o arquivo vive sob o subcaminho do Pages, não na raiz.
 */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (process.env.NEXT_PUBLIC_DEMO === '1') return;
    if (!('serviceWorker' in navigator)) return;

    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
    navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` }).catch(() => {
      // Falha no registro não pode derrubar o painel.
    });
  }, []);

  return null;
}
