import { useState } from 'react';
import { SER_MAP, type EstadoFiltro, type Relacion } from '../data/yarumoData';
import { redDeComposicion } from '../data/redComposicion';
import { Glifo } from './Navegacion';

const nombre = (id: string) => SER_MAP[id]?.nombre ?? id;
const plural = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;

/** Panel de Componer con las conexiones que forma la mezcla. */
export function TuEspecimen({
  ids,
  filtros,
  alCambiarPasado,
}: {
  ids: string[];
  filtros: EstadoFiltro;
  alCambiarPasado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const { relaciones, vecinos } = redDeComposicion(ids, filtros);
  const orden = (r: Relacion) => Math.max(ids.indexOf(r.de), ids.indexOf(r.a));
  const lista = [...relaciones].sort((a, b) => orden(b) - orden(a));
  const n = ids.filter((x) => x !== 'yarumo').length;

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
        <button
          type="button"
          className={'yc-chip yc-hum' + (filtros.pasado ? ' on' : '')}
          aria-pressed={filtros.pasado}
          onClick={alCambiarPasado}
        >
          {filtros.pasado ? 'Quitar las voces del humedal' : 'Sumar las voces del humedal'}
        </button>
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
