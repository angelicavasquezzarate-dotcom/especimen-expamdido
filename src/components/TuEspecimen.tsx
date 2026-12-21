import { useState } from 'react';
import { SER_MAP, type EstadoFiltro, type Relacion } from '../data/yarumoData';
import { redDeComposicion } from '../data/redComposicion';
import { Glifo } from './Navegacion';
import { bandaSer, formatoBanda } from '../data/audios';

// Eje de frecuencia logarítmico, de 100 Hz a 20 kHz, como se escucha.
const F_MIN = 100;
const F_MAX = 20000;
const posLog = (hz: number) =>
  (100 * Math.log(Math.min(F_MAX, Math.max(F_MIN, hz)) / F_MIN)) / Math.log(F_MAX / F_MIN);

const nombre = (id: string) => SER_MAP[id]?.nombre ?? id;
const plural = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;

/** Panel de Componer con las conexiones que forma la mezcla. */
export function TuEspecimen({ ids, filtros }: { ids: string[]; filtros: EstadoFiltro }) {
  // En el computador empieza abierto; en el celular, plegado. Siempre se puede ocultar.
  const [abierto, setAbierto] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 641px)').matches,
  );
  const { relaciones, vecinos } = redDeComposicion(ids, filtros);
  const orden = (r: Relacion) => Math.max(ids.indexOf(r.de), ids.indexOf(r.a));
  const lista = [...relaciones].sort((a, b) => orden(b) - orden(a));
  const n = ids.filter((x) => x !== 'yarumo').length;
  const bandas = ids
    .map((id) => ({ id, b: bandaSer(id) }))
    .filter((x): x is { id: string; b: NonNullable<ReturnType<typeof bandaSer>> } => Boolean(x.b))
    .sort((x, y) => x.b.picoHz - y.b.picoHz);

  return (
    <section
      className={'yc-red' + (abierto ? ' ab' : '')}
      aria-label="Conexiones de tu composición"
    >
      <button
        type="button"
        className="yc-red-cab"
        aria-expanded={abierto}
        onClick={() => setAbierto(!abierto)}
      >
        <h2>Tu espécimen</h2>
        <span>
          {plural(n, 'voz', 'voces')} y{' '}
          {plural(relaciones.length + vecinos.length, 'conexión', 'conexiones')}
        </span>
      </button>
      <div className="yc-red-cue yarumo-scroll">
        <ul className="yc-trazos">
          <li>
            <i className="g" />
            Un ser escucha a otro
          </li>
          <li>
            <i />
            Suenan al mismo tiempo
          </li>
        </ul>
        {bandas.length > 0 && (
          <div className="yc-bandas">
            <h3>Frecuencias de tu mezcla</h3>
            <p>
              Cada barra muestra dónde suena una voz, de lo grave a lo agudo. Si dos barras se
              cruzan, esas voces se cubren entre sí.
            </p>
            <ul>
              {bandas.map(({ id, b }) => (
                <li key={id} title={`${nombre(id)}: ${formatoBanda(b)}`}>
                  <span className="n">{nombre(id)}</span>
                  <span className="eje">
                    <i
                      style={{
                        left: `${posLog(b.bajaHz)}%`,
                        width: `${Math.max(1.5, posLog(b.altaHz) - posLog(b.bajaHz))}%`,
                        background: SER_MAP[id]?.color,
                      }}
                    />
                  </span>
                  <span className="v">{formatoBanda(b)}</span>
                </li>
              ))}
            </ul>
            <div className="esc" aria-hidden="true">
              <span style={{ left: `${posLog(100)}%` }}>100 Hz</span>
              <span style={{ left: `${posLog(1000)}%` }}>1 kHz</span>
              <span style={{ left: `${posLog(10000)}%` }}>10 kHz</span>
            </div>
          </div>
        )}
        {lista.length ? (
          <ul className="yc-rel" aria-live="polite">
            {lista.map((r) => (
              <li key={r.de + r.a + r.canal}>
                <strong>
                  <Glifo tipo={SER_MAP[r.de].tipoSer} />
                  {nombre(r.de)}
                  <span aria-label="llega a">→</span>
                  {nombre(r.a)}
                </strong>
                <p>{r.texto}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p>Toca un círculo y aparecerá con quién se conecta.</p>
        )}
      </div>
    </section>
  );
}
