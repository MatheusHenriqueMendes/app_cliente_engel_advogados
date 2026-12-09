/**
 * Aviso permanente de que a tela mostra dados fictícios.
 * Sem ele, um gestor pode confundir a demonstração com um caso real.
 */
export function DemoBanner() {
  return (
    <div className="border-b border-amber-300/20 bg-amber-300/[0.06] px-5 py-2.5 text-center">
      <p className="text-[0.72rem] leading-relaxed text-amber-100/85">
        Demonstração com dados fictícios. Nenhuma informação de cliente real da Engel aparece aqui.
      </p>
    </div>
  );
}
