import { useState, type ReactNode } from 'react';
import {
  CANALES,
  ETAPAS,
  GRUPOS,
  KRAUSE,
  KRAUSE_COUNTS,
  MODOS,
  MOMENTOS,
  SERES,
  TEMPORADAS,
  VISTAS,
  estaEnGrupo,
  notaTemporalSer,
  type CanalId,
  type CapaVisual,
  type CategoriaKrause,
  type EstadoFiltro,
  type GrupoId,
  type ModoTemporal,
  type MomentoId,
  type TemporadaId,
  type VistaId,
} from '../data/yarumoData';
import { Glifo } from './Navegacion';

interface BottomDockProps {
  filtros: EstadoFiltro;
  capa: CapaVisual;
  selectedId: string;
  activeVista: VistaId;
  filtersOpen: boolean;
  reducedMotion: boolean;
  onToggleFilters: () => void;
  onToggleReducedMotion: () => void;
  onChangeModo: (modo: ModoTemporal) => void;
  onChangeEtapa: (etapa: number) => void;
  onChangeMomento: (momento: MomentoId) => void;
  onChangeTemporada: (temporada: TemporadaId) => void;
  onChangeKrause: (krause: 'todas' | CategoriaKrause) => void;
  onChangeGrupo: (grupo: 'todos' | GrupoId) => void;
  onToggleCanal: (canal: CanalId) => void;
  onToggleCapa: () => void;
  onTogglePasado: () => void;
  onSelectVista: (vista: VistaId) => void;
  onSelectSer: (id: string) => void;
}

const CANAL_ORDER: CanalId[] = ['madera', 'aire', 'suelo', 'agua'];
const KRAUSE_ORDER: CategoriaKrause[] = ['biofonia', 'geofonia', 'antropofonia'];
const GRUPO_ORDER: GrupoId[] = [
  'centro',
  'dependiente',
  'independiente',
  'transitorio',
  'entorno',
  'posible',
];

interface Paso {
  k: string;
  n: string;
  s: string;
  on: boolean;
  go: () => void;
}

/** Barra inferior de Escuchar: cuándo escuchar, acercarse a una zona y opciones de filtro. */
export function BottomDock({
  filtros: t,
  capa,
  selectedId,
  activeVista,
  filtersOpen,
  reducedMotion,
  onToggleFilters,
  onToggleReducedMotion,
  onChangeModo,
  onChangeEtapa,
  onChangeMomento,
  onChangeTemporada,
  onChangeKrause,
  onChangeGrupo,
  onToggleCanal,
  onToggleCapa,
  onTogglePasado,
  onSelectVista,
  onSelectSer,
}: BottomDockProps) {
  const [mas, setMas] = useState(false);
  const nCanales = CANAL_ORDER.filter((c) => t.canales[c]).length;
  const seres = SERES.filter((s) => estaEnGrupo(s, t));
  const nFiltros =
    (t.krause === 'todas' ? 0 : 1) +
    (t.grupo === 'todos' ? 0 : 1) +
    (nCanales < CANAL_ORDER.length ? 1 : 0);

  const texto =
    t.modo === 'vida'
      ? (ETAPAS[t.etapa]?.texto ?? '')
      : t.modo === 'dia'
        ? (MOMENTOS.find((m) => m.id === t.momento)?.texto ?? '')
        : (TEMPORADAS.find((x) => x.id === t.temporada)?.texto ?? '');

  const limpiar = () => {
    onChangeKrause('todas');
    onChangeGrupo('todos');
    CANAL_ORDER.forEach((c) => {
      if (!t.canales[c]) onToggleCanal(c);
    });
  };

  const pasos: Paso[] =
    t.modo === 'vida'
      ? ETAPAS.map((e, j) => ({
          k: e.nombre,
          n: e.nombre,
          s: e.anio,
          on: t.etapa === j,
          go: () => onChangeEtapa(j),
        }))
      : t.modo === 'dia'
        ? MOMENTOS.map((m) => ({
            k: m.id,
            n: m.nombre,
            s: m.hora,
            on: t.momento === m.id,
            go: () => onChangeMomento(m.id),
          }))
        : TEMPORADAS.map((x) => ({
            k: x.id,
            n: x.nombre,
            s: '',
            on: t.temporada === x.id,
            go: () => onChangeTemporada(x.id),
          }));

  const chip = (k: string, on: boolean, go: () => void, children: ReactNode, title?: string) => (
    <button
      key={k}
      type="button"
      className={'yc-chip' + (on ? ' on' : '')}
      aria-pressed={on}
      onClick={go}
      title={title}
    >
      {children}
    </button>
  );
  const punto = (c: string) => <span className="yc-dot" style={{ backgroundColor: c }} />;
  const bloque = (titulo: string, ayuda: string, children: ReactNode) => (
    <div className="yc-bloque">
      <h3>{titulo}</h3>
      <p>{ayuda}</p>
      <div className="yc-fila">{children}</div>
    </div>
  );

  return (
    <div className="yc-dock">
      {filtersOpen && (
        <section aria-label="Filtros de escucha" className="yc-filtros yarumo-scroll">
          <div className="yc-filtros-cab">
            <div>
              <h2>Elegir qué voces quedan en el árbol</h2>
              <p>Al comenzar están todas encendidas. Elige una opción y verás solo esas voces.</p>
            </div>
            <div className="yc-fila">
              <button type="button" className="yc-btn" onClick={limpiar} disabled={nFiltros === 0}>
                Ver todas de nuevo
              </button>
              <button type="button" className="yc-btn pri" onClick={onToggleFilters}>
                Listo
              </button>
            </div>
          </div>
          <div className="yc-dos">
            {bloque(
              'Tipo de voz',
              t.krause === 'todas'
                ? 'Seres vivos, agua y clima, o ciudad.'
                : KRAUSE[t.krause].t + '.',
              [
                chip('todas', t.krause === 'todas', () => onChangeKrause('todas'), 'Todas'),
                ...KRAUSE_ORDER.filter((k) => KRAUSE_COUNTS[k] > 0 || t.krause === k).map((k) =>
                  chip(k, t.krause === k, () => onChangeKrause(t.krause === k ? 'todas' : k), [
                    punto(KRAUSE[k].c),
                    <span key="n">{KRAUSE[k].n}</span>,
                  ]),
                ),
              ],
            )}
            {bloque(
              'Por dónde viaja el sonido',
              'Toca un camino para apagarlo o encenderlo.',
              CANAL_ORDER.map((c) =>
                chip(
                  c,
                  t.canales[c],
                  () => onToggleCanal(c),
                  [
                    punto(t.canales[c] ? CANALES[c].c : '#55665d'),
                    <span key="n">{CANALES[c].n}</span>,
                  ],
                  CANALES[c].t,
                ),
              ),
            )}
          </div>
          {bloque(
            'Relación con el yarumo',
            t.grupo === 'todos'
              ? 'Quiénes viven en él, quiénes lo visitan y quiénes podrían volver.'
              : GRUPOS[t.grupo].t + '.',
            [
              chip('todos', t.grupo === 'todos', () => onChangeGrupo('todos'), 'Todos'),
              ...GRUPO_ORDER.map((g) =>
                chip(
                  g,
                  t.grupo === g,
                  () => onChangeGrupo(t.grupo === g ? 'todos' : g),
                  GRUPOS[g].n,
                ),
              ),
            ],
          )}
          {bloque(
            'Ir directo a un ser',
            'Elige un nombre para abrir su ficha y escucharlo.',
            seres.map((s) => {
              const nota = notaTemporalSer(s, t);
              return chip(
                s.id,
                s.id === selectedId,
                () => {
                  onSelectSer(s.id);
                  onToggleFilters();
                },
                [
                  <Glifo key="g" tipo={s.tipoSer} />,
                  <span key="n">{s.nombre}</span>,
                  nota && <small key="s">{nota}</small>,
                ],
              );
            }),
          )}
        </section>
      )}

      <footer className="yc-pie">
        <div className="yc-pie-fila">
          <span className="yc-preg">¿Cuándo escuchar?</span>
          <div role="group" aria-label="Recorridos en el tiempo" className="yc-seg">
            {MODOS.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={t.modo === m.id}
                className={t.modo === m.id ? 'on' : ''}
                onClick={() => onChangeModo(m.id)}
              >
                {m.n}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="yc-btn yc-mas"
            aria-expanded={mas}
            onClick={() => {
              setMas(!mas);
              if (filtersOpen) onToggleFilters();
            }}
          >
            {mas ? 'Menos opciones' : nFiltros > 0 ? `Más opciones (${nFiltros})` : 'Más opciones'}
          </button>
        </div>
        <div className="yc-pie-fila">
          <div className="yc-pasos">
            {pasos.map((p) =>
              chip(p.k, p.on, p.go, [
                <span key="n">{p.n}</span>,
                p.s && <small key="s">{p.s}</small>,
              ]),
            )}
          </div>
          <p className="yc-texto">{texto}</p>
        </div>
        <div className="yc-grupo yc-cerca">
          <span className="yc-preg">Acercarse a</span>
          <div className="yc-pasos">
            {VISTAS.map((v) =>
              chip(v.id, activeVista === v.id, () => onSelectVista(v.id), v.nombre),
            )}
          </div>
        </div>
        {mas && (
          <div className="yc-extra">
            <div className="yc-grupo">
              <span className="yc-preg">Cambiar la vista</span>
              <div className="yc-pasos">
                {chip(
                  'l',
                  false,
                  onToggleCapa,
                  capa === 'lidar' ? 'Ver el árbol con corteza' : 'Ver el árbol en puntos de luz',
                )}
                {chip(
                  'p',
                  t.pasado,
                  onTogglePasado,
                  'Otro pasado posible',
                  'Las voces que sonarían si el humedal siguiera aquí',
                )}
                {chip(
                  'f',
                  filtersOpen || nFiltros > 0,
                  onToggleFilters,
                  nFiltros > 0 ? `Filtrar voces (${nFiltros})` : 'Filtrar voces',
                )}
                {chip('m', reducedMotion, onToggleReducedMotion, 'Menos movimiento')}
              </div>
            </div>
            {t.pasado && (
              <p className="yc-texto izq">
                Se suman las voces que sonarían si el humedal siguiera aquí.
              </p>
            )}
          </div>
        )}
      </footer>
    </div>
  );
}
