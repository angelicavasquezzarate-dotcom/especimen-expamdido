import { RELACIONES, SER_MAP, esSerVisible, type EstadoFiltro, type Relacion } from './yarumoData';

export interface RedComposicion {
  /** Relaciones de escucha entre las voces reunidas (incluye al yarumo). */
  relaciones: Relacion[];
  /** Pares de voces cercanas que suenan al mismo tiempo. */
  vecinos: [string, string][];
}

/**
 * Conexiones de una composición: las relaciones de escucha entre las voces que suenan
 * y, para cada voz, sus dos vecinas más cercanas en el espacio.
 */
export function redDeComposicion(ids: string[], filtros: EstadoFiltro): RedComposicion {
  const activos = new Set(ids);
  const relaciones: Relacion[] = [];
  const vecinos: [string, string][] = [];
  const ya = new Set<string>();
  const visible = (id: string) => Boolean(SER_MAP[id]) && esSerVisible(SER_MAP[id], filtros);
  const clave = (a: string, b: string) => [a, b].sort().join('|');

  for (const r of RELACIONES) {
    const de = activos.has(r.de) || r.de === 'yarumo';
    const a = activos.has(r.a) || r.a === 'yarumo';
    if (de && a && (!r.pasado || filtros.pasado) && visible(r.de) && visible(r.a)) {
      relaciones.push(r);
      ya.add(clave(r.de, r.a));
    }
  }

  const voces = ids.filter((x) => x !== 'yarumo' && visible(x));
  const distancia = (a: string, b: string) => {
    const p = SER_MAP[a].pos3d;
    const q = SER_MAP[b].pos3d;
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  };
  for (const a of voces) {
    const cercanas = voces
      .filter((x) => x !== a)
      .sort((x, y) => distancia(a, x) - distancia(a, y))
      .slice(0, 2);
    for (const b of cercanas) {
      const k = clave(a, b);
      if (!ya.has(k)) {
        ya.add(k);
        vecinos.push([a, b]);
      }
    }
  }
  return { relaciones, vecinos };
}
