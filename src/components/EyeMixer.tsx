import { X } from 'lucide-react';
import {
  DEFAULT_BEING_LEVEL,
  DEFAULT_GEOPHONY_LEVEL,
  sliderToDb,
  type AmbientLayerId,
} from '../audio/soundEngine';
import { KRAUSE, SER_MAP, type CategoriaKrause, type Ser } from '../data/yarumoData';

interface EyeMixerProps {
  activeBeingIds: string[];
  selectedId: string;
  beingLevels: Record<string, number>;
  layerLevels: Record<AmbientLayerId, number>;
  onChangeBeingLevel: (serId: string, level: number) => void;
  onChangeLayerLevel: (layer: AmbientLayerId, level: number) => void;
  onDeactivateBeing: (serId: string) => void;
  onFocusPermanentGeo: (serId: 'agua' | 'viento' | 'lluvia') => void;
}

const PERMANENT_GEO_ROWS: { id: AmbientLayerId; serId: 'agua' | 'viento' | 'lluvia'; label: string }[] = [
  { id: 'water', serId: 'agua', label: 'Agua subterránea' },
  { id: 'wind', serId: 'viento', label: 'Viento' },
  { id: 'rain', serId: 'lluvia', label: 'Lluvia' },
];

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
  layerLevels,
  onChangeBeingLevel,
  onChangeLayerLevel,
  onDeactivateBeing,
  onFocusPermanentGeo,
}: EyeMixerProps) {
  const grouped: Record<CategoriaKrause, Ser[]> = {
    geofonia: [],
    biofonia: [],
    antropofonia: [],
  };

  for (let i = 0; i < activeBeingIds.length; i++) {
    const ser = SER_MAP[activeBeingIds[i]];
    if (!ser) continue;
    if (ser.id === 'agua' || ser.id === 'viento' || ser.id === 'lluvia') continue;
    grouped[ser.krause].push(ser);
  }

  return (
    <aside
      aria-label="Mezclador de sonidos"
      className="pointer-events-none fixed top-[62px] left-3 sm:left-4 bottom-4 z-20 flex flex-col justify-start"
    >
      <div className="pointer-events-auto w-[min(238px,calc(100vw-2rem))] max-h-full overflow-y-auto rounded-lg bg-[#07120d]/28 px-2.5 py-2 text-[11px] text-[#e6f2eb] backdrop-blur-[3px] space-y-2.5">
        {CATEGORY_ORDER.map((cat) => {
          const info = KRAUSE[cat];
          const beings = grouped[cat];
          const isGeo = cat === 'geofonia';
          if (!isGeo && beings.length === 0) return null;

          return (
            <section key={cat} className="space-y-1">
              <h2
                className="font-mono text-[9.5px] uppercase tracking-[0.11em] font-medium"
                style={{ color: info.c }}
              >
                {info.n}
              </h2>

              <ul className="space-y-1">
                {isGeo &&
                  PERMANENT_GEO_ROWS.map((row) => {
                    const val = layerLevels[row.id] ?? DEFAULT_GEOPHONY_LEVEL;
                    const isFocused = selectedId === row.serId;
                    return (
                      <li key={row.id} className="flex items-center gap-2 py-0.5">
                        <button
                          type="button"
                          onClick={() => onFocusPermanentGeo(row.serId)}
                          className={`min-w-0 flex-1 truncate text-left text-[11px] leading-tight transition-colors cursor-pointer ${
                            isFocused ? 'text-white font-medium' : 'text-[#d9eae0]/90 hover:text-white'
                          }`}
                          title={row.label}
                        >
                          {row.label}
                        </button>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          value={val}
                          onChange={(e) => onChangeLayerLevel(row.id, Number(e.target.value))}
                          aria-label={`Volumen de ${row.label}`}
                          aria-valuetext={val <= 0 ? 'Silencio' : formatLevelLabel(val)}
                          title={`${row.label}: ${val <= 0 ? '0 (silencio)' : formatLevelLabel(val)}`}
                          style={{ color: info.c }}
                          className="eye-mixer-range w-[74px] shrink-0"
                        />
                        <span className="w-8 shrink-0 text-right font-mono text-[9.5px] text-[#c7dcd0]/65 tabular-nums">
                          {formatLevelLabel(val)}
                        </span>
                      </li>
                    );
                  })}

                {beings.map((ser) => {
                  const val = beingLevels[ser.id] ?? DEFAULT_BEING_LEVEL;
                  const isFocused = selectedId === ser.id;
                  return (
                    <li key={ser.id} className="flex items-center gap-1.5 py-0.5">
                      <button
                        type="button"
                        onClick={() => onDeactivateBeing(ser.id)}
                        title={`Desactivar ${ser.nombre}`}
                        aria-label={`Desactivar ${ser.nombre}`}
                        className="shrink-0 text-[#c7dcd0]/45 hover:text-white transition-colors cursor-pointer"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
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
