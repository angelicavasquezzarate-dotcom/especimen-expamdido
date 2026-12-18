import { ArrowRight, X } from 'lucide-react';
import { TEXTOS, type TextoInvitacion } from '../data/yarumoData';
import { BotanicalPlate } from './BotanicalPlateFallback';
import type { Seccion } from './Navegacion';

export type EditorialTab = 'arbol' | 'escuchar';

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
  if (!open) return null;

  return (
    <div
      className="yc-modal fixed inset-0 z-40 flex items-center justify-center bg-[#060e0a]/80 p-3 sm:p-6"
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
            <span className="text-[#5e7567]">·</span>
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
                      Hace unos quince años una semilla de yarumo germinó bajo una palma, en la Sala
                      Abierta del Parque Explora. Todo indica que lo hizo sola. Creció rápido hacia
                      la luz, como las especies pioneras, las primeras en llegar a un claro. Su
                      nombre también habita el territorio, en lugares como Yarumal y Yarumito.
                    </p>
                    <p>
                      La tierra donde echó raíces guarda otra historia. Según la memoria del lugar,
                      hasta hace cuarenta o cincuenta años el corredor que hoy ocupan el Parque
                      Norte, el Jardín Botánico, Explora y la Universidad de Antioquia era un
                      humedal, con lagunas, garzas y coros de ranas. Calles y edificios lo
                      cubrieron, aunque el agua permanece. La sala está bajo el nivel freático, y
                      cada día se bombea para evitar que se inunde. De aquel sistema sobrevive el
                      lago del Parque Norte.
                    </p>
                    <p>
                      En su juventud una poda cortó el tronco. Desde la herida siguió creciendo y se
                      dividió en dos ejes, un fenómeno que los inventarios forestales llaman{' '}
                      <em>reiteración</em>. La obra retoma esa palabra como persistencia, la del
                      árbol que vuelve a brotar y la del relato que, al repetirse, mantiene presente
                      el agua oculta.
                    </p>
                    <p>
                      Pequeñas cicatrices recuerdan otro tiempo, cuando se abrían para mostrar a los
                      visitantes las hormigas que viven dentro del tallo. Esa práctica terminó. Hoy,
                      alrededor de su ronda, comienza la conversación con quienes recorren la sala.
                    </p>
                    <p>
                      Un yarumo vive unos treinta años, y este va por la mitad de su vida. Cuando
                      caiga abrirá un claro donde germinarán otras especies.
                    </p>
                    <p>
                      Un ser vivo se prolonga en aquello que lo sostiene. Este yarumo continúa en
                      las hormigas, las aves, el agua y las personas que lo escuchan. La obra llama
                      espécimen expandido a esa trama, que tiene largo, ancho, profundidad y tiempo,
                      y se sostiene en una resonancia de dos direcciones, percibir y ser percibido.
                    </p>
                    <p>
                      La instalación invita a pensar las plantas como seres capaces de percibir su
                      entorno, guardar huellas de lo vivido y comunicarse con otras especies. Busca
                      una restauración acústica. Hace sonar en el árbol las voces de un territorio
                      sano, como llamado para que vuelvan las que faltan. Quien lo abraza forma
                      parte del espécimen.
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

          {tab === 'escuchar' && (
            <>
              <p className="text-[15px] leading-relaxed text-[#dcebe1]">
                Invitaciones para estar frente al árbol. Léalas junto al tronco, con la mano o el
                oído sobre la corteza, o active cada escena directamente en el yarumo interactivo.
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
              </div>

              <div className="rounded-xl bg-white/[0.03] border border-white/10 px-4 py-3 text-xs text-[#b7cbc0]">
                Estos textos tendrán versión en Lengua de Señas Colombiana y en audio.
              </div>

              <footer className="border-t border-white/10 pt-4 space-y-3 text-xs leading-relaxed text-[#9cb3a5]">
                <p className="text-[#dcebe1]">
                  Árboles Fónicos pasa de la memoria histórica a una justicia ecosistémica. Escuchar
                  a un árbol es reconocer a todos los seres que lo hacen posible.
                </p>
                <p>
                  Fuentes · inventario forestal y de fauna del Parque Explora (2025), estudios de
                  ruido y humedales del Valle de Aburrá, literatura sobre la relación entre{' '}
                  <em>Cecropia</em> y las hormigas <em>Azteca</em> y sobre la dispersión de sus
                  frutos por aves y murciélagos.
                </p>
                <div className="pt-1 space-y-1.5">
                  <h4 className="font-serif text-sm font-semibold text-[#e8f4ec]">Ficha técnica</h4>
                  <ul className="list-disc pl-4 space-y-1 text-[#b5cabe]">
                    <li>Espécimen expandido del yarumo · Yarumo polifónico, 2026</li>
                    <li>Concepción, dirección artística y composición sonora · Leonel Vásquez</li>
                    <li>
                      Investigación, curaduría de contenidos y textos · Angélica Vásquez Zárate
                    </li>
                    <li>Fotografía · Angélica Vásquez Zárate</li>
                    <li>
                      Residencia Inteligencia Natural · Parque Explora y Área Metropolitana del
                      Valle de Aburrá
                    </li>
                    <li>Desarrollo · React, Three.js y Web Audio API</li>
                  </ul>
                </div>
                <div className="pt-1 space-y-1.5">
                  <h4 className="font-serif text-sm font-semibold text-[#e8f4ec]">
                    Agradecimientos
                  </h4>
                  <p>
                    A los miembros de la comunidad que caminaron, escucharon y recordaron con
                    nosotros durante el laboratorio de investigación-creación de noviembre de 2026.
                    Al equipo del Parque Explora, que nos acompañó con mucha dedicación en todo el
                    proceso, al biólogo que cuida con tanto amor al yarumo y a los mediadores que
                    comparten su historia con cada visitante. Al botánico Mario Quijano Abril y al
                    herpetólogo Mauricio Rivera Correa, por abrirnos la puerta a la vida de las
                    plantas y de las ranas del valle. Y a todas las personas que, con sus estudios y
                    memorias sobre el agua, la fauna y la flora del Valle de Aburrá, hicieron
                    posible este espécimen.
                  </p>
                </div>
              </footer>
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
