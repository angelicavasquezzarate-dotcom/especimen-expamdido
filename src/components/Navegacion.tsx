import { TIPOS_SER, glifoSer, type TipoSer } from '../data/yarumoData';

export type Seccion = 'inicio' | 'arbol' | 'escuchar' | 'componer';

export const SECCIONES: { id: Exclude<Seccion, 'inicio'>; n: string; t: string }[] = [
  { id: 'arbol', n: 'El árbol', t: 'Conoce la historia del yarumo del Parque Explora.' },
  {
    id: 'escuchar',
    n: 'Escuchar',
    t: 'Toca a los seres del árbol y descubre quién escucha a quién.',
  },
  { id: 'componer', n: 'Componer', t: 'Reúne voces y crea tu propia mezcla.' },
];

const GUIAS: Partial<Record<Seccion, { t: string; p: string[] }>> = {
  escuchar: {
    t: 'Cómo escuchar',
    p: [
      'Toca un círculo. Cada uno es un ser que se relaciona con el yarumo.',
      'Lee su ficha y descubre qué escucha y quién lo escucha.',
      'Cambia la hora, la temporada o la edad del árbol en la barra de abajo.',
    ],
  },
  componer: {
    t: 'Cómo componer',
    p: [
      'Toca un círculo para sumar su voz. El agua, la lluvia y el viento ya están sonando.',
      'Mira cómo crecen las conexiones entre los seres que reuniste.',
      'Sube o baja cada voz en el mezclador, o toca de nuevo su círculo para retirarla. Caben hasta 12.',
    ],
  },
};

export const ICONO_CASA = 'M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8M10 20v-6h4v6';
export const ICONO_AMPLIAR = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5';

export function Icono({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={17}
      height={17}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

/** Glifo de cada tipo de ser, igual al dibujo de su burbuja en la escena. */
export function Glifo({ tipo }: { tipo: TipoSer }) {
  return <span className="yc-gl" dangerouslySetInnerHTML={{ __html: glifoSer(tipo) }} />;
}

export function Leyenda({ clase }: { clase: string }) {
  return (
    <ul className={'yc-ley ' + clase} aria-label="Qué significa cada burbuja">
      {(Object.keys(TIPOS_SER) as TipoSer[]).map((k) => (
        <li key={k}>
          <Glifo tipo={k} />
          {TIPOS_SER[k].n}
        </li>
      ))}
    </ul>
  );
}

/** Portada: el árbol en puntos de luz y la entrada a las tres secciones. */
export function Inicio({ ir }: { ir: (s: Seccion) => void }) {
  return (
    <main className="yc-inicio">
      <div className="yc-inicio-caja">
        <h1>Yarumo polifónico</h1>
        <p className="yc-sub">Espécimen expandido del yarumo</p>
        <p className="yc-intro">
          En la Sala Abierta del Parque Explora vive un yarumo de dos ejes. Bajo sus raíces persiste
          el agua de un antiguo humedal.
        </p>
        <nav aria-label="Secciones">
          {SECCIONES.map((s) => (
            <button key={s.id} type="button" onClick={() => ir(s.id)}>
              <strong>{s.n}</strong>
              <span>{s.t}</span>
            </button>
          ))}
        </nav>
      </div>
    </main>
  );
}

/** Guía breve que aparece la primera vez que se entra a Escuchar o Componer. */
export function Ayuda({ seccion, cerrar }: { seccion: Seccion; cerrar: () => void }) {
  const g = GUIAS[seccion];
  if (!g) return null;
  return (
    <section className={'yc-guia ' + seccion} aria-label={g.t}>
      <h2>{g.t}</h2>
      <ol>
        {g.p.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ol>
      <h3>Qué es cada burbuja</h3>
      <Leyenda clase="guia" />
      <button type="button" className="yc-btn pri" onClick={cerrar}>
        Empezar
      </button>
    </section>
  );
}
