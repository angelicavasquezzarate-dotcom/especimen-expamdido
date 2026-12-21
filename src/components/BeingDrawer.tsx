import { ChevronRight, Volume2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CANALES,
  GRUPOS,
  KRAUSE,
  RELACIONES,
  SERES,
  SER_MAP,
  ZONA_LABELS,
  colorDeSer,
  describirCuandoSuena,
  describirEstadoSer,
  etiquetaOrigenDato,
  rotuloCuando,
  rotuloQueEscucha,
  rotuloQuienEscucha,
  type CanalId,
  type EstadoFiltro,
  type Relacion,
  type Ser,
} from '../data/yarumoData';
import { AUDIOS, bandaDe, espectroDe, formatoBanda, formatoHz, urlAudio } from '../data/audios';

interface BeingDrawerProps {
  ser: Ser;
  filtros: EstadoFiltro;
  open: boolean;
  onToggleOpen: () => void;
  /** Archivo que suena ahora para el ser (para mostrar su espectrograma). */
  getPista: (serId: string) => string | null;
  onSelectSer: (id: string) => void;
  onFeelSound: (ser: Ser) => void;
  getAudioEnergy: () => number;
  soundEnabled: boolean;
}

const DEFAULT_CHANNEL_BY_SER: Record<string, CanalId> = {
  yarumo: 'madera',
  hormigas: 'madera',
  ardilla: 'madera',
  iguana: 'madera',
  zarigueyas: 'madera',
  escarabajos: 'suelo',
  suelo: 'suelo',
  agua: 'agua',
  charca: 'agua',
  murcielagos: 'aire',
};

/** Las cuatro grabaciones del agua y las dos del viento llevan las voces de los demás. */
const esAgua = (id: string) => id === 'agua' || id.startsWith('agua_');
const esViento = (id: string) => id === 'viento' || id.startsWith('viento_');

export function BeingDrawer({
  ser,
  filtros,
  open,
  onToggleOpen,
  getPista,
  onSelectSer,
  onFeelSound,
  getAudioEnergy,
  soundEnabled,
}: BeingDrawerProps) {
  const pistaInicial = AUDIOS[ser.id]?.pistas[0]?.archivo ?? null;
  const [pista, setPista] = useState<string | null>(pistaInicial);
  const getPistaRef = useRef(getPista);
  getPistaRef.current = getPista;
  void getAudioEnergy;

  // El espectrograma sigue a la pista que está sonando (algunos seres tienen varias).
  useEffect(() => {
    setPista(getPistaRef.current(ser.id) ?? pistaInicial);
    const id = window.setInterval(() => {
      const p = getPistaRef.current(ser.id);
      if (p) setPista((prev) => (prev === p ? prev : p));
    }, 400);
    return () => window.clearInterval(id);
  }, [ser.id, pistaInicial]);
  const banda = pista ? bandaDe(pista) : null;

  const krauseInfo = KRAUSE[ser.krause];
  const grupoInfo = GRUPOS[ser.grupo];
  const color = colorDeSer(ser);
  const stateNote = describirEstadoSer(ser, filtros);

  const { incoming, outgoing } = useMemo(() => {
    // La ficha muestra todas las relaciones del ser, sin depender de la hora, la etapa ni los filtros.
    const visibleRels = RELACIONES.filter((r) => SER_MAP[r.de] && SER_MAP[r.a]);
    // El viento y el agua no escuchan: recogen las voces y las llevan hasta el yarumo.
    const lleva = (canal: CanalId, texto: string, incluye: (s: Ser) => boolean): Relacion[] =>
      SERES.filter((s) => s.id !== ser.id && s.id !== 'yarumo' && incluye(s)).map((s) => ({
        de: s.id,
        a: ser.id,
        canal,
        texto,
      }));
    if (esViento(ser.id)) {
      return {
        incoming: lleva(
          'aire',
          'El viento recoge su voz y la lleva hasta el yarumo.',
          (s) => !esAgua(s.id) && !esViento(s.id) && s.id !== 'chinche_agua',
        ),
        outgoing: visibleRels.filter((r) => r.de === ser.id),
      };
    }
    if (esAgua(ser.id)) {
      return {
        incoming: lleva(
          'agua',
          'El agua recoge su voz y la lleva hasta las raíces del yarumo.',
          (s) => s.zona === 'agua' && !esAgua(s.id),
        ),
        outgoing: visibleRels.filter((r) => r.de === ser.id),
      };
    }
    return {
      incoming: visibleRels.filter((r) => r.a === ser.id),
      outgoing: visibleRels.filter((r) => r.de === ser.id),
    };
  }, [ser.id]);

  const primaryCanal: CanalId =
    DEFAULT_CHANNEL_BY_SER[ser.id] ?? outgoing[0]?.canal ?? incoming[0]?.canal ?? 'aire';
  const canalInfo = CANALES[primaryCanal];

  if (!open) {
    return (
      <div className="yc-ficha-cerrada fixed top-[68px] right-4 z-20">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-label="Abrir ficha de escucha"
          className="flex items-center gap-2 rounded-full bg-[#0d1914]/92 border border-[#d6eadf]/18 px-3.5 py-2 text-xs font-medium text-[#edf5ef] shadow-lg hover:border-[#d6eadf]/40 transition-colors cursor-pointer"
        >
          <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
          <span>{ser.nombre}</span>
          <ChevronRight className="h-3.5 w-3.5 text-[#9eb5a7] rotate-180" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Ficha de escucha del ser seleccionado"
      className="fixed top-[68px] right-4 bottom-[126px] z-20 w-[min(352px,calc(100vw-2rem))] rounded-2xl bg-[#0c1712]/92 border border-[#d6eadf]/14 text-[#edf5ef] shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 pt-3.5 pb-3 border-b border-white/10 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-mono uppercase tracking-[0.08em]">
            <span
              className="inline-flex items-center gap-1.5 font-medium"
              style={{ color }}
              title={`Categoría: ${krauseInfo.t}`}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
              {krauseInfo.n}
            </span>
            {ser.krauseNota && (
              <span className="text-[#9fb6a8] normal-case tracking-normal">({ser.krauseNota})</span>
            )}
            <span className="text-[#6f8678]">·</span>
            <span className="text-[#a5bbb0]" title={grupoInfo.t}>
              {grupoInfo.n}
            </span>
          </div>

          <h2 className="mt-1 font-serif text-[26px] leading-[1.08] font-semibold text-[#f3f9f5]">
            {ser.nombre}
          </h2>
          <p className="mt-0.5 text-xs italic text-[#9db4a6]">{ser.sci}</p>
        </div>

        <button
          type="button"
          onClick={onToggleOpen}
          title="Cerrar"
          aria-label="Cerrar"
          className="shrink-0 rounded-full p-1.5 text-[#9eb5a7] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
        <dl className="rounded-xl bg-white/[0.03] border border-white/[0.08] px-3 py-2.5 space-y-2 text-xs">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-[11px] text-[#8ea799] shrink-0">Dónde vive</dt>
            <dd className="text-[#e6f2ea] text-right">{ZONA_LABELS[ser.zona]}</dd>
          </div>
          <div className="space-y-0.5">
            <dt className="text-[11px] text-[#8ea799]">{rotuloCuando(ser)}</dt>
            <dd className="text-[#e6f2ea] leading-snug">{ser.momentoTexto}</dd>
          </div>
          {ser.climaTexto && (
            <div className="space-y-0.5">
              <dt className="text-[11px] text-[#8ea799]">Clima o temporada</dt>
              <dd className="text-[#e6f2ea] leading-snug">{ser.climaTexto}</dd>
            </div>
          )}
          <div className="space-y-0.5">
            <dt className="text-[11px] text-[#8ea799]">Desde cuándo acompaña al yarumo</dt>
            <dd className="text-[#e6f2ea] leading-snug">{describirCuandoSuena(ser)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-[11px] text-[#8ea799] shrink-0">Origen de la información</dt>
            <dd className="text-[#e6f2ea] text-right">{etiquetaOrigenDato(ser.tipoDato)}</dd>
          </div>
        </dl>

        <p className="px-3 text-[13.5px] leading-relaxed text-[#dbe9e0]">{ser.texto}</p>

        {stateNote && (
          <div className="rounded-xl bg-[#16271f] border border-[#d8b778]/25 px-3 py-2 text-xs leading-snug text-[#e8d5a8]">
            {stateNote}
          </div>
        )}

        {!AUDIOS[ser.id] && ser.id !== 'yarumo' && ser.sonido && (
          <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-[13px] text-[#cfe3d7]">
            {ser.sonido}
          </p>
        )}

        {/* Caja de sonido: solo para los seres que tienen grabación */}
        {AUDIOS[ser.id] && (
          <div className="rounded-xl bg-[#102019] border border-white/10 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onFeelSound(ser)}
                className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#08150f] transition-transform active:scale-95 cursor-pointer shrink-0"
                style={{ backgroundColor: color }}
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Escuchar</span>
              </button>
            </div>

            {pista && (
              <figure className="space-y-1.5">
                <img
                  src={urlAudio(espectroDe(pista))}
                  alt={`Espectrograma del sonido de ${ser.frase}`}
                  className="w-full rounded-lg border border-white/10"
                  loading="lazy"
                />
                {banda && (
                  <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 text-[12px] text-[#cfe3d7]">
                    <span>
                      <span className="text-[#8ea799]">Banda de frecuencia </span>
                      {formatoBanda(banda)}
                    </span>
                    <span>
                      <span className="text-[#8ea799]">Más fuerte en </span>
                      {formatoHz(banda.picoHz)}
                    </span>
                  </figcaption>
                )}
              </figure>
            )}

            <p className="text-[12px] leading-snug text-[#cfe3d7]">{AUDIOS[ser.id].credito}</p>
            {ser.sonido && <p className="text-[11px] leading-snug text-[#9eb5a7]">{ser.sonido}</p>}
          </div>
        )}

        {/* Incoming relations: Lo que escucha */}
        <section className="space-y-1.5">
          <div className="px-3 flex items-baseline justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#dcebe2]">
              {esViento(ser.id)
                ? 'Qué voces lleva el viento'
                : esAgua(ser.id)
                  ? 'Qué voces lleva el agua'
                  : rotuloQueEscucha(ser)}
            </h3>
            <span className="text-[11px] text-[#8ea799]">{incoming.length}</span>
          </div>
          {incoming.length === 0 ? (
            <p className="px-3 text-xs text-[#859d8f] italic">
              En este momento no escucha a otros seres.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {incoming.map((rel, idx) => {
                const origin = SER_MAP[rel.de];
                const ch = CANALES[rel.canal];
                if (!origin) return null;
                return (
                  <li key={`${rel.de}-${rel.canal}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => onSelectSer(origin.id)}
                      className="w-full text-left rounded-xl bg-white/[0.035] hover:bg-white/[0.08] border border-white/[0.07] px-2.5 py-2 text-xs leading-snug transition-colors cursor-pointer"
                    >
                      <span
                        className="inline-block h-2 w-2 rounded-full mr-1.5 align-middle"
                        style={{ backgroundColor: ch.c }}
                        title={ch.n}
                      />
                      <span className="font-semibold text-[#f0f7f2]">{origin.nombre}</span>
                      <span className="text-[#80988a]"> · </span>
                      <span className="text-[#cadcd1]">{rel.texto}</span>
                      {rel.ultrasonido && (
                        <span
                          className="ml-1.5 inline-block align-middle font-mono text-[9.5px] uppercase tracking-[0.08em] px-1.5 py-0.5 rounded border border-[#b490df]/45 bg-[#b490df]/14 text-[#d8c4f4]"
                          title="Señal ultrasónica por el aire (25–80 kHz)"
                        >
                          Ultrasonido
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Outgoing relations: Quién lo escucha */}
        <section className="space-y-1.5 pb-1">
          <div className="px-3 flex items-baseline justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#dcebe2]">
              {rotuloQuienEscucha(ser)}
            </h3>
            <span className="text-[11px] text-[#8ea799]">{outgoing.length}</span>
          </div>
          {outgoing.length === 0 ? (
            <p className="px-3 text-xs text-[#859d8f] italic">
              En este momento ningún ser lo escucha.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {outgoing.map((rel, idx) => {
                const target = SER_MAP[rel.a];
                const ch = CANALES[rel.canal];
                if (!target) return null;
                return (
                  <li key={`${rel.a}-${rel.canal}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => onSelectSer(target.id)}
                      className="w-full text-left rounded-xl bg-white/[0.035] hover:bg-white/[0.08] border border-white/[0.07] px-2.5 py-2 text-xs leading-snug transition-colors cursor-pointer"
                    >
                      <span
                        className="inline-block h-2 w-2 rounded-full mr-1.5 align-middle"
                        style={{ backgroundColor: ch.c }}
                        title={ch.n}
                      />
                      <span className="font-semibold text-[#f0f7f2]">{target.nombre}</span>
                      <span className="text-[#80988a]"> · </span>
                      <span className="text-[#cadcd1]">{rel.texto}</span>
                      {rel.ultrasonido && (
                        <span
                          className="ml-1.5 inline-block align-middle font-mono text-[9.5px] uppercase tracking-[0.08em] px-1.5 py-0.5 rounded border border-[#b490df]/45 bg-[#b490df]/14 text-[#d8c4f4]"
                          title="Señal ultrasónica por el aire (25–80 kHz)"
                        >
                          Ultrasonido
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </aside>
  );
}
