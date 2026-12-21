import {
  SER_MAP,
  type ModoTemporal,
  type MomentoId,
  type TemporadaId,
  type VistaId,
} from '../data/yarumoData';
import { AUDIOS, FONDO_COMPONER, urlAudio, type Pista } from '../data/audios';

export interface SoundContextState {
  selectedId: string;
  modo: ModoTemporal;
  momento: MomentoId;
  temporada: TemporadaId;
  pasado: boolean;
  activeVista?: VistaId;
}

/** Seres cuyo canal de propagación es la madera del tronco (claros cerca del tronco, en «Tronco hueco» o «Dentro del tronco») */
const WOOD_CHANNEL_BEING_IDS = new Set(['yarumo', 'hormigas', 'ardilla', 'iguana', 'zarigueyas']);

/** Seres cuyo sonido viaja por el aire (apagados y filtrados por la madera al entrar en «Dentro del tronco») */
const AIR_CHANNEL_BEING_IDS = new Set([
  'viento',
  'lluvia',
  'bichofue',
  'azulejo',
  'siriri',
  'pigua',
  'murcielagos',
  'insectos',
  'golondrinas',
  'urania',
  'otras_aves',
  'aves_agua',
  'garzas',
]);

export type AmbientLayerId = 'wind' | 'rain' | 'water';

export const PERMANENT_GEOPHONY_IDS = ['agua', 'viento', 'lluvia'] as const;
export const MAX_SIMULTANEOUS_SOUNDS = 20;
/** Voces que caben a la vez en Componer. */
export const MAX_EYE_BEINGS = MAX_SIMULTANEOUS_SOUNDS;

/** Nivel inicial bajito (apenas perceptible) al activar un ser en vista del ojo (0..100) */
export const DEFAULT_BEING_LEVEL = 18;
/** Nivel inicial medio para las 3 capas permanentes de geofonía (0..100) */
export const DEFAULT_GEOPHONY_LEVEL = 58;

/**
 * Convierte el valor de barra [0..100] a ganancia lineal:
 * - 0 => silencio real (0)
 * - 1..100 => curva perceptual suave de −26 dB hasta +6 dB
 */
export function sliderToDb(value: number): number {
  const v = Math.max(0, Math.min(100, value));
  if (v <= 0) return -Infinity;
  return -26 + ((v - 1) / 99) * 32;
}

export function sliderToGain(value: number): number {
  const db = sliderToDb(value);
  if (!Number.isFinite(db)) return 0;
  return Math.pow(10, db / 20);
}

interface AmbientBed {
  gain: GainNode;
  userGain: GainNode;
  panner: PannerNode;
  filter: BiquadFilterNode;
}

interface BeingAudioChannel {
  voiceBus: GainNode;
  userGain: GainNode;
  proximityGain: GainNode;
  panner: PannerNode;
  isWoodChannel: boolean;
  /** Destino actual del canal cuando reproduce una grabación masterizada. */
  destinoDirecto?: AudioNode;
  /** Ubicación 3D de la grabación: más fuerte cerca, más suave lejos, a la izquierda o a la derecha. */
  espacio?: { panner: PannerNode; ganancia: GainNode };
}

/** Grabación cargada en memoria (o en camino). */
interface GrabacionCargada {
  buffer: AudioBuffer | null;
  promesa: Promise<AudioBuffer | null>;
}

/** Grabación que está sonando para un ser. */
interface GrabacionSonando {
  fuente: AudioBufferSourceNode | null;
  archivoId: string;
  fin: number;
  /** Ganancia propia de la voz, para entrar y salir con un fundido corto (sin chasquidos). */
  ganancia?: GainNode;
}

interface TrunkWindVibrationBed {
  gain: GainNode;
  proximityGain: GainNode;
  userGain: GainNode;
  panner: PannerNode;
}

/**
 * Sonido espacial de las grabaciones. Con la cámara en su lugar inicial (a unos 14 m)
 * cada voz suena casi a su volumen original (nunca por encima); al alejarse baja.
 */
const ESPACIO_REF = 12;
const ESPACIO_CAIDA = 0.8;
const ESPACIO_COMPENSACION = 1;

/** Pausas naturales entre cantos o eventos [mínMs, máxMs] para el bucle en vista del ojo */
const NATURAL_PAUSE_MS: Record<string, [number, number]> = {
  yarumo: [2400, 3900],
  hormigas: [1600, 2900],
  escarabajos: [2400, 3900],
  suelo: [1800, 3200],
  bichofue: [2200, 3800],
  azulejo: [1700, 3100],
  siriri: [2000, 3500],
  pigua: [3000, 4800],
  murcielagos: [1800, 3200],
  insectos: [1400, 2500],
  rana: [1500, 2800],
  ardilla: [2300, 3800],
  iguana: [2800, 4400],
  golondrinas: [1900, 3300],
  urania: [1700, 2900],
  zarigueyas: [2600, 4200],
  otras_aves: [2400, 4000],
  aves_agua: [2500, 4000],
  charca: [1700, 3000],
  garzas: [3200, 5000],
  claro: [2800, 4400],
};

/**
 * Motor sonoro espacializado en 3D (Web Audio API) para «Espécimen expandido del yarumo».
 *
 * - Dos modos de escucha:
 *   1) Vista normal: suena la voz del ser tocado; al tocar otro, el anterior se detiene.
 *   2) Vista del ojo (modo contemplación): hasta 15 sonidos simultáneos (3 capas continuas
 *      de geofonía + hasta 20 seres en bucle con pausas naturales) y mezcla de 0 a +6 dB.
 * - Reutiliza un canal persistente (voiceBus + userGain + PannerNode) por cada ser y un único
 *   buffer de ruido compartido para sostener fluidez en tabletas y celulares con 15 sonidos.
 */
export class YarumoSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private airWoodFilter: BiquadFilterNode | null = null;
  private airWoodGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserData: Uint8Array<ArrayBuffer> | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private isCompactAudio = false;

  private beds: Record<AmbientLayerId, AmbientBed> | null = null;
  private trunkWindVib: TrunkWindVibrationBed | null = null;
  private lastCameraPos = { x: 0.6, y: 4.1, z: 14.2 };
  private woodProximityGain = 0.09;
  private layerLevels: Record<AmbientLayerId, number> = {
    wind: DEFAULT_GEOPHONY_LEVEL,
    rain: DEFAULT_GEOPHONY_LEVEL,
    water: DEFAULT_GEOPHONY_LEVEL,
  };

  // Canales reutilizables por ser (se crean una sola vez y no se recrean en cada canto)
  private beingChannels = new Map<string, BeingAudioChannel>();
  private beingLevels = new Map<string, number>();

  // Modo vista del ojo (contemplación)
  private eyeMode = false;
  private eyeActiveBeings = new Set<string>();
  private eyeLoopTimers = new Map<string, number>();

  // Último ser sonando en vista normal (para detenerlo al tocar otro)
  private currentNormalBeingId = '';

  private activeRecording: {
    serId: string;
    el: HTMLAudioElement;
    source: MediaElementAudioSourceNode;
    gain: GainNode;
  } | null = null;

  private enabled = false;
  private schedulerId: number | null = null;
  private impulseEnergy = 0;
  private lastImpulseTime = 0;
  private onVoicePlayed: ((serId: string, durationMs: number) => void) | null = null;

  // Grabaciones reales (src/data/audios.ts)
  private grabaciones = new Map<string, GrabacionCargada>();
  private sonando = new Map<string, GrabacionSonando>();
  /** Bus que lleva las grabaciones masterizadas directo a la salida, sin compresor ni efectos. */
  private busDirecto: GainNode | null = null;
  /** Próxima pista de cada ser con varias grabaciones. */
  private siguientePista: Record<string, number> = {};
  private turnos: Record<string, number> = {};

  private state: SoundContextState = {
    selectedId: 'yarumo',
    modo: 'vida',
    momento: 'dia',
    temporada: 'lluvias',
    pasado: false,
    activeVista: 'completa',
  };

  constructor() {
    if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
      this.isCompactAudio =
        (navigator.maxTouchPoints > 0 && window.innerWidth < 1100) || window.innerWidth < 840;
    }
  }

  public setOnVoicePlayed(cb: ((serId: string, durationMs: number) => void) | null): void {
    this.onVoicePlayed = cb;
  }

  public isEyeMode(): boolean {
    return this.eyeMode;
  }

  /**
   * Activa o desactiva el modo de escucha de la vista del ojo (contemplación).
   * - Al entrar: enciende el audio, activa las 3 capas continuas de geofonía en nivel medio
   *   y detiene el programador automático de vista normal.
   * - Al salir: detiene todos los bucles múltiples, restaura niveles nominales de vista normal
   *   y retoma la escucha habitual.
   */
  public setEyeMode(active: boolean): void {
    if (this.eyeMode === active) return;
    this.eyeMode = active;

    if (active) {
      this.stopScheduler();
      this.stopNormalVoice(this.currentNormalBeingId);
      this.currentNormalBeingId = '';
      if (!this.enabled) {
        this.setEnabled(true);
      }
      window.setTimeout(() => {
        if (this.eyeMode) this.applyLayerUserGains();
      }, 450);
      this.updateAmbientBalance();
    } else {
      this.clearAllEyeBeings();
      // Se espera a que las voces de Componer terminen de apagarse antes de devolver los
      // volúmenes: si suben mientras se apagan, se oye un golpe al cambiar de sección.
      window.setTimeout(() => {
        if (!this.eyeMode) this.restoreNormalGains();
      }, 450);
      this.updateAmbientBalance();
      if (this.enabled) {
        this.startScheduler();
      }
    }
  }

  /**
   * Activa un ser en la vista del ojo con nivel inicial bajito y bucle respetando pausas naturales.
   * Devuelve true si se activó, false si se alcanzó el límite de 15 sonidos.
   */
  public activateEyeBeing(serId: string, initialLevel = DEFAULT_BEING_LEVEL): boolean {
    if (!AUDIOS[serId]) return false;
    if (this.eyeActiveBeings.has(serId)) {
      return true;
    }
    if (this.eyeActiveBeings.size >= MAX_EYE_BEINGS + Object.keys(FONDO_COMPONER).length) {
      return false;
    }
    if (!this.enabled) {
      this.setEnabled(true);
    }

    const level = Math.max(0, Math.min(100, Math.round(initialLevel)));
    this.beingLevels.set(serId, level);
    this.eyeActiveBeings.add(serId);

    const ctx = this.ensureContext();
    if (ctx) {
      const ch = this.getOrCreateBeingChannel(ctx, serId);
      const now = ctx.currentTime;
      ch.voiceBus.gain.cancelScheduledValues(now);
      ch.voiceBus.gain.setValueAtTime(1.0, now);
      ch.userGain.gain.cancelScheduledValues(now);
      ch.userGain.gain.setValueAtTime(sliderToGain(level), now);
    }

    this.triggerEyeBeingLoop(serId, true);

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(18);
      } catch {
        // ignore vibration unsupported errors
      }
    }
    return true;
  }

  /** Desactiva un ser en la vista del ojo, deteniendo su bucle y bajando su canal limpiamente */
  public deactivateEyeBeing(serId: string): void {
    this.detenerGrabacion(serId);
    const timer = this.eyeLoopTimers.get(serId);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      this.eyeLoopTimers.delete(serId);
    }
    this.eyeActiveBeings.delete(serId);

    if (this.activeRecording?.serId === serId) {
      this.stopActiveRecording();
    }

    const ch = this.beingChannels.get(serId);
    if (ch && this.ctx) {
      const now = this.ctx.currentTime;
      ch.voiceBus.gain.cancelScheduledValues(now);
      ch.voiceBus.gain.setTargetAtTime(0.0001, now, 0.025);
    }
  }

  private clearAllEyeBeings(): void {
    const ids = Array.from(this.eyeActiveBeings);
    for (let i = 0; i < ids.length; i++) {
      this.deactivateEyeBeing(ids[i]);
    }
    this.eyeActiveBeings.clear();
  }

  private triggerEyeBeingLoop(serId: string, isFirst = false): void {
    if (!this.eyeMode || !this.enabled || !this.eyeActiveBeings.has(serId)) return;

    const durationMs = this.playVoice(serId, isFirst, 1.0);
    const [minPause, maxPause] = NATURAL_PAUSE_MS[serId] ?? [2000, 3400];
    const pauseMs = minPause + Math.random() * (maxPause - minPause);

    const prevTimer = this.eyeLoopTimers.get(serId);
    if (prevTimer !== undefined) {
      window.clearTimeout(prevTimer);
    }

    const nextTimer = window.setTimeout(
      () => {
        this.eyeLoopTimers.delete(serId);
        this.triggerEyeBeingLoop(serId, false);
      },
      Math.max(450, durationMs) + pauseMs,
    );
    this.eyeLoopTimers.set(serId, nextTimer);
  }

  public setBeingLevel(serId: string, level: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(level)));
    this.beingLevels.set(serId, clamped);
    const ch = this.beingChannels.get(serId);
    if (ch && this.ctx && this.eyeMode) {
      const now = this.ctx.currentTime;
      const target = sliderToGain(clamped);
      ch.userGain.gain.cancelScheduledValues(now);
      ch.userGain.gain.setTargetAtTime(target, now, 0.03);
    }
  }

  public setLayerLevel(layer: AmbientLayerId, level: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(level)));
    this.layerLevels[layer] = clamped;
    const bed = this.beds?.[layer];
    if (bed && this.ctx && this.eyeMode) {
      const now = this.ctx.currentTime;
      const g = sliderToGain(clamped);
      bed.userGain.gain.cancelScheduledValues(now);
      bed.userGain.gain.setTargetAtTime(g, now, 0.035);
      if (layer === 'wind' && this.trunkWindVib) {
        this.trunkWindVib.userGain.gain.cancelScheduledValues(now);
        this.trunkWindVib.userGain.gain.setTargetAtTime(g, now, 0.035);
      }
    }
  }

  private applyLayerUserGains(): void {
    if (!this.beds || !this.ctx) return;
    const now = this.ctx.currentTime;
    const layers: AmbientLayerId[] = ['wind', 'rain', 'water'];
    for (let i = 0; i < layers.length; i++) {
      const id = layers[i];
      const bed = this.beds[id];
      const g = sliderToGain(this.layerLevels[id]);
      bed.userGain.gain.cancelScheduledValues(now);
      bed.userGain.gain.setTargetAtTime(g, now, 0.05);
      if (id === 'wind' && this.trunkWindVib) {
        this.trunkWindVib.userGain.gain.cancelScheduledValues(now);
        this.trunkWindVib.userGain.gain.setTargetAtTime(g, now, 0.05);
      }
    }
  }

  private restoreNormalGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.beds) {
      const layers: AmbientLayerId[] = ['wind', 'rain', 'water'];
      for (let i = 0; i < layers.length; i++) {
        const bed = this.beds[layers[i]];
        bed.userGain.gain.cancelScheduledValues(now);
        bed.userGain.gain.setTargetAtTime(1.0, now, 0.06);
      }
    }
    if (this.trunkWindVib) {
      this.trunkWindVib.userGain.gain.cancelScheduledValues(now);
      this.trunkWindVib.userGain.gain.setTargetAtTime(1.0, now, 0.06);
    }
    this.beingChannels.forEach((ch) => {
      ch.userGain.gain.cancelScheduledValues(now);
      ch.userGain.gain.setTargetAtTime(1.0, now, 0.05);
      ch.voiceBus.gain.cancelScheduledValues(now);
      ch.voiceBus.gain.setTargetAtTime(1.0, now, 0.05);
    });
  }

  /** Calcula la claridad de los sonidos del canal madera según cercanía al tronco o vista «Tronco hueco» / «Dentro del tronco» */
  private computeWoodProximityGain(): number {
    if (this.state.activeVista === 'interior') {
      return 1.0;
    }
    const clampedY = Math.max(0.2, Math.min(5.6, this.lastCameraPos.y));
    const dist = Math.hypot(
      this.lastCameraPos.x,
      this.lastCameraPos.y - clampedY,
      this.lastCameraPos.z,
    );
    if (this.state.activeVista === 'tronco' && dist <= 7.4) {
      return 1.0;
    }
    const nearDist = 6.0;
    const farDist = 8.4;
    if (dist <= nearDist) return 1.0;
    if (dist >= farDist) return 0.09;
    const t = (dist - nearDist) / (farDist - nearDist);
    const smooth = t * t * (3 - 2 * t);
    return 1.0 - smooth * (1.0 - 0.09);
  }

  /** Aplica el filtrado acústico de la madera a los sonidos del aire cuando la cámara está dentro del tronco */
  private applyInteriorAirFilter(): void {
    if (!this.ctx || !this.airWoodFilter || !this.airWoodGain) return;
    const now = this.ctx.currentTime;
    const inside = this.state.activeVista === 'interior';
    this.airWoodFilter.frequency.setTargetAtTime(inside ? 460 : 18000, now, 0.14);
    this.airWoodFilter.Q.setTargetAtTime(inside ? 1.15 : 0.7, now, 0.14);
    this.airWoodGain.gain.setTargetAtTime(inside ? 0.36 : 1.0, now, 0.14);
  }

  private applyWoodProximityGains(): void {
    this.woodProximityGain = this.computeWoodProximityGain();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.beingChannels.forEach((ch) => {
      if (!ch.isWoodChannel) return;
      ch.proximityGain.gain.setTargetAtTime(this.woodProximityGain, now, 0.08);
    });
    if (this.trunkWindVib) {
      this.trunkWindVib.proximityGain.gain.setTargetAtTime(this.woodProximityGain, now, 0.08);
    }
    this.applyInteriorAirFilter();
  }

  private getOrCreateBeingChannel(ctx: AudioContext, serId: string): BeingAudioChannel {
    let ch = this.beingChannels.get(serId);
    if (!ch && this.masterGain) {
      const ser = SER_MAP[serId];
      const pos: [number, number, number] = ser?.pos3d ?? [0, 1.2, 0];
      const isWoodChannel = WOOD_CHANNEL_BEING_IDS.has(serId);
      const isAirChannel = AIR_CHANNEL_BEING_IDS.has(serId);

      const voiceBus = ctx.createGain();
      voiceBus.gain.value = 1.0;

      const userGain = ctx.createGain();
      const initialGain = this.eyeMode
        ? sliderToGain(this.beingLevels.get(serId) ?? DEFAULT_BEING_LEVEL)
        : 1.0;
      userGain.gain.value = initialGain;

      const proximityGain = ctx.createGain();
      proximityGain.gain.value = isWoodChannel ? this.computeWoodProximityGain() : 1.0;

      const panner = this.createPanner(ctx, pos, isWoodChannel ? 0.35 : 0.85);

      voiceBus.connect(userGain);
      userGain.connect(proximityGain);
      proximityGain.connect(panner);
      panner.connect(isAirChannel && this.airWoodFilter ? this.airWoodFilter : this.masterGain);

      ch = { voiceBus, userGain, proximityGain, panner, isWoodChannel };
      this.beingChannels.set(serId, ch);
    }
    return ch!;
  }

  private stopNormalVoice(serId: string): void {
    if (!serId) return;
    this.detenerGrabacion(serId);
    if (this.activeRecording?.serId === serId) {
      this.stopActiveRecording();
    }
    const ch = this.beingChannels.get(serId);
    if (ch && this.ctx) {
      const now = this.ctx.currentTime;
      ch.voiceBus.gain.cancelScheduledValues(now);
      ch.voiceBus.gain.setTargetAtTime(0.0001, now, 0.02);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;

    // Soft compressor to keep up to 15 overlapping voices warm and clean without clipping
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.015;
    compressor.release.value = 0.22;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.78;
    this.analyser = analyser;
    this.analyserData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

    master.connect(compressor);
    compressor.connect(analyser);
    analyser.connect(ctx.destination);
    this.masterGain = master;

    // Bus compartido que filtra y apaga los sonidos del aire cuando se entra al tronco hueco
    const airWoodFilter = ctx.createBiquadFilter();
    airWoodFilter.type = 'lowpass';
    airWoodFilter.frequency.value = this.state.activeVista === 'interior' ? 460 : 18000;
    airWoodFilter.Q.value = this.state.activeVista === 'interior' ? 1.15 : 0.7;
    const airWoodGain = ctx.createGain();
    airWoodGain.gain.value = this.state.activeVista === 'interior' ? 0.36 : 1.0;
    airWoodFilter.connect(airWoodGain);
    airWoodGain.connect(master);
    this.airWoodFilter = airWoodFilter;
    this.airWoodGain = airWoodGain;

    this.noiseBuffer = this.createNoiseBuffer(ctx, 4.0);
    // Sin capas sintetizadas: la obra solo suena con sus grabaciones.
    void this.setupAmbientBeds;

    return ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 0.75));
      }
    }
    return buffer;
  }

  private createPanner(
    ctx: AudioContext,
    pos: [number, number, number],
    rolloffFactor = 0.85,
  ): PannerNode {
    const panner = ctx.createPanner();
    // equalpower en móviles/tabletas evita sobrecalentar la CPU con 15 fuentes activas manteniendo espacialización 3D
    // «equalpower» reparte la voz entre izquierda y derecha sin filtrarla, y conserva su timbre.
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = 3.2;
    panner.maxDistance = 36;
    panner.rolloffFactor = rolloffFactor;
    panner.coneInnerAngle = 360;
    panner.coneOuterAngle = 360;
    this.setPannerPosition(panner, pos, ctx.currentTime);
    return panner;
  }

  private setPannerPosition(panner: PannerNode, pos: [number, number, number], now: number): void {
    if (panner.positionX) {
      panner.positionX.setValueAtTime(pos[0], now);
      panner.positionY.setValueAtTime(pos[1], now);
      panner.positionZ.setValueAtTime(pos[2], now);
    } else {
      panner.setPosition(pos[0], pos[1], pos[2]);
    }
  }

  private setupAmbientBeds(ctx: AudioContext, dest: AudioNode): void {
    if (!this.noiseBuffer) return;

    const makeBed = (
      layerId: AmbientLayerId,
      filterType: BiquadFilterType,
      freq: number,
      q: number,
      pos: [number, number, number],
      lfoRate: number,
      lfoDepth: number,
    ): AmbientBed => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer!;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      filter.Q.value = q;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;

      const userGain = ctx.createGain();
      userGain.gain.value = this.eyeMode ? sliderToGain(this.layerLevels[layerId]) : 1.0;

      const panner = this.createPanner(ctx, pos);

      // Gentle slow modulation for living atmosphere
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = lfoRate;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = lfoDepth;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      src.connect(filter);
      filter.connect(gain);
      gain.connect(userGain);
      userGain.connect(panner);
      const bedDest =
        (layerId === 'wind' || layerId === 'rain') && this.airWoodFilter
          ? this.airWoodFilter
          : dest;
      panner.connect(bedDest);
      src.start();

      return { gain, userGain, panner, filter };
    };

    this.beds = {
      wind: makeBed('wind', 'bandpass', 420, 1.4, [-3.6, 7.15, -2.55], 0.14, 140),
      rain: makeBed('rain', 'highpass', 1800, 0.7, [-1.8, 8.2, -0.6], 0.22, 320),
      water: makeBed('water', 'lowpass', 240, 2.2, [0.0, -3.45, 0.85], 0.19, 65),
    };

    // Vibración del viento resonando dentro del tronco hueco (canal madera: clara cerca del tronco / vista «Tronco hueco», tenue lejos)
    const trunkSrc = ctx.createBufferSource();
    trunkSrc.buffer = this.noiseBuffer;
    trunkSrc.loop = true;
    const trunkFilter = ctx.createBiquadFilter();
    trunkFilter.type = 'bandpass';
    trunkFilter.frequency.value = 148;
    trunkFilter.Q.value = 5.4;
    const trunkLfo = ctx.createOscillator();
    trunkLfo.type = 'sine';
    trunkLfo.frequency.value = 0.17;
    const trunkLfoG = ctx.createGain();
    trunkLfoG.gain.value = 26;
    trunkLfo.connect(trunkLfoG);
    trunkLfoG.connect(trunkFilter.frequency);
    trunkLfo.start();

    const trunkGain = ctx.createGain();
    trunkGain.gain.value = 0.0001;
    const trunkProx = ctx.createGain();
    trunkProx.gain.value = this.computeWoodProximityGain();
    const trunkUser = ctx.createGain();
    trunkUser.gain.value = this.eyeMode ? sliderToGain(this.layerLevels.wind) : 1.0;
    const trunkPanner = this.createPanner(ctx, [0, 1.4, 0], 0.35);

    trunkSrc.connect(trunkFilter);
    trunkFilter.connect(trunkGain);
    trunkGain.connect(trunkProx);
    trunkProx.connect(trunkUser);
    trunkUser.connect(trunkPanner);
    trunkPanner.connect(dest);
    trunkSrc.start();

    this.trunkWindVib = {
      gain: trunkGain,
      proximityGain: trunkProx,
      userGain: trunkUser,
      panner: trunkPanner,
    };
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (this.busDirecto && this.ctx) {
      this.busDirecto.gain.setTargetAtTime(next ? 1 : 0, this.ctx.currentTime, 0.08);
    }
    if (next) {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.exponentialRampToValueAtTime(0.72, now + 0.45);
      if (this.eyeMode) {
        this.applyLayerUserGains();
        this.updateAmbientBalance();
        // Reanudar bucles de seres activos en vista del ojo
        this.eyeActiveBeings.forEach((id) => {
          if (!this.eyeLoopTimers.has(id)) {
            this.triggerEyeBeingLoop(id, false);
          }
        });
      } else {
        this.restoreNormalGains();
        this.updateAmbientBalance();
        this.startScheduler();
      }
    } else {
      this.stopScheduler();
      this.stopActiveRecording();
      this.eyeLoopTimers.forEach((t) => window.clearTimeout(t));
      this.eyeLoopTimers.clear();
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      }
      this.impulseEnergy = 0;
    }
  }

  public updateContext(next: SoundContextState): void {
    this.state = { ...next };
    this.applyWoodProximityGains();
    if (this.enabled) {
      this.updateAmbientBalance();
    }
  }

  /** Sincroniza el oyente 3D (AudioListener) y la cercanía al tronco con la cámara Three.js */
  public updateListener(
    pos: { x: number; y: number; z: number },
    forward: { x: number; y: number; z: number },
    up: { x: number; y: number; z: number },
  ): void {
    this.lastCameraPos.x = pos.x;
    this.lastCameraPos.y = pos.y;
    this.lastCameraPos.z = pos.z;
    this.applyWoodProximityGains();

    if (!this.ctx || !this.enabled) return;
    const listener = this.ctx.listener;
    const now = this.ctx.currentTime;

    if (listener.positionX) {
      listener.positionX.setTargetAtTime(pos.x, now, 0.04);
      listener.positionY.setTargetAtTime(pos.y, now, 0.04);
      listener.positionZ.setTargetAtTime(pos.z, now, 0.04);
      listener.forwardX.setTargetAtTime(forward.x, now, 0.04);
      listener.forwardY.setTargetAtTime(forward.y, now, 0.04);
      listener.forwardZ.setTargetAtTime(forward.z, now, 0.04);
      listener.upX.setTargetAtTime(up.x, now, 0.04);
      listener.upY.setTargetAtTime(up.y, now, 0.04);
      listener.upZ.setTargetAtTime(up.z, now, 0.04);
    } else {
      listener.setPosition(pos.x, pos.y, pos.z);
      listener.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  private updateAmbientBalance(): void {
    if (!this.ctx || !this.beds) return;
    const now = this.ctx.currentTime;

    const ramp = (g: GainNode, val: number) => {
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(Math.max(0.0001, val), now, 0.22);
    };

    // En vista del ojo, las 3 capas de geofonía suenan de forma continua y estable;
    // el volumen de cada una se controla íntegramente desde su barra (0 a +6 dB).
    if (this.eyeMode) {
      // Solo suenan las grabaciones de la obra: las capas sintetizadas quedan en silencio.
      ramp(this.beds.wind.gain, 0.0001);
      ramp(this.beds.rain.gain, 0.0001);
      ramp(this.beds.water.gain, 0.0001);
      // El tronco no tiene sonido propio (decisión del equipo artístico).
      if (this.trunkWindVib) {
        ramp(this.trunkWindVib.gain, 0.0001);
      }
      return;
    }

    const { selectedId, modo, temporada, pasado } = this.state;
    const isRainy = (modo === 'anio' && temporada === 'lluvias') || selectedId === 'lluvia';

    let windTarget = 0.075;
    let rainTarget = isRainy ? 0.095 : 0.008;
    let waterTarget = pasado ? 0.145 : 0.055;

    if (selectedId === 'viento') windTarget = 0.19;
    if (selectedId === 'lluvia') {
      rainTarget = 0.19;
      windTarget = 0.11;
    }
    if (selectedId === 'agua') waterTarget = 0.22;
    if (selectedId === 'yarumo') waterTarget = Math.max(waterTarget, 0.095);
    if (selectedId === 'aves_agua' || selectedId === 'charca') {
      waterTarget = Math.max(waterTarget, 0.14);
    }
    // Solo suenan las grabaciones de la obra: las capas sintetizadas quedan en silencio.
    windTarget = rainTarget = waterTarget = 0.0001;

    ramp(this.beds.wind.gain, windTarget);
    ramp(this.beds.rain.gain, rainTarget);
    ramp(this.beds.water.gain, waterTarget);
    if (this.trunkWindVib) {
      ramp(this.trunkWindVib.gain, 0.0001);
    }
  }

  private startScheduler(): void {
    this.stopScheduler();
    if (this.eyeMode) return;
    this.schedulerId = window.setInterval(() => {
      if (!this.enabled || this.eyeMode) return;
      const { selectedId } = this.state;
      // En vista normal solo repite con pausa natural el ser seleccionado (sin superponer otros seres)
      if (selectedId) {
        this.playVoice(selectedId, false, 0.78);
      }
    }, 2400);
  }

  private stopScheduler(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private stopActiveRecording(): void {
    if (!this.activeRecording) return;
    try {
      this.activeRecording.el.pause();
      this.activeRecording.el.currentTime = 0;
      this.activeRecording.source.disconnect();
      this.activeRecording.gain.disconnect();
    } catch {
      // ignore audio teardown errors
    }
    this.activeRecording = null;
  }

  /**
   * Vista normal: dispara la voz de un ser y detiene de inmediato el ser anterior.
   */
  public activateBeing(serId: string, fromUserTouch = true): void {
    if (fromUserTouch && !this.enabled) {
      this.setEnabled(true);
    }

    const prevId = this.currentNormalBeingId;
    if (prevId && prevId !== serId) {
      this.stopNormalVoice(prevId);
    }
    this.currentNormalBeingId = serId;
    this.state.selectedId = serId;
    if (!this.enabled) return;

    this.updateAmbientBalance();
    this.playVoice(serId, fromUserTouch, 1.0);

    if (
      fromUserTouch &&
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      try {
        navigator.vibrate(24);
      } catch {
        // ignore vibration unsupported errors
      }
    }
  }

  /** Detiene el ser actualmente activo en vista normal (p. ej. al deseleccionar en el lienzo) */
  public stopCurrentNormalBeing(): void {
    if (this.eyeMode) return;
    if (this.currentNormalBeingId) {
      this.stopNormalVoice(this.currentNormalBeingId);
      this.currentNormalBeingId = '';
    }
    this.state.selectedId = '';
    if (this.enabled) {
      this.updateAmbientBalance();
    }
  }

  public getAudioEnergy(): number {
    const now = performance.now();
    const decay = Math.exp(-Math.max(0, now - this.lastImpulseTime) / 680);
    const impulse = this.impulseEnergy * decay;

    if (!this.enabled || !this.analyser || !this.analyserData) {
      return Math.min(1, impulse);
    }

    this.analyser.getByteTimeDomainData(this.analyserData);
    let sumSq = 0;
    for (let i = 0; i < this.analyserData.length; i++) {
      const v = (this.analyserData[i] - 128) / 128;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.analyserData.length);
    const scaled = Math.min(1, rms * 4.2);
    return Math.min(1, Math.max(scaled, impulse * 0.82));
  }

  private boostEnergy(amount: number): void {
    this.impulseEnergy = Math.min(1, Math.max(this.impulseEnergy * 0.5, amount));
    this.lastImpulseTime = performance.now();
  }

  private playVoice(serId: string, isDirect: boolean, level = 1.0): number {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return 900;

    const ser = SER_MAP[serId];
    const channel = this.getOrCreateBeingChannel(ctx, serId);
    const now = ctx.currentTime + 0.01;

    channel.voiceBus.gain.cancelScheduledValues(now);
    channel.voiceBus.gain.setValueAtTime(AUDIOS[serId] ? 1 : level, now);

    // Grabación real del ser (src/data/audios.ts)
    if (AUDIOS[serId]) {
      const ms = this.reproducirGrabacion(ctx, channel.voiceBus, serId, isDirect);
      this.boostEnergy(isDirect ? 0.92 : 0.6);
      this.onVoicePlayed?.(serId, ms);
      return ms;
    }

    // Sin grabación no hay sonido: la obra solo usa las grabaciones de audios.ts.
    void ser;
    return 900;
  }

  // ─── Grabaciones reales ────────────────────────────────────────────────

  private cargarBytes(archivo: string): Promise<ArrayBuffer> {
    return fetch(urlAudio(archivo)).then((r) => {
      if (!r.ok) throw new Error(`No se encontró ${archivo}`);
      return r.arrayBuffer();
    });
  }

  /** Carga y decodifica una pista. Libera de memoria las que ya no suenan (guarda unas cinco). */
  private cargarGrabacion(ctx: AudioContext, archivo: string): GrabacionCargada {
    const hecha = this.grabaciones.get(archivo);
    if (hecha) {
      this.grabaciones.delete(archivo);
      this.grabaciones.set(archivo, hecha);
      return hecha;
    }
    const nueva: GrabacionCargada = {
      buffer: null,
      promesa: Promise.resolve(null),
    };
    nueva.promesa = this.cargarBytes(archivo)
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((b) => (nueva.buffer = b))
      .catch(() => {
        this.grabaciones.delete(archivo);
        return null;
      });
    this.grabaciones.set(archivo, nueva);
    const guardadas = [...this.grabaciones.keys()].filter((k) => k !== archivo);
    for (const k of [...guardadas]) {
      if (guardadas.length < 5) break;
      const enUso = [...this.sonando.values()].some(
        (v) => v.archivoId === k && v.fin > ctx.currentTime,
      );
      if (!enUso) {
        this.grabaciones.delete(k);
        guardadas.splice(guardadas.indexOf(k), 1);
      }
    }
    return nueva;
  }

  /**
   * Lleva el canal del ser a la salida sin efectos (Escuchar) o al bus general (Componer),
   * pasando por un panoramizador 3D. Al mover la cámara, cada voz suena más fuerte cerca,
   * más suave lejos y del lado donde está el ser.
   */
  private enrutarDirecto(ctx: AudioContext, id: string): void {
    const ch = this.beingChannels.get(id);
    if (!ch || !this.analyser || !this.masterGain) return;
    if (!this.busDirecto) {
      this.busDirecto = ctx.createGain();
      this.busDirecto.gain.value = this.enabled ? 1 : 0;
      // Limitador de picos: solo actúa cuando la suma de voces se acerca a 0 dB, para que
      // no haya saturación; por debajo deja pasar las grabaciones tal como son.
      const limitador = ctx.createDynamicsCompressor();
      limitador.threshold.value = -3;
      limitador.knee.value = 2;
      limitador.ratio.value = 20;
      limitador.attack.value = 0.003;
      limitador.release.value = 0.25;
      this.busDirecto.connect(limitador);
      limitador.connect(this.analyser);
    }
    if (!ch.espacio) {
      const pos: [number, number, number] = SER_MAP[id]?.pos3d ?? [0, 1.2, 0];
      const panner = ctx.createPanner();
      // «equalpower» reparte la voz entre izquierda y derecha sin filtrarla, y conserva su timbre.
      panner.panningModel = 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = ESPACIO_REF;
      panner.maxDistance = 60;
      panner.rolloffFactor = ESPACIO_CAIDA;
      panner.coneInnerAngle = 360;
      panner.coneOuterAngle = 360;
      this.setPannerPosition(panner, pos, ctx.currentTime);
      const ganancia = ctx.createGain();
      ganancia.gain.value = ESPACIO_COMPENSACION;
      panner.connect(ganancia);
      ch.userGain.disconnect();
      ch.userGain.connect(panner);
      ch.espacio = { panner, ganancia };
    }
    // Escuchar y Componer usan la misma salida: así, al cambiar de sección, no hay cortes.
    const destino = this.busDirecto;
    if (ch.destinoDirecto !== destino) {
      ch.espacio.ganancia.disconnect();
      ch.espacio.ganancia.connect(destino);
      ch.destinoDirecto = destino;
    }
  }

  private detenerGrabacion(id: string): void {
    const v = this.sonando.get(id);
    if (v && AUDIOS[id]) {
      this.sonando.delete(id);
      this.apagarSuave(v);
    }
  }

  /** Baja la voz en unos 150 ms y luego la detiene: cortarla en seco produce un chasquido. */
  private apagarSuave(v: GrabacionSonando): void {
    const ctx = this.ctx;
    if (!ctx || !v.fuente) return;
    const ahora = ctx.currentTime;
    if (v.ganancia) {
      v.ganancia.gain.cancelScheduledValues(ahora);
      v.ganancia.gain.setValueAtTime(v.ganancia.gain.value, ahora);
      v.ganancia.gain.setTargetAtTime(0, ahora, 0.05);
    }
    try {
      v.fuente.stop(ahora + 0.4);
    } catch {
      // ya detenida
    }
  }

  /** Archivo que está sonando (o sonó por última vez) para un ser. */
  pistaSonando(id: string): string | null {
    return this.sonando.get(id)?.archivoId ?? null;
  }

  /** Pista que toca ahora a un ser (si tiene varias, se turnan en orden). */
  private elegirPista(id: string): Pista {
    const pistas = AUDIOS[id].pistas;
    // En Componer el agua del fondo es siempre «Agua borboteo».
    if (this.eyeMode && id === 'agua') return pistas[0];
    const n = this.siguientePista[id] ?? 0;
    this.siguientePista[id] = (n + 1) % pistas.length;
    return pistas[n % pistas.length];
  }

  /** Reproduce la grabación de un ser y devuelve en cuántos ms conviene repetirla. */
  private reproducirGrabacion(
    ctx: AudioContext,
    bus: AudioNode,
    id: string,
    forzar: boolean,
  ): number {
    const actual = this.sonando.get(id);
    const resta = actual ? actual.fin - ctx.currentTime : 0;
    this.enrutarDirecto(ctx, id);
    if (actual && resta > 0 && !forzar) {
      return Math.max(450, resta * 1000);
    }
    if (actual && forzar) {
      this.apagarSuave(actual);
    }
    const pista = this.elegirPista(id);
    const turno = (this.turnos[id] = (this.turnos[id] ?? 0) + 1);
    const sonar = (b: AudioBuffer) => {
      const fuente = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.03);
      fuente.buffer = b;
      fuente.connect(g);
      const realce = AUDIOS[id]?.realceDb;
      if (realce) {
        // Realce suave para grabaciones muy bajas: un limitador evita que los picos saturen.
        const limitador = ctx.createDynamicsCompressor();
        limitador.threshold.value = -26;
        limitador.knee.value = 6;
        limitador.ratio.value = 12;
        limitador.attack.value = 0.002;
        limitador.release.value = 0.2;
        const subida = ctx.createGain();
        subida.gain.value = Math.pow(10, realce / 20);
        g.connect(limitador);
        limitador.connect(subida);
        subida.connect(bus);
      } else {
        g.connect(bus);
      }
      fuente.start();
      this.sonando.set(id, {
        fuente,
        ganancia: g,
        archivoId: pista.archivo,
        fin: ctx.currentTime + b.duration,
      });
    };
    const g = this.cargarGrabacion(ctx, pista.archivo);
    if (g.buffer) {
      sonar(g.buffer);
    } else {
      this.sonando.set(id, {
        fuente: null,
        archivoId: pista.archivo,
        fin: ctx.currentTime + pista.duracionMs / 1000,
      });
      void g.promesa.then((b) => {
        const vigente = this.eyeMode
          ? this.eyeActiveBeings.has(id)
          : this.currentNormalBeingId === id;
        if (b && this.turnos[id] === turno && vigente) sonar(b);
      });
    }
    return pista.duracionMs;
  }

  /**
   * 24 sintetizadores individuales, todos distintos entre sí.
   * Devuelve duración aproximada en ms para limpieza de nodos.
   */
  private synthesizeVoice(
    ctx: AudioContext,
    dest: AudioNode,
    voiceId: string,
    now: number,
  ): number {
    const makeNoiseBurst = (
      start: number,
      dur: number,
      filterType: BiquadFilterType,
      fStart: number,
      fEnd: number,
      q: number,
      peak: number,
    ) => {
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = ctx.createBiquadFilter();
      filt.type = filterType;
      filt.Q.value = q;
      filt.frequency.setValueAtTime(fStart, start);
      filt.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), start + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peak, start + Math.min(0.04, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      src.connect(filt);
      filt.connect(g);
      g.connect(dest);
      src.start(start, Math.random() * 1.5, dur + 0.03);
      src.stop(start + dur + 0.04);
    };

    const makeTone = (
      type: OscillatorType,
      start: number,
      dur: number,
      fStart: number,
      fEnd: number,
      peak: number,
      attack = 0.02,
    ) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(fStart, start);
      if (fEnd !== fStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, fEnd), start + dur);
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peak, start + Math.min(attack, dur * 0.4));
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(g);
      g.connect(dest);
      osc.start(start);
      osc.stop(start + dur + 0.03);
    };

    switch (voiceId) {
      case 'yarumo':
        // El tronco no tiene sonido propio.
        return 0;

      case 'hormigas': {
        // 2. Ráfaga rápida de 9 golpecitos secos, agudos e irregulares en madera hueca
        let t = now;
        for (let i = 0; i < 9; i++) {
          const f = 980 + ((i * 211) % 1050);
          makeNoiseBurst(t, 0.032, 'bandpass', f, f * 0.75, 7.5, 0.24);
          makeTone('triangle', t, 0.024, f * 0.7, f * 0.42, 0.11, 0.004);
          t += 0.048 + ((i * 19) % 5) * 0.015;
        }
        return 750;
      }

      case 'escarabajos':
        // Pendiente: grabación de escarabajos.
        return 920;

      case 'suelo': {
        // 4. [VOZ PROPIA] Hojarasca seca y micro-movimientos de colémbolos, lombrices y larvas
        let t = now;
        for (let i = 0; i < 12; i++) {
          const f = 420 + ((i * 173) % 1100);
          const dur = 0.038 + (i % 3) * 0.022;
          makeNoiseBurst(t, dur, 'bandpass', f, f * 0.65, 3.8, 0.16);
          t += 0.055 + ((i * 23) % 4) * 0.024;
        }
        makeNoiseBurst(now + 0.08, 0.72, 'lowpass', 290, 150, 1.6, 0.12);
        return 1100;
      }

      case 'agua': {
        // 5. [VOZ PROPIA] Ondulación acuática profunda + burbujas ascendentes del humedal subterráneo
        makeNoiseBurst(now, 1.45, 'bandpass', 190, 310, 4.2, 0.19);
        const bubbleStarts = [0.12, 0.44, 0.78];
        bubbleStarts.forEach((off, idx) => {
          const f0 = 260 + idx * 55;
          makeTone('sine', now + off, 0.19, f0, f0 * 1.95, 0.16, 0.015);
        });
        makeTone('sine', now, 1.4, 78, 92, 0.18, 0.25);
        return 1550;
      }

      case 'lluvia': {
        // 6. 8 gotitas agudas, breves y salpicadas que suben de tono al caer sobre hojas grandes
        for (let i = 0; i < 8; i++) {
          const t = now + i * 0.095 + ((i * 13) % 4) * 0.018;
          const f0 = 1150 + ((i * 277) % 1200);
          makeTone('sine', t, 0.068, f0, f0 * 1.48, 0.15, 0.006);
          makeNoiseBurst(t, 0.03, 'highpass', 2800, 3800, 1.2, 0.07);
        }
        return 1100;
      }

      case 'viento': {
        // 7. Ráfaga de aire filtrado que crece, se vuelve más brillante y se apaga (~1,85 s)
        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const filt = ctx.createBiquadFilter();
          filt.type = 'bandpass';
          filt.Q.value = 2.6;
          filt.frequency.setValueAtTime(240, now);
          filt.frequency.exponentialRampToValueAtTime(980, now + 0.75);
          filt.frequency.exponentialRampToValueAtTime(260, now + 1.85);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.28, now + 0.62);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
          src.connect(filt);
          filt.connect(g);
          g.connect(dest);
          src.start(now, 0.3, 1.9);
          src.stop(now + 1.92);
        }
        return 1950;
      }

      case 'bichofue': {
        // 8. Frase de 3 silbidos claros del bichofué (sube, baja, sube más largo)
        makeTone('sine', now, 0.16, 1720, 2240, 0.22, 0.018);
        makeTone('sine', now + 0.19, 0.16, 1980, 1520, 0.2, 0.018);
        makeTone('sine', now + 0.38, 0.34, 1680, 2560, 0.24, 0.022);
        return 820;
      }

      case 'azulejo': {
        // 9. Seguidilla ligera y rápida de 5 trinos cortos, finos y muy agudos
        const notes: [number, number][] = [
          [3100, 3650],
          [3580, 3020],
          [3250, 3920],
          [3840, 3260],
          [3420, 4120],
        ];
        notes.forEach(([f0, f1], idx) => {
          makeTone('sine', now + idx * 0.095, 0.08, f0, f1, 0.16, 0.01);
        });
        return 620;
      }

      case 'siriri': {
        // 10. Silbido agudo y vibrante con temblor muy rápido ascendente (< 0,48 s)
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2550, now);
        osc.frequency.exponentialRampToValueAtTime(3880, now + 0.44);
        const vib = ctx.createOscillator();
        vib.frequency.value = 34;
        const vibGain = ctx.createGain();
        vibGain.gain.value = 185;
        vib.connect(vibGain);
        vibGain.connect(osc.frequency);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.2, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        osc.connect(g);
        g.connect(dest);
        osc.start(now);
        vib.start(now);
        osc.stop(now + 0.48);
        vib.stop(now + 0.48);
        return 540;
      }

      case 'pigua': {
        // 11. [VOZ PROPIA] Grito rasposo y descendente de ave rapaz (Daptrius chimachima)
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1620, now);
        osc.frequency.exponentialRampToValueAtTime(860, now + 0.74);

        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(1750, now);
        filt.frequency.exponentialRampToValueAtTime(980, now + 0.74);
        filt.Q.value = 3.2;

        const am = ctx.createOscillator();
        am.frequency.value = 46;
        const amDepth = ctx.createGain();
        amDepth.gain.value = 0.09;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.21, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.76);
        am.connect(amDepth);
        amDepth.connect(g.gain);

        osc.connect(filt);
        filt.connect(g);
        g.connect(dest);
        osc.start(now);
        am.start(now);
        osc.stop(now + 0.78);
        am.stop(now + 0.78);
        return 850;
      }

      case 'murcielagos': {
        // 12. 6 destellos muy agudos y brevísimos que caen rápido (ecolocalización audible)
        for (let i = 0; i < 6; i++) {
          const t = now + i * 0.072;
          makeTone('sine', t, 0.032, 5400 - i * 160, 2150, 0.16, 0.004);
        }
        return 560;
      }

      case 'insectos': {
        // 13. Zumbido medio-grave con vibrato rápido (~0,95 s) de abejas angelita
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(215, now);
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = 460;
        filt.Q.value = 3.8;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 24;
        const lfoG = ctx.createGain();
        lfoG.gain.value = 14;
        lfo.connect(lfoG);
        lfoG.connect(osc.frequency);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.18, now + 0.18);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
        osc.connect(filt);
        filt.connect(g);
        g.connect(dest);
        osc.start(now);
        lfo.start(now);
        osc.stop(now + 0.98);
        lfo.stop(now + 0.98);
        return 1040;
      }

      case 'rana': {
        // 14. Croar nasal y vibrante ascendente de Pristimantis achatinus
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(430, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.24);
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = 980;
        filt.Q.value = 4.6;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.24, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        osc.connect(filt);
        filt.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + 0.3);
        return 380;
      }

      case 'ardilla': {
        // 15. 4 golpecitos rítmicos de madera en descenso, pasos ágiles sobre rama
        const freqs = [430, 385, 342, 298];
        freqs.forEach((f, idx) => {
          const t = now + idx * 0.092;
          makeTone('triangle', t, 0.065, f, f * 0.65, 0.22, 0.005);
          makeNoiseBurst(t, 0.028, 'bandpass', f * 2.2, f * 1.4, 5.5, 0.14);
        });
        return 520;
      }

      case 'iguana': {
        // 16. [VOZ PROPIA] Peso lento sobre rama + raspado de garras y hojas en corteza
        makeNoiseBurst(now, 0.38, 'bandpass', 620, 340, 2.2, 0.16);
        makeTone('sine', now + 0.04, 0.19, 152, 84, 0.26, 0.015);
        makeNoiseBurst(now + 0.34, 0.34, 'bandpass', 520, 280, 2.4, 0.15);
        makeTone('sine', now + 0.38, 0.21, 134, 72, 0.24, 0.018);
        return 820;
      }

      case 'golondrinas': {
        // 17. [VOZ PROPIA] Parloteo aéreo líquido de golondrinas migratorias cruzando el valle
        const chirps = [2650, 3380, 2920, 3850, 3410, 4180, 3120, 2740];
        chirps.forEach((f, i) => {
          const t = now + i * 0.064;
          const nextF = f * (i % 2 === 0 ? 1.24 : 0.78);
          makeTone('sine', t, 0.056, f, nextF, 0.13, 0.008);
        });
        return 680;
      }

      case 'urania': {
        // 18. [VOZ PROPIA] Aleteo aterciopelado y liviano de polillas Urania (~11 Hz suave)
        for (let i = 0; i < 8; i++) {
          const t = now + i * 0.09;
          const env = Math.sin(((i + 0.5) / 8) * Math.PI);
          makeNoiseBurst(t, 0.075, 'bandpass', 320 + (i % 2) * 90, 210, 2.8, 0.18 * env);
        }
        return 860;
      }

      case 'zarigueyas': {
        // 19. 5 golpes ásperos, graves e irregulares + crujido de uñas subiendo la corteza
        const steps = [0, 0.15, 0.28, 0.46, 0.62];
        steps.forEach((off, i) => {
          const f = 220 - i * 19;
          makeTone('sawtooth', now + off, 0.075, f, f * 0.58, 0.16, 0.008);
          makeNoiseBurst(now + off, 0.06, 'bandpass', 780 - i * 65, 420, 3.2, 0.17);
        });
        return 820;
      }

      case 'otras_aves': {
        // 20. Mirla aflautada de 3 notas de día; 6 ululatos suaves de currucutú de noche
        const isNight = this.state.modo === 'dia' && this.state.momento === 'noche';
        if (isNight) {
          let t = now;
          for (let i = 0; i < 6; i++) {
            makeTone('sine', t, 0.11, 445 - i * 8, 425 - i * 8, 0.19, 0.02);
            t += 0.165 - i * 0.012;
          }
          return 1150;
        } else {
          makeTone('sine', now, 0.24, 1180, 1420, 0.19, 0.03);
          makeTone('sine', now + 0.27, 0.22, 1620, 1480, 0.18, 0.025);
          makeTone('sine', now + 0.52, 0.34, 1340, 1590, 0.2, 0.03);
          return 960;
        }
      }

      case 'aves_agua': {
        // 21. Matraca seca y rítmica de 7 golpes metálicos en descenso (martín pescador grande)
        for (let i = 0; i < 7; i++) {
          const t = now + i * 0.078;
          const f = 1650 - i * 110;
          makeTone('square', t, 0.042, f, f * 0.85, 0.09, 0.004);
          makeNoiseBurst(t, 0.036, 'bandpass', f * 1.25, f * 0.9, 6.2, 0.18);
        }
        return 700;
      }

      case 'charca': {
        // 23. Coro escalonado de 3 ranas más graves cantando en el humedal
        const frogs = [
          { off: 0.0, f0: 250, f1: 360 },
          { off: 0.19, f0: 310, f1: 440 },
          { off: 0.38, f0: 215, f1: 315 },
        ];
        frogs.forEach(({ off, f0, f1 }) => {
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(f0, now + off);
          osc.frequency.exponentialRampToValueAtTime(f1, now + off + 0.25);
          const filt = ctx.createBiquadFilter();
          filt.type = 'bandpass';
          filt.frequency.value = f1 * 1.65;
          filt.Q.value = 4.2;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, now + off);
          g.gain.linearRampToValueAtTime(0.2, now + off + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.28);
          osc.connect(filt);
          filt.connect(g);
          g.connect(dest);
          osc.start(now + off);
          osc.stop(now + off + 0.31);
        });
        return 820;
      }

      case 'garzas': {
        // 24. [VOZ PROPIA] Graznido grave, ronco y gutural de garza sobre el agua abierta
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(345, now);
        osc.frequency.exponentialRampToValueAtTime(218, now + 0.58);
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(760, now);
        filt.frequency.exponentialRampToValueAtTime(480, now + 0.58);
        filt.Q.value = 2.6;
        const throat = ctx.createOscillator();
        throat.frequency.value = 54;
        const throatG = ctx.createGain();
        throatG.gain.value = 0.08;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.24, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
        throat.connect(throatG);
        throatG.connect(g.gain);
        osc.connect(filt);
        filt.connect(g);
        g.connect(dest);
        osc.start(now);
        throat.start(now);
        osc.stop(now + 0.65);
        throat.stop(now + 0.65);
        makeNoiseBurst(now + 0.05, 0.42, 'bandpass', 680, 420, 2.0, 0.11);
        return 740;
      }

      case 'claro': {
        // 25. [VOZ PROPIA] Crujido fibroso de madera cayendo y esporas abriendo el claro
        makeTone('triangle', now, 0.92, 162, 118, 0.21, 0.12);
        const crackles = [0.08, 0.23, 0.41, 0.58, 0.79];
        crackles.forEach((off, i) => {
          makeNoiseBurst(now + off, 0.04, 'highpass', 1650 + i * 260, 2800, 3.5, 0.15);
        });
        return 1020;
      }

      default: {
        makeTone('sine', now, 0.6, 260, 210, 0.18, 0.06);
        return 680;
      }
    }
  }

  public dispose(): void {
    this.stopScheduler();
    this.stopActiveRecording();
    this.clearAllEyeBeings();
    this.beingChannels.forEach((ch) => {
      try {
        ch.voiceBus.disconnect();
        ch.userGain.disconnect();
        ch.proximityGain.disconnect();
        ch.panner.disconnect();
        ch.espacio?.panner.disconnect();
        ch.espacio?.ganancia.disconnect();
      } catch {
        // ignore disconnect errors
      }
    });
    this.beingChannels.clear();
    if (this.trunkWindVib) {
      try {
        this.trunkWindVib.gain.disconnect();
        this.trunkWindVib.proximityGain.disconnect();
        this.trunkWindVib.userGain.disconnect();
        this.trunkWindVib.panner.disconnect();
      } catch {
        // ignore disconnect errors
      }
      this.trunkWindVib = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
