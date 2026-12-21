import { useEffect, type RefObject } from 'react';

const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Último elemento que tuvo el foco fuera de las ventanas: al abrir una ventana, la sección de
// atrás puede desaparecer antes de que este hook lo lea.
let ultimoFoco: HTMLElement | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement | null;
    if (el && el !== document.body && !el.closest('[role="dialog"]')) ultimoFoco = el;
  });
}

/**
 * Accesibilidad de las ventanas (diálogos): al abrirse, el foco entra en la ventana; la tecla
 * Tab no sale de ella mientras está abierta; al cerrarse, el foco vuelve al botón que la abrió.
 */
export function useFocoDialogo(ref: RefObject<HTMLElement | null>, abierto: boolean): void {
  useEffect(() => {
    if (!abierto) return;
    const activo = document.activeElement as HTMLElement | null;
    const anterior = activo && activo !== document.body ? activo : ultimoFoco;
    const caja = ref.current;
    if (!caja) return;
    const enfocables = () =>
      Array.from(caja.querySelectorAll<HTMLElement>(ENFOCABLES)).filter(
        (el) => el.offsetParent !== null,
      );
    const primero = enfocables()[0];
    (primero ?? caja).focus({ preventScroll: true });

    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const lista = enfocables();
      if (lista.length === 0) {
        e.preventDefault();
        return;
      }
      const ini = lista[0];
      const fin = lista[lista.length - 1];
      const activo = document.activeElement;
      if (e.shiftKey && (activo === ini || !caja.contains(activo))) {
        e.preventDefault();
        fin.focus();
      } else if (!e.shiftKey && (activo === fin || !caja.contains(activo))) {
        e.preventDefault();
        ini.focus();
      }
    };
    document.addEventListener('keydown', alTeclear);
    return () => {
      document.removeEventListener('keydown', alTeclear);
      if (!anterior) return;
      // Se espera un momento: al cerrar la ventana la sección puede volver a dibujarse (por
      // ejemplo, la portada) y el botón aún no es visible.
      const clase = anterior.classList[0];
      const texto = anterior.textContent?.trim();
      window.setTimeout(() => {
        const destino = document.contains(anterior)
          ? anterior
          : Array.from(
              document.querySelectorAll<HTMLElement>(
                clase ? `.${CSS.escape(clase)}` : anterior.tagName,
              ),
            ).find((el) => el.textContent?.trim() === texto);
        destino?.focus({ preventScroll: true });
      }, 120);
    };
  }, [abierto, ref]);
}
