import { IconoWhatsApp } from "./IconoWhatsApp";

/**
 * Botón de WhatsApp fijo abajo de la pantalla: siempre a mano, se esté donde se esté.
 * En la página de una pieza pide esa pieza; en el inicio, abre una consulta general.
 */
export function BarraWhatsApp({ href, texto }: { href: string; texto: string }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-arcilla bg-arena/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgb(35_23_15/0.12)] backdrop-blur">
      <a
        href={href}
        className="mx-auto flex min-h-16 max-w-xl items-center justify-center gap-3 rounded-2xl bg-wpp px-4 text-lg leading-tight font-bold text-white hover:bg-wpp-oscuro active:scale-[0.99] sm:text-xl"
      >
        <IconoWhatsApp className="size-7 shrink-0 sm:size-8" />
        <span>{texto}</span>
      </a>
    </div>
  );
}
