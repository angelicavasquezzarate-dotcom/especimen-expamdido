import { useState } from 'react';
import { esFondoComponer } from '../data/audios';
import { X } from 'lucide-react';
import { DEFAULT_BEING_LEVEL, sliderToDb } from '../audio/soundEngine';
import { KRAUSE, SER_MAP, type CategoriaKrause, type Ser } from '../data/yarumoData';

interface EyeMixerProps {
  activeBeingIds: string[];
  selectedId: string;
  beingLevels: Record<string, number>;
  onChangeBeingLevel: (serId: string, level: number) => void;
  onDeactivateBeing: (serId: string) => void;
}

const CATEGORY_ORDER: CategoriaKrause[] = ['geofonia', 'biofonia', 'antropofonia'];

function formatLevelLabel(value: number): string {
  if (value <= 0) return '0';
  const db = Math.round(sliderToDb(value));
  return `${db > 0 ? `+${db}` : db} dB`;
}

export function EyeMixer({
  activeBeingIds,
  selectedId,
  beingLevels,
  onChangeBeingLevel,
  onDeactivateBeing,
}: EyeMixerProps) {
  // En el celular el panel se pliega para dejar ver el árbol.
  const [abierto, setAbierto] = useState(false);
  const grouped: Record<CategoriaKrause, Ser[]> = {
    geofonia: [],
    biofonia: [],
    antropofonia: [],
  };

  for (let i = 0; i < activeBeingIds.length; i++) {
    const ser = SER_MAP[activeBeingIds[i]];
    if (!ser) continue;
    grouped[ser.krause].push(ser);
  }

  return (
    <aside
      aria-label="Mezclador de sonidos"
      className={
        'yc-mix pointer-events-none fixed top-[62px] left-3 sm:left-4 bottom-4 z-20 flex flex-col justify-start' +
        (abierto ? ' ab' : '')
      }
    >
      <button
        type="button"
        className="yc-mix-cab pointer-events-auto"
        aria-expanded={abierto}
        onClick={() => setAbierto(!abierto)}
      >
        Volúmenes · {activeBeingIds.length} {activeBeingIds.length === 1 ? 'voz' : 'voces'}
        <span>{abierto ? 'Cerrar' : 'Ver'}</span>
      </button>
      <div className="yc-mix-cue pointer-events-auto w-[min(238px,calc(100vw-2rem))] max-h-full overflow-y-auto rounded-lg bg-[#07120d]/28 px-2.5 py-2 text-[11px] text-[#e6f2eb] backdrop-blur-[3px] space-y-2.5">
        {CATEGORY_ORDER.map((cat) => {
          const info = KRAUSE[cat];
          const beings = grouped[cat];
          if (beings.length === 0) return null;

          return (
            <section key={cat} className="space-y-1">
              <h2
                className="font-mono text-[9.5px] uppercase tracking-[0.11em] font-medium"
                style={{ color: info.c }}
              >
                {info.n}
              </h2>

              <ul className="space-y-1">
                {beings.map((ser) => {
                  const val = beingLevels[ser.id] ?? DEFAULT_BEING_LEVEL;
                  const isFocused = selectedId === ser.id;
                  return (
                    <li key={ser.id} className="flex items-center gap-1.5 py-0.5">
                      {esFondoComponer(ser.id) ? (
                        <span className="shrink-0 w-2.5" aria-hidden="true" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => onDeactivateBeing(ser.id)}
                          title={`Desactivar ${ser.nombre}`}
                          aria-label={`Desactivar ${ser.nombre}`}
                          className="shrink-0 text-[#c7dcd0]/45 hover:text-white transition-colors cursor-pointer"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      )}
                      <span
                        className={`min-w-0 flex-1 truncate text-[11px] leading-tight ${
                          isFocused ? 'text-white font-medium' : 'text-[#d9eae0]/90'
                        }`}
                        title={ser.nombre}
                      >
                        {ser.nombre}
                      </span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value={val}
                        onChange={(e) => onChangeBeingLevel(ser.id, Number(e.target.value))}
                        aria-label={`Volumen de ${ser.nombre}`}
                        aria-valuetext={val <= 0 ? 'Silencio' : formatLevelLabel(val)}
                        title={`${ser.nombre}: ${val <= 0 ? '0 (silencio)' : formatLevelLabel(val)}`}
                        style={{ color: info.c }}
                        className="eye-mixer-range w-[74px] shrink-0"
                      />
                      <span className="w-8 shrink-0 text-right font-mono text-[9.5px] text-[#c7dcd0]/65 tabular-nums">
                        {formatLevelLabel(val)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </aside>
  );
}
