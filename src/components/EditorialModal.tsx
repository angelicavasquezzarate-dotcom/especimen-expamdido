import { useRef } from 'react';
import { useFocoDialogo } from '../hooks/useFocoDialogo';
import { ArrowRight, X } from 'lucide-react';
import { TEXTOS, type TextoInvitacion } from '../data/yarumoData';
import { BotanicalPlate } from './BotanicalPlateFallback';
import type { Seccion } from './Navegacion';

export type EditorialTab = 'arbol' | 'escuchar' | 'experiencia' | 'creditos';

/** Formulario «Compartir mi experiencia» (respuestas privadas en el Drive del proyecto). */

const FORMULARIO =
  'https://docs.google.com/forms/d/e/1FAIpQLSfnk3Hd4UJqXo66mH0biA11Rq2fm-4eT01Qg5NUzAnVPWj8Vw/viewform';

const CREDITOS: [string, string[]][] = [
  ['Concepción, dirección artística y creación instalación sonora', ['Leonel Vásquez']],
  [
    'Investigación, curaduría de contenidos, textos y diseño interactivo web',
    ['Angélica Vásquez Zárate'],
  ],
  ['Composición sonora y masterización archivo sonoro', ['Carolina Ortiz Cerón']],
  ['Voz y canto', ['Esmeralda Ramírez']],
  ['Asesores científicos', ['Mario Quijano', 'Mauricio Rivera']],
  [
    'Participantes de los laboratorios de escucha relacional',
    [
      'Alejandro Sánchez',
      'Daniel Londoño',
      'Fabio Ceballos',
      'Jair Pérez',
      'Johnny Larrea',
      'Laura Lopera',
      'María Isabel González',
      'Patricia Fernández',
      'Sara Arango',
    ],
  ],
  [
    'Limpieza archivo sonoro biofonías',
    ['Alexander Valdivieso Torres', 'Daniel Esteban Silva Casas'],
  ],
  ['Agradecimientos', ['Carolina Chacón', 'Claudia Medina', 'Jardín Botánico de Medellín']],
];

interface EditorialModalProps {
  open: boolean;
  tab: EditorialTab;
  isTotem: boolean;
  onChangeTab: (tab: EditorialTab) => void;
  onClose: () => void;
  onIr: (s: Seccion) => void;
  onExploreInvitation: (inv: TextoInvitacion) => void;
}

export function EditorialModal({
  open,
  tab,
  isTotem,
  onChangeTab,
  onClose,
  onIr,
  onExploreInvitation,
}: EditorialModalProps) {
  const cajaRef = useRef<HTMLDivElement>(null);
  useFocoDialogo(cajaRef, open);
  if (!open) return null;

  return (
    <div
      className="yc-modal fixed inset-0 z-40 flex items-center justify-center bg-[#060e0a]/80 p-3 sm:p-6"
      ref={cajaRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Contenido editorial del Espécimen expandido del yarumo"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[88vh] rounded-2xl bg-[#0c1712] border border-[#d6eadf]/16 text-[#edf5ef] shadow-2xl flex flex-col overflow-hidden">
        {/* Header with Tabs */}
        <header className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <nav
            className="flex flex-wrap items-center gap-2 text-sm"
            aria-label="Pestañas editoriales"
          >
            <button
              type="button"
              onClick={() => onChangeTab('arbol')}
              className={`cursor-pointer transition-colors ${
                tab === 'arbol' ? 'text-white font-semibold' : 'text-[#9ab2a4] hover:text-[#dcece2]'
              }`}
            >
              Su historia
            </button>
            <span className="text-[#7d9688]">·</span>
            <button
              type="button"
              onClick={() => onChangeTab('escuchar')}
              className={`cursor-pointer transition-colors ${
                tab === 'escuchar'
                  ? 'text-white font-semibold'
                  : 'text-[#9ab2a4] hover:text-[#dcece2]'
              }`}
            >
              Invitaciones
            </button>
            <span className="text-[#7d9688]">·</span>
            <button
              type="button"
              onClick={() => onChangeTab('experiencia')}
              className={`cursor-pointer transition-colors ${
                tab === 'experiencia'
                  ? 'text-white font-semibold'
                  : 'text-[#9ab2a4] hover:text-[#dcebe2]'
              }`}
            >
              Mi experiencia
            </button>
            <span className="text-[#7d9688]">·</span>
            <button
              type="button"
              onClick={() => onChangeTab('creditos')}
              className={`cursor-pointer transition-colors ${
                tab === 'creditos'
                  ? 'text-white font-semibold'
                  : 'text-[#9ab2a4] hover:text-[#dcece2]'
              }`}
            >
              Créditos
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ventana"
              className="rounded-full p-1.5 text-[#9eb5a7] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-6">
          {tab === 'arbol' && (
            <article className="arb">
              <div className="cab">
                <h2>Yarumo polifónico</h2>
                <dl className="fr">
                  <div>
                    <dt>Especie</dt>
                    <dd>
                      <em>Cecropia peltata</em>
                    </dd>
                  </div>
                  <div>
                    <dt>Edad</dt>
                    <dd>Unos 15 años</dd>
                  </div>
                  <div>
                    <dt>Altura</dt>
                    <dd>8 m</dd>
                  </div>
                  <div>
                    <dt>Lugar</dt>
                    <dd>Sala Abierta, Parque Explora</dd>
                  </div>
                </dl>
              </div>
              <div className="cu">
                <figure>
                  <BotanicalPlate alt="Fotografía del yarumo de dos ejes en la Sala Abierta del Parque Explora" />
                  <figcaption>El yarumo de la Sala Abierta, con sus dos ejes</figcaption>
                </figure>
                <div className="rel">
                  <div className="corrido">
                    <p>
                      Hace unos quince años, una semilla de yarumo encontró un lugar para germinar
                      bajo una palma, en la Sala Abierta del Parque Explora. Nadie recuerda haberla
                      sembrado. Creció buscando la luz, como hacen las especies pioneras cuando
                      encuentran un espacio para comenzar de nuevo.
                    </p>
                    <p>
                      La tierra que la recibió tiene una historia más antigua. Hasta hace unos
                      cincuenta años, el corredor que hoy ocupan el Parque Norte, el Jardín
                      Botánico, Explora y la Universidad de Antioquia estaba habitado por humedales,
                      lagunas, garzas y coros de ranas. La ciudad fue cubriendo ese mundo con calles
                      y edificios, pero el agua no desapareció. Permanece bajo la superficie. El
                      lago del Parque Norte conserva parte de aquella geografía.
                    </p>
                    <p>
                      El yarumo también lleva las marcas de su propia historia. Una poda cortó su
                      tronco durante los primeros años de crecimiento. De aquella herida surgieron
                      dos ejes que continuaron creciendo juntos. Hoy es el único árbol del Parque
                      con esta forma, dos troncos que nacen de una misma historia. Alcanza unos ocho
                      metros de altura.
                    </p>
                    <p>
                      Los yarumos viven alrededor de treinta años. Este ha recorrido aproximadamente
                      la mitad de su vida. Cuando llegue el momento de caer, su ausencia abrirá un
                      claro para que otras especies encuentren la luz y comiencen a crecer.
                    </p>
                    <p>
                      Escuchar al yarumo permite aproximarse a las huellas de un territorio cuya
                      historia permanece en el agua, en los cuerpos y en las voces que todavía lo
                      habitan. Al abrazarlo, nuestro cuerpo entra en contacto con esas historias.
                      Quizás podamos reconocernos entonces como seres anfibios, recuperar nuestros
                      vínculos afectivos con los humedales y restablecer nuestra capacidad de
                      reconocernos como parte de esos mundos, de sus relaciones y de las formas de
                      vida que aún pueden volver a sonar.
                    </p>
                  </div>
                </div>
              </div>
              <div className="cie">
                <details className="dt">
                  <summary>Datos del árbol</summary>
                  <table>
                    <tbody>
                      <tr>
                        <th>Especie</th>
                        <td>
                          <em>Cecropia peltata</em> L. (Urticaceae), nativa
                        </td>
                      </tr>
                      <tr>
                        <th>Sexo y edad</th>
                        <td>Macho, unos 15 años</td>
                      </tr>
                      <tr>
                        <th>Altura</th>
                        <td>8 m, con fuste de 4 m</td>
                      </tr>
                      <tr>
                        <th>Diámetro de los ejes</th>
                        <td>19,3 cm y 14,8 cm a la altura del pecho</td>
                      </tr>
                      <tr>
                        <th>Ubicación</th>
                        <td>Sala Abierta, jardinera 1 · 1.500 m s. n. m.</td>
                      </tr>
                      <tr>
                        <th>Conservación</th>
                        <td>Preocupación menor (UICN)</td>
                      </tr>
                      <tr>
                        <th>Fuente</th>
                        <td>Inventario forestal del Parque Explora, 2025</td>
                      </tr>
                    </tbody>
                  </table>
                </details>
              </div>
            </article>
          )}

          {tab === 'experiencia' && (
            <section aria-label="Mi experiencia" className="space-y-4">
              <h2 className="font-serif text-3xl font-semibold text-[#f3faf5]">Mi experiencia</h2>
              <p className="text-[15px] leading-relaxed text-[#dcebe1]">
                Tu escucha también forma parte de esta obra. Te invitamos a contarnos cómo fue tu
                encuentro con el yarumo, frente al árbol en el Parque Explora o en esta página. Son
                unas pocas preguntas y te tomará dos minutos.
              </p>
              <a
                href={FORMULARIO}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#52b77a] hover:bg-[#62c78a] px-4 py-2 text-sm font-medium text-[#08140d] transition-colors cursor-pointer"
              >
                <span>Compartir mi experiencia</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </section>
          )}

          {tab === 'creditos' && (
            <section aria-label="Créditos" className="space-y-5">
              <h2 className="font-serif text-3xl font-semibold text-[#f3faf5]">Créditos</h2>
              <dl className="space-y-4">
                {CREDITOS.map(([rol, nombres]) => (
                  <div key={rol}>
                    <dt className="text-[12px] uppercase tracking-[0.08em] text-[#8ea799]">
                      {rol}
                    </dt>
                    {nombres.map((n) => (
                      <dd key={n} className="text-[15px] leading-relaxed text-[#e8f4ec]">
                        {n}
                      </dd>
                    ))}
                  </div>
                ))}
              </dl>
            </section>
          )}

          {tab === 'escuchar' && (
            <>
              <p className="text-[15px] leading-relaxed text-[#dcebe1]">
                Invitaciones para recorrer el yarumo desde la página. Cada una propone una escucha,
                y el botón «Explorar esta escucha en el árbol» lo lleva directo a ella.
              </p>

              <div className="space-y-3.5">
                {TEXTOS.map((inv, idx) => (
                  <article
                    key={inv.t}
                    className="rounded-xl bg-white/[0.035] border border-white/10 p-4 sm:p-5 space-y-2.5"
                  >
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs text-[#52b77a]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <h3 className="font-serif text-2xl font-semibold text-[#f3faf5]">{inv.t}</h3>
                    </div>
                    <p className="text-sm leading-relaxed text-[#d7e6dd]">{inv.p}</p>
                    {inv.pagina && (
                      <p className="text-sm leading-relaxed text-[#d7e6dd]">
                        <strong className="text-[#bfe9cf]">En la página.</strong> {inv.pagina}
                      </p>
                    )}
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => onExploreInvitation(inv)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#52b77a]/18 hover:bg-[#52b77a]/28 border border-[#52b77a]/55 px-3.5 py-1.5 text-xs font-medium text-[#d8ffe6] transition-colors cursor-pointer"
                      >
                        <span>Explorar esta escucha en el árbol</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                ))}
                <article className="rounded-xl bg-white/[0.035] border border-white/10 p-4 sm:p-5 space-y-2.5">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs text-[#52b77a]">
                      {String(TEXTOS.length + 1).padStart(2, '0')}
                    </span>
                    <h3 className="font-serif text-2xl font-semibold text-[#f3faf5]">Componer</h3>
                  </div>
                  <p className="text-sm leading-relaxed text-[#d7e6dd]">
                    En Componer, el yarumo suena siempre acompañado por el viento, el agua, la
                    cigarra andina y la chinche de agua. A estas voces puedes sumar hasta 20 seres
                    más y crear tu propio espécimen sonoro.
                  </p>
                  <p className="text-sm leading-relaxed text-[#d7e6dd]">
                    En la página, entra a «Componer» y toca los círculos para agregar o retirar las
                    voces. Ajusta el volumen de cada una en el panel correspondiente. En «Tu
                    espécimen» podrás ver las relaciones entre los seres que elegiste y las
                    frecuencias en las que suenan. Así podrás explorar cómo se entrelazan sus voces
                    sin que unas oculten a otras.
                  </p>
                  <p className="text-sm leading-relaxed text-[#d7e6dd]">
                    En el celular, los controles de volumen y «Tu espécimen» están en pestañas
                    desplegables. Tócalas para abrirlas y vuelve a tocarlas para regresar a la vista
                    del árbol. En el computador también puedes ocultar «Tu espécimen» con un clic en
                    su título para ver solo el árbol.
                  </p>
                  <p className="text-sm leading-relaxed text-[#d7e6dd]">
                    Si navegas con el teclado o con un lector de pantalla, presiona la tecla Tab
                    para abrir la lista «Seres del yarumo», ordenada alfabéticamente. Con Enter
                    sumas o retiras cada voz, igual que al tocar los círculos.
                  </p>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => onIr('componer')}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#52b77a]/18 hover:bg-[#52b77a]/28 border border-[#52b77a]/55 px-3.5 py-1.5 text-xs font-medium text-[#d8ffe6] transition-colors cursor-pointer"
                    >
                      <span>Ir a Componer</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              </div>
            </>
          )}
        </div>
        <div className="yc-sigue">
          <button type="button" className="yc-btn" onClick={() => onIr('inicio')}>
            Volver al inicio
          </button>
          <button type="button" className="yc-btn" onClick={() => onIr('componer')}>
            Ir a Componer
          </button>
          <button type="button" className="yc-btn pri" onClick={() => onIr('escuchar')}>
            Ir a Escuchar
          </button>
        </div>
      </div>
    </div>
  );
}
