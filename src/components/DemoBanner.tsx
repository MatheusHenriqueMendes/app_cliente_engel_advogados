/**
 * Aviso permanente de que a tela mostra dados fictícios.
 * Sem ele, um gestor pode confundir a demonstração com um caso real.
 */
export function DemoBanner() {
  return (
    <div className="border-b border-warn/25 bg-warn/[0.08] px-5 py-2.5 text-center">
      <p className="text-[0.72rem] leading-relaxed text-warn-strong">
        Demonstração com dados fictícios. Nenhuma informação de cliente real da Engel aparece aqui.
      </p>
    </div>
  );
}
