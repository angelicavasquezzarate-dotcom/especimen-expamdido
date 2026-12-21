import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CANALES,
  PUNTOS_YARUMO_3D,
  RELACIONES,
  SERES,
  SER_MAP,
  VISTAS,
  colorDeSer,
  TIPOS_SER,
  esRelacionVisible,
  esSerActivo,
  esSerEnTiempoActual,
  esSerVisible,
  estaEnGrupo,
  getEtapaEfectiva,
  notaTemporalSer,
  type CapaVisual,
  type EstadoFiltro,
  type Relacion,
  type Ser,
  type VistaId,
} from '../data/yarumoData';
import { redDeComposicion } from '../data/redComposicion';
import { AcousticWaveSystem, type VoiceWaveSource } from './acousticWaves';
import { createSilhouetteTexture } from './silhouettes';
import {
  buildYarumoTreeModel,
  samplePrebakedAxis,
  type LidarSample,
  type StageTreeForm,
  type TrunkStageMorph,
} from './yarumoTreeModel';

export interface SceneVisualState extends EstadoFiltro {
  selectedId: string;
  capa: CapaVisual;
  reducedMotion: boolean;
  soundEnabled: boolean;
  eyeMode: boolean;
  activeSoundingIds: string[];
}

export interface ProjectedLabel {
  id: string;
  nombre: string;
  x: number;
  y: number;
  visible: boolean;
  selected: boolean;
  linked: boolean;
  active: boolean;
  inGroup: boolean;
  enTiempo: boolean;
  notaTemporal: string;
  color: string;
  pasado: boolean;
}

export interface ProjectedLabelPosition {
  x: number;
  y: number;
  visible: boolean;
}

export interface SceneCallbacks {
  onSelectSer: (id: string) => void;
  onHoverSer: (id: string | null) => void;
  onTrunkTap: () => void;
  onLabelsUpdate: (labels: ProjectedLabel[]) => void;
  onLabelPositions?: (positions: Map<string, ProjectedLabelPosition>) => void;
  getAudioEnergy: () => number;
  onListenerUpdate?: (pos: THREE.Vector3, forward: THREE.Vector3, up: THREE.Vector3) => void;
  onInsideAxisChange?: (axis: 0 | 1) => void;
}

const WOOD_VIBRATION_BEING_IDS = new Set([
  'yarumo',
  'hormigas',
  'ardilla',
  'iguana',
  'zarigueyas',
  'viento',
]);

interface FlowTrack {
  rel: Relacion;
  curve: THREE.QuadraticBezierCurve3;
  line: THREE.Line;
  lineMat: THREE.LineBasicMaterial;
  color: THREE.Color;
  length: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  connected: boolean;
  visible: boolean;
}

interface NodeMeshBundle {
  ser: Ser;
  group: THREE.Group;
  core: THREE.Mesh;
  coreMat: THREE.ShaderMaterial;
  coreUniforms: {
    uColor: { value: THREE.Color };
    uOpacity: { value: number };
    uRimBoost: { value: number };
    uPat: { value: number };
  };
  halo: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  activeRing: THREE.Mesh;
  activeRingMat: THREE.MeshBasicMaterial;
  activeRingOpacity: number;
  silhouette: THREE.Mesh;
  silhouetteMat: THREE.MeshBasicMaterial;
  silhouetteTex: THREE.CanvasTexture;
  hitMesh: THREE.Mesh;
  basePos: THREE.Vector3;
  morph: number;
  baseOpacity: number;
  baseEmissive: number;
  baseHaloOpacity: number;
  burstAge: number;
  burstPopped: boolean;
}

interface MoodPalette {
  bg: THREE.Color;
  skyZenith: THREE.Color;
  skyHorizon: THREE.Color;
  skyNadir: THREE.Color;
  distantTreeColor: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPos: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
}

const MOODS: Record<string, MoodPalette> = {
  vida: {
    bg: new THREE.Color('#0f1d17'),
    skyZenith: new THREE.Color('#081310'),
    skyHorizon: new THREE.Color('#1c3329'),
    skyNadir: new THREE.Color('#0c110e'),
    distantTreeColor: new THREE.Color('#0c1a15'),
    fogDensity: 0.032,
    sunColor: new THREE.Color('#d7e8d4'),
    sunIntensity: 2.25,
    sunPos: new THREE.Vector3(7, 13, 8),
    hemiSky: new THREE.Color('#7ca38c'),
    hemiGround: new THREE.Color('#302219'),
    hemiIntensity: 1.12,
    rimColor: new THREE.Color('#66c2a0'),
    rimIntensity: 1.3,
  },
  amanecer: {
    bg: new THREE.Color('#271c22'),
    skyZenith: new THREE.Color('#16162b'),
    skyHorizon: new THREE.Color('#5a3930'),
    skyNadir: new THREE.Color('#171114'),
    distantTreeColor: new THREE.Color('#1d141c'),
    fogDensity: 0.036,
    sunColor: new THREE.Color('#f7b988'),
    sunIntensity: 2.55,
    sunPos: new THREE.Vector3(-12, 6, 6),
    hemiSky: new THREE.Color('#cf9884'),
    hemiGround: new THREE.Color('#2e201b'),
    hemiIntensity: 1.2,
    rimColor: new THREE.Color('#eb9f75'),
    rimIntensity: 1.38,
  },
  dia: {
    bg: new THREE.Color('#1a3029'),
    skyZenith: new THREE.Color('#102626'),
    skyHorizon: new THREE.Color('#335449'),
    skyNadir: new THREE.Color('#121b17'),
    distantTreeColor: new THREE.Color('#13251f'),
    fogDensity: 0.029,
    sunColor: new THREE.Color('#f3f4e4'),
    sunIntensity: 2.75,
    sunPos: new THREE.Vector3(8, 15, 7),
    hemiSky: new THREE.Color('#97bea7'),
    hemiGround: new THREE.Color('#38281e'),
    hemiIntensity: 1.3,
    rimColor: new THREE.Color('#80cea9'),
    rimIntensity: 1.15,
  },
  atardecer: {
    bg: new THREE.Color('#2b1a16'),
    skyZenith: new THREE.Color('#191423'),
    skyHorizon: new THREE.Color('#5c3322'),
    skyNadir: new THREE.Color('#140d0b'),
    distantTreeColor: new THREE.Color('#1b1111'),
    fogDensity: 0.035,
    sunColor: new THREE.Color('#e88a55'),
    sunIntensity: 2.45,
    sunPos: new THREE.Vector3(12, 4.5, -5),
    hemiSky: new THREE.Color('#a66e56'),
    hemiGround: new THREE.Color('#281813'),
    hemiIntensity: 1.04,
    rimColor: new THREE.Color('#db8450'),
    rimIntensity: 1.48,
  },
  noche: {
    bg: new THREE.Color('#09111f'),
    skyZenith: new THREE.Color('#040814'),
    skyHorizon: new THREE.Color('#132138'),
    skyNadir: new THREE.Color('#050810'),
    distantTreeColor: new THREE.Color('#070f1b'),
    fogDensity: 0.034,
    sunColor: new THREE.Color('#7e9bd9'),
    sunIntensity: 1.3,
    sunPos: new THREE.Vector3(-6, 14, -7),
    hemiSky: new THREE.Color('#374d78'),
    hemiGround: new THREE.Color('#151320'),
    hemiIntensity: 0.88,
    rimColor: new THREE.Color('#9279e6'),
    rimIntensity: 1.55,
  },
  lluvias: {
    bg: new THREE.Color('#152730'),
    skyZenith: new THREE.Color('#0c1b24'),
    skyHorizon: new THREE.Color('#284450'),
    skyNadir: new THREE.Color('#0c1519'),
    distantTreeColor: new THREE.Color('#102028'),
    fogDensity: 0.04,
    sunColor: new THREE.Color('#a4c9d8'),
    sunIntensity: 1.95,
    sunPos: new THREE.Vector3(4, 14, 9),
    hemiSky: new THREE.Color('#648fa1'),
    hemiGround: new THREE.Color('#24201b'),
    hemiIntensity: 1.1,
    rimColor: new THREE.Color('#50b0d6'),
    rimIntensity: 1.42,
  },
  secas: {
    bg: new THREE.Color('#242015'),
    skyZenith: new THREE.Color('#181a13'),
    skyHorizon: new THREE.Color('#473b25'),
    skyNadir: new THREE.Color('#15120c'),
    distantTreeColor: new THREE.Color('#1c1911'),
    fogDensity: 0.03,
    sunColor: new THREE.Color('#f2d29b'),
    sunIntensity: 2.68,
    sunPos: new THREE.Vector3(10, 14, 5),
    hemiSky: new THREE.Color('#b09f7b'),
    hemiGround: new THREE.Color('#3b2a1d'),
    hemiIntensity: 1.18,
    rimColor: new THREE.Color('#dbb070'),
    rimIntensity: 1.2,
  },
};

function createSoilGradientTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  g.addColorStop(0, 'rgba(66, 49, 36, 0.72)');
  g.addColorStop(0.45, 'rgba(52, 38, 28, 0.44)');
  g.addColorStop(0.78, 'rgba(42, 31, 23, 0.22)');
  g.addColorStop(1, 'rgba(34, 25, 19, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Silueta difusa de árbol lejano en el entorno del parque (palma, copa ancha o yarumo) */
function createDistantTreeTexture(variant: number): THREE.CanvasTexture {
  const w = 256;
  const h = 384;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.filter = 'blur(4px)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';

  if (variant === 0) {
    ctx.beginPath();
    ctx.moveTo(w * 0.46, h);
    ctx.lineTo(w * 0.48, h * 0.42);
    ctx.lineTo(w * 0.53, h * 0.42);
    ctx.lineTo(w * 0.56, h);
    ctx.closePath();
    ctx.fill();

    const puffs: [number, number, number][] = [
      [w * 0.5, h * 0.34, 62],
      [w * 0.32, h * 0.41, 48],
      [w * 0.68, h * 0.4, 50],
      [w * 0.4, h * 0.24, 42],
      [w * 0.6, h * 0.25, 44],
    ];
    for (const [px, py, pr] of puffs) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 1) {
    ctx.beginPath();
    ctx.moveTo(w * 0.48, h);
    ctx.quadraticCurveTo(w * 0.52, h * 0.6, w * 0.49, h * 0.22);
    ctx.lineTo(w * 0.525, h * 0.22);
    ctx.quadraticCurveTo(w * 0.555, h * 0.6, w * 0.525, h);
    ctx.closePath();
    ctx.fill();

    for (let i = 0; i < 8; i++) {
      const ang = -Math.PI + (i / 7) * Math.PI * 1.15 - 0.1;
      ctx.save();
      ctx.translate(w * 0.505, h * 0.22);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(46, -16, 92, 18);
      ctx.quadraticCurveTo(44, 4, 0, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(w * 0.47, h);
    ctx.lineTo(w * 0.485, h * 0.46);
    ctx.lineTo(w * 0.52, h * 0.46);
    ctx.lineTo(w * 0.535, h);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.5);
    ctx.lineTo(w * 0.3, h * 0.28);
    ctx.moveTo(w * 0.5, h * 0.5);
    ctx.lineTo(w * 0.72, h * 0.3);
    ctx.stroke();

    for (const [px, py, pr] of [
      [w * 0.28, h * 0.26, 36],
      [w * 0.5, h * 0.2, 42],
      [w * 0.72, h * 0.28, 38],
      [w * 0.38, h * 0.34, 30],
      [w * 0.62, h * 0.34, 30],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(255,255,255,0.85)');
  fade.addColorStop(0.72, 'rgba(255,255,255,0.9)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGlowSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Línea animada entre dos seres de la composición. */
interface LineaRed {
  a: string;
  b: string;
  /** true: un ser escucha al otro; false: suenan al mismo tiempo. */
  escucha: boolean;
  color: string;
  curva: THREE.QuadraticBezierCurve3;
  malla: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>;
  indices: number;
  progreso: number;
  opacidad: number;
  semilla: number;
  saliendo: boolean;
}

const MAX_PARTICULAS_RED = 160;

export class YarumoScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private isSoftwareGl = false;
  private isCompactDevice = false;

  // Lights, dynamic gradient sky dome & distant park tree silhouettes
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private undergroundLight: THREE.PointLight;
  private fog: THREE.FogExp2;
  private skyUniforms!: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uNadir: { value: THREE.Color };
  };
  private distantTreeMats: THREE.MeshBasicMaterial[] = [];

  // Main scene hierarchies (4 pre-built life stages)
  private treeRoot: THREE.Group;
  private rootsGroup: THREE.Group;
  private stageForms: [StageTreeForm, StageTreeForm, StageTreeForm, StageTreeForm];
  private barkMeshes: THREE.Mesh[] = [];
  private primaryRootMat: THREE.MeshStandardMaterial;
  private fineRootMat: THREE.MeshStandardMaterial;
  private mycorrhizaMat: THREE.LineBasicMaterial;
  private mycLineMat: THREE.LineBasicMaterial;
  private mushroomMaterials: THREE.MeshStandardMaterial[] = [];
  private mushroomLidarLines!: THREE.LineSegments;
  private mushroomLidarLineMat!: THREE.LineBasicMaterial;
  private mushroomLidarPoints!: THREE.Points;
  private mushroomLidarUniforms!: {
    uTime: { value: number };
    uOpacity: { value: number };
    uPulse: { value: number };
    uPixelRatio: { value: number };
  };

  // Pre-built LiDAR clouds & ant streams per stage
  private lidarSharedTime = { value: 0 };
  private lidarSharedPulse = { value: 0 };
  private lidarSharedPixelRatio = { value: 1 };
  private lidarSharedMix = { value: 0 };
  private stageLidarPoints: THREE.Points[] = [];
  private stageLidarOpacities: { value: number }[] = [];
  private rootLidarPoints!: THREE.Points;
  private rootLidarOpacity = { value: 0.0 };
  private stageAntStreams: {
    points: THREE.Points;
    mat: THREE.PointsMaterial;
    positions: Float32Array;
    offsets: Float32Array;
    phases: Float32Array;
    axisChoice: Uint8Array;
    count: number;
  }[] = [];
  private antCount = 105;

  // Interior trunk exploration («Dentro del tronco») state, pooled 3D Azteca ants & wood vibrations
  private interiorLight!: THREE.PointLight;
  private interiorAntMesh!: THREE.InstancedMesh;
  private interiorAntMat!: THREE.MeshStandardMaterial;
  private interiorAntCount = 80;
  private interiorAntU!: Float32Array;
  private interiorAntSpeed!: Float32Array;
  private interiorAntAngle!: Float32Array;
  private interiorAntAxis!: Uint8Array;
  private interiorAntPhase!: Float32Array;
  private insideTrunkActive = false;
  private insideEntering = false;
  private insideEntryProgress = 0;
  private insideEntryStartPos = new THREE.Vector3();
  private insideEntryStartDir = new THREE.Vector3();
  private insideMix = 0;
  private insideU = 0.035;
  private insideTargetU = 0.035;
  private insideAxis: 0 | 1 = 0;
  private insideAxisBlend = 0;
  private insideYaw = 0;
  private insideTargetYaw = 0;
  private insidePitch = 1.04;
  private insideTargetPitch = 1.04;
  private insideWoodVibration = 0;
  private insideWoodVibColor = new THREE.Color('#e2a84b');
  private insideDragActive = false;
  private insideDragPointerId = -1;
  private insideDragMode: 'look_climb' | 'pitch' = 'look_climb';
  private insideLastPointer = { x: 0, y: 0 };
  private insideActiveTouches = new Map<number, { x: number; y: number }>();
  private insideLastPinchDist = 0;
  private insidePosA = new THREE.Vector3();
  private insidePosB = new THREE.Vector3();
  private insidePosFinal = new THREE.Vector3();
  private insideLookTarget = new THREE.Vector3();
  private insideDir = new THREE.Vector3();
  private insideAntPos = new THREE.Vector3();
  private insideAntNext = new THREE.Vector3();
  private insideAntTan = new THREE.Vector3();
  private insideAntSide = new THREE.Vector3();
  private insideAntSide2 = new THREE.Vector3();
  private insideAntMat4 = new THREE.Matrix4();
  private insideAntQuat = new THREE.Quaternion();
  private insideAntScale = new THREE.Vector3();
  private upAxis = new THREE.Vector3(0, 1, 0);

  // Dual vascular sap flows: xylem (light blue, up roots->leaves) & phloem (amber, down leaves->roots)
  // Visible in BOTH organic and LiDAR layers along both trunk axes and through the roots
  private allRootCurves: THREE.CatmullRomCurve3[] = [];
  private vascularSapPoints!: THREE.Points;
  private sapPositions!: Float32Array;
  private sapColors!: Float32Array;
  private sapProgress!: Float32Array;
  private sapIsXylem!: Uint8Array;
  private sapRootIdx!: Int16Array;
  private sapAxisIdx!: Uint8Array;
  private sapAngle!: Float32Array;
  private sapJitter!: Float32Array;
  private vascularSapCount = 0;

  // Subterranean world
  private rootCurves: THREE.CatmullRomCurve3[] = [];
  private myceliumPoints!: THREE.Points;
  private myceliumCurves: THREE.CatmullRomCurve3[] = [];
  private myceliumPulsesPerCurve = 3;
  private waterMesh!: THREE.Mesh;
  private waterUniforms!: {
    uTime: { value: number };
    uEnergy: { value: number };
    uWetland: { value: number };
  };

  // Weather, multi-depth airborne particles & per-being 3D acoustic waves
  private rainLines!: THREE.LineSegments;
  private rainVel: Float32Array = new Float32Array(0);
  private starPoints!: THREE.Points;
  private airParticles!: THREE.Points;
  private airParticleBase: Float32Array = new Float32Array(0);
  private airParticlePhases: Float32Array = new Float32Array(0);
  private airParticleCount = 0;
  private sonarRingMesh!: THREE.Mesh;
  private sonarRingMat!: THREE.MeshBasicMaterial;
  private tapRippleMesh!: THREE.Mesh;
  private tapRippleMat!: THREE.MeshBasicMaterial;
  private tapRippleProgress = 2.0;
  private waveSystem!: AcousticWaveSystem;
  private soundingUntil: Map<string, number> = new Map();

  // Líneas de la composición (Componer): escucha entre seres y voces que suenan juntas
  private lineasRed = new Map<string, LineaRed>();
  private particulasRed: THREE.Points | null = null;
  private posParticulas: Float32Array | null = null;
  private colParticulas: Float32Array | null = null;
  private tmpColorRed = new THREE.Color();
  private tmpVecRed = new THREE.Vector3();
  private activeSoundingSet: Set<string> = new Set();
  private voiceSourcesScratch: VoiceWaveSource[] = [];

  // Interactive species nodes, pooled sound-bubble burst points & acoustic relation streams
  private nodeBundles: Map<string, NodeMeshBundle> = new Map();
  private pickableMeshes: THREE.Object3D[] = [];
  private bubbleBurstPoints!: THREE.Points;
  private burstMaxParticles = 192;
  private burstCursor = 0;
  private burstActive!: Uint8Array;
  private burstPositions!: Float32Array;
  private burstVel!: Float32Array;
  private burstColors!: Float32Array;
  private burstBaseColors!: Float32Array;
  private burstLife!: Float32Array;
  private burstMax!: Float32Array;
  private flowTracks: FlowTrack[] = [];
  private flowParticles!: THREE.Points;
  private flowParticlePositions!: Float32Array;
  private flowParticleColors!: Float32Array;
  private flowParticleProgress!: Float32Array;
  private flowParticleTrackIdx!: Int16Array;
  private flowParticleSeed!: Float32Array;
  private flowParticleLatAmp!: Float32Array;
  private flowParticleSpawnRad!: Float32Array;
  private flowParticleLaunchDir!: Float32Array;
  private flowParticleDrift!: Float32Array;
  private flowParticleCount = 0;

  // Raycasting, camera flight & totem idle orbit state
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(-99, -99);
  private hoveredId: string | null = null;
  private isFlying = false;
  private manualFlightUntil = 0;
  private idleOrbitActive = false;
  private flyCamPos = new THREE.Vector3(0.6, 4.1, 14.2);
  private flyTarget = new THREE.Vector3(0, 2.5, 0);

  // Stage transitions
  private activeStage = 2;
  private stageTransition: {
    from: number;
    to: number;
    progress: number;
    duration: number;
  } | null = null;
  private currentRootScale = 1.0;
  private currentWaterY = -3.35;
  private currentWetlandMix = 0.0;
  private currentLidarMix = 0.0;
  private currentLidarOpacity = 0.24;
  private currentBarkOpacity = 1.0;

  private stageMorph: TrunkStageMorph = {
    activeStage: 2,
    tiltZ: 0,
    cutY: 0.52,
  };

  private tmpVec = new THREE.Vector3();
  private tmpVec2 = new THREE.Vector3();
  private tmpForward = new THREE.Vector3();
  private tmpColor2 = new THREE.Color();
  private xylemRootColor = new THREE.Color('#5ecbf7');
  private xylemLeafColor = new THREE.Color('#b8eeff');
  private phloemLeafColor = new THREE.Color('#f6be4f');
  private phloemRootColor = new THREE.Color('#d9822b');
  private glowTex: THREE.CanvasTexture;

  private state: SceneVisualState;
  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;
  private hoverDirty = false;
  private labelPositions: Map<string, ProjectedLabelPosition> = new Map();
  private disposed = false;

  // Bound event listeners
  private boundResize: () => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundPointerCancel: (e: PointerEvent) => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;
  private pointerDownPos = { x: 0, y: 0 };

  constructor(container: HTMLElement, initialState: SceneVisualState, callbacks: SceneCallbacks) {
    this.container = container;
    this.state = { ...initialState };
    for (let i = 0; i < initialState.activeSoundingIds.length; i++) {
      this.activeSoundingSet.add(initialState.activeSoundingIds[i]);
    }
    this.callbacks = callbacks;

    // 1. Probe software WebGL & compact tablet/mobile screens for balanced performance
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (probeGl) {
      const ext = probeGl.getExtension('WEBGL_debug_renderer_info');
      const rendererName = ext ? String(probeGl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      probeGl.getExtension('WEBGL_lose_context')?.loseContext();
      this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
    }
    const viewportW = container.clientWidth || window.innerWidth;
    this.isCompactDevice = viewportW < 900 || (navigator.maxTouchPoints > 0 && viewportW < 1100);
    this.myceliumPulsesPerCurve = this.isCompactDevice ? 2 : 3;
    this.antCount = this.isCompactDevice ? 65 : 105;
    this.interiorAntCount = this.isCompactDevice ? 48 : 80;

    // 2. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isCompactDevice,
      alpha: false,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, this.isSoftwareGl ? 1 : this.isCompactDevice ? 1.5 : 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !this.isCompactDevice;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.cursor = 'grab';
    container.appendChild(this.renderer.domElement);

    // 3. Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0f1d17');
    this.fog = new THREE.FogExp2('#152620', 0.032);
    this.scene.fog = this.fog;

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.15, 160);
    this.camera.position.set(0.6, 4.1, 14.2);

    // Environment lighting via PMREM RoomEnvironment
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.42;

    // 4. OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 2.5, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.11;
    this.controls.rotateSpeed = 0.92;
    this.controls.zoomSpeed = 1.05;
    this.controls.panSpeed = 0.85;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 28;
    this.controls.maxPolarAngle = Math.PI * 0.88;
    this.controls.minPolarAngle = 0.14;
    this.controls.addEventListener('start', () => {
      this.isFlying = false;
      this.idleOrbitActive = false;
    });

    // 5. Lights
    this.sunLight = new THREE.DirectionalLight('#d7e8d4', 2.25);
    this.sunLight.position.set(7, 13, 8);
    if (!this.isSoftwareGl && !this.isCompactDevice) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 36;
      this.sunLight.shadow.camera.left = -9;
      this.sunLight.shadow.camera.right = 9;
      this.sunLight.shadow.camera.top = 12;
      this.sunLight.shadow.camera.bottom = -5;
      this.sunLight.shadow.bias = -0.0005;
    }
    this.scene.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight('#7ca38c', '#302219', 1.12);
    this.scene.add(this.hemiLight);

    this.rimLight = new THREE.DirectionalLight('#66c2a0', 1.3);
    this.rimLight.position.set(-8, 7, -9);
    this.scene.add(this.rimLight);

    this.undergroundLight = new THREE.PointLight('#4cc0eb', 2.4, 15, 1.4);
    this.undergroundLight.position.set(0, -2.4, 0.8);
    this.scene.add(this.undergroundLight);

    this.interiorLight = new THREE.PointLight('#f5d396', 0, 3.6, 1.4);
    this.interiorLight.position.set(0, 0.5, 0);
    this.scene.add(this.interiorLight);

    // 6. Shared glow sprite texture
    this.glowTex = createGlowSpriteTexture();
    this.lidarSharedPixelRatio.value = dpr;

    // 7. Build Sky Dome, Distant Park Trees, and Soil Horizon
    this.buildSkyDome();
    this.buildDistantParkTrees();
    this.buildSoilHorizon();

    // 8. Build Yarumo 3D tree model (4 pre-built life stages + roots + mycelium + Geastrum)
    const model = buildYarumoTreeModel({
      isSoftwareGl: this.isSoftwareGl,
      isCompactDevice: this.isCompactDevice,
      glowTex: this.glowTex,
    });
    this.treeRoot = model.treeRoot;
    this.rootsGroup = model.rootsGroup;
    this.stageForms = model.stageForms;
    this.primaryRootMat = model.primaryRootMat;
    this.fineRootMat = model.fineRootMat;
    this.mycorrhizaMat = model.mycorrhizaMat;
    this.mycLineMat = model.mycLineMat;
    this.mushroomMaterials = model.mushroomMaterials;
    this.mushroomLidarLines = model.mushroomLidarLines;
    this.mushroomLidarLineMat = model.mushroomLidarLineMat;
    this.mushroomLidarPoints = model.mushroomLidarPoints;
    this.mushroomLidarUniforms = model.mushroomLidarUniforms;
    this.mushroomLidarUniforms.uPixelRatio.value = dpr;
    this.rootCurves = model.rootCurves;
    this.allRootCurves = model.allRootCurves;
    this.myceliumCurves = model.myceliumCurves;
    this.myceliumPoints = model.myceliumPoints;

    this.scene.add(this.treeRoot);
    this.scene.add(model.subsoilWorldGroup);

    for (const sf of this.stageForms) {
      this.barkMeshes.push(...sf.barkMeshes);
    }

    // 9. Build Pre-baked LiDAR Clouds, Ant Streams, Interior 3D Ants, Vascular Sap (Xylem & Phloem), Groundwater, Weather, Waves, Nodes & Flows
    this.buildStageLidarAndAnts(model.rootLidarSamples);
    this.buildInteriorAnts();
    this.buildVascularSapFlows();
    this.buildGroundwaterPlane();
    this.buildWeatherAndParticles();

    this.waveSystem = new AcousticWaveSystem(
      this.scene,
      this.treeRoot,
      this.rootCurves,
      this.glowTex,
      this.stageForms,
      this.isCompactDevice
    );

    this.buildSpeciesNodes();
    this.buildBubbleBurstPool();
    this.buildAcousticFlows();

    // Pre-allocate scratch entries for per-frame voice wave sources (zero GC)
    for (let i = 0; i < SERES.length; i++) {
      this.voiceSourcesScratch.push({
        id: '',
        pos: new THREE.Vector3(),
        colorHex: '#52b77a',
        level: 0,
      });
    }

    // Initialize active life stage cleanly
    this.activeStage = getEtapaEfectiva(this.state);
    this.stageMorph.activeStage = this.activeStage;
    this.stageMorph.tiltZ = this.stageForms[this.activeStage].tiltZ;
    this.currentRootScale = this.stageForms[this.activeStage].rootScale;
    this.rootsGroup.scale.setScalar(this.currentRootScale);
    for (let s = 0; s < 4; s++) {
      if (s === this.activeStage) {
        this.applyStageVisuals(s, 1.0, 1.0, 1.0, 1.0, 0.24, 0.28);
      } else {
        this.hideStageImmediate(s);
      }
    }

    // Apply initial visibility & filter highlights
    this.syncVisibilityAndTracks();

    // 10. Event listeners
    this.boundResize = () => this.handleResize();
    this.boundPointerMove = (e) => this.handlePointerMove(e);
    this.boundPointerDown = (e) => this.handlePointerDown(e);
    this.boundPointerUp = (e) => this.handlePointerUp(e);
    this.boundPointerCancel = (e) => this.handlePointerCancel(e);
    this.boundWheel = (e) => this.handleWheel(e);
    this.boundContextMenu = (e) => {
      if (this.insideTrunkActive) e.preventDefault();
    };
    this.boundContextLost = (e) => {
      e.preventDefault();
      this.stopLoop();
    };
    this.boundContextRestored = () => {
      if (!this.disposed) this.startLoop();
    };

    window.addEventListener('resize', this.boundResize);
    this.renderer.domElement.addEventListener('pointermove', this.boundPointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.boundPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.boundPointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.boundPointerCancel);
    this.renderer.domElement.addEventListener('wheel', this.boundWheel, { passive: false });
    this.renderer.domElement.addEventListener('contextmenu', this.boundContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.boundContextRestored);

    this.startLoop();
  }

  private buildSkyDome(): void {
    this.skyUniforms = {
      uZenith: { value: MOODS.vida.skyZenith.clone() },
      uHorizon: { value: MOODS.vida.skyHorizon.clone() },
      uNadir: { value: MOODS.vida.skyNadir.clone() },
    };
    const skyGeo = new THREE.SphereGeometry(62, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uNadir;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.62))
            : mix(uHorizon, uNadir, pow(clamp(-h, 0.0, 1.0), 0.55));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.renderOrder = -10;
    this.scene.add(sky);
  }

  private buildDistantParkTrees(): void {
    const textures = [
      createDistantTreeTexture(0),
      createDistantTreeTexture(1),
      createDistantTreeTexture(2),
    ];
    const count = this.isCompactDevice ? 10 : 16;
    const planeGeo = new THREE.PlaneGeometry(7.2, 11.4);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.14;
      const radius = 19 + (i % 4) * 3.2;
      const mat = new THREE.MeshBasicMaterial({
        map: textures[i % textures.length],
        color: MOODS.vida.distantTreeColor.clone(),
        transparent: true,
        opacity: 0.42 + (i % 3) * 0.09,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.distantTreeMats.push(mat);
      const mesh = new THREE.Mesh(planeGeo, mat);
      const scale = 0.85 + (i % 4) * 0.22;
      mesh.scale.set(scale, scale, 1);
      mesh.position.set(Math.cos(angle) * radius, 4.6 * scale - 0.5, Math.sin(angle) * radius);
      mesh.lookAt(0, mesh.position.y, 0);
      this.scene.add(mesh);
    }
  }

  private buildSoilHorizon(): void {
    const soilTex = createSoilGradientTexture();
    const discGeo = new THREE.CircleGeometry(14.5, 48);
    discGeo.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshBasicMaterial({
      map: soilTex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const soilDisc = new THREE.Mesh(discGeo, discMat);
    soilDisc.position.y = 0.01;
    this.scene.add(soilDisc);

    // Subtle concentric soil horizon rings
    for (const r of [2.4, 5.2, 8.8]) {
      const ringGeo = new THREE.RingGeometry(r - 0.014, r, 64);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#6b8574',
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.02;
      this.scene.add(ring);
    }
  }

  private createLidarPointsFromSamples(
    samples: LidarSample[],
    opacityUniform: { value: number }
  ): THREE.Points {
    const n = samples.length;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const sizes = new Float32Array(n);
    const phases = new Float32Array(n);
    const canopies = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      const s = samples[i];
      pos[i * 3] = s.pos.x;
      pos[i * 3 + 1] = s.pos.y;
      pos[i * 3 + 2] = s.pos.z;
      col[i * 3] = s.col.r;
      col[i * 3 + 1] = s.col.g;
      col[i * 3 + 2] = s.col.b;
      sizes[i] = s.size;
      phases[i] = Math.random() * Math.PI * 2;
      canopies[i] = s.canopyWeight ?? 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aCanopy', new THREE.BufferAttribute(canopies, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.lidarSharedTime,
        uOpacity: opacityUniform,
        uPulse: this.lidarSharedPulse,
        uPixelRatio: this.lidarSharedPixelRatio,
        uLidarMix: this.lidarSharedMix,
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        attribute float aCanopy;
        varying vec3 vColor;
        varying float vWave;
        varying float vCanopy;
        uniform float uTime;
        uniform float uPulse;
        uniform float uPixelRatio;
        uniform float uLidarMix;
        void main() {
          vColor = color;
          vCanopy = aCanopy;
          float wave = sin(uTime * 1.9 + aPhase + position.y * 0.7) * 0.5 + 0.5;
          vWave = wave;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float distScale = 26.0 / max(1.5, -mvPosition.z);
          gl_PointSize = clamp(aSize * distScale * uPixelRatio * (1.0 + uPulse * 0.32 + wave * 0.12), 1.4, 11.5);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vWave;
        varying float vCanopy;
        uniform float uOpacity;
        uniform float uPulse;
        uniform float uLidarMix;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          // Capa LiDAR limpia solo en tronco, ramas principales y raíces, dejando ver el interior hueco y el flujo interno
          float alpha = smoothstep(0.5, 0.08, d) * uOpacity * (0.62 + 0.36 * vWave + uPulse * 0.2);
          vec3 col = vColor * (1.04 + vWave * 0.22 + uPulse * 0.26);
          gl_FragColor = vec4(col, min(1.0, alpha));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }

  private buildStageLidarAndAnts(rootLidarSamples: LidarSample[]): void {
    for (let s = 0; s < 4; s++) {
      const form = this.stageForms[s];
      const opUniform = { value: 0 };
      const lidarPts = this.createLidarPointsFromSamples(form.lidarSamples, opUniform);
      form.group.add(lidarPts);
      this.stageLidarPoints.push(lidarPts);
      this.stageLidarOpacities.push(opUniform);

      // Ant streams moving inside hollow Cecropia stem(s)
      const count = this.antCount;
      const positions = new Float32Array(count * 3);
      const offsets = new Float32Array(count);
      const phases = new Float32Array(count);
      const axisChoice = new Uint8Array(count);

      for (let i = 0; i < count; i++) {
        offsets[i] = Math.random();
        phases[i] = Math.random() * Math.PI * 2;
        axisChoice[i] = i % 7 < 4 ? 0 : 1;
      }

      const antGeo = new THREE.BufferGeometry();
      antGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const antMat = new THREE.PointsMaterial({
        color: '#f2b857',
        size: 0.14,
        map: this.glowTex,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const antPts = new THREE.Points(antGeo, antMat);
      antPts.frustumCulled = false;
      form.group.add(antPts);

      this.stageAntStreams.push({
        points: antPts,
        mat: antMat,
        positions,
        offsets,
        phases,
        axisChoice,
        count,
      });
    }

    this.rootLidarPoints = this.createLidarPointsFromSamples(rootLidarSamples, this.rootLidarOpacity);
    this.rootLidarPoints.visible = false;
    this.rootsGroup.add(this.rootLidarPoints);
  }

  /** Hormigas Azteca 3D en una sola InstancedMesh recorriendo las paredes internas del tronco hueco */
  private buildInteriorAnts(): void {
    const n = this.interiorAntCount;
    this.interiorAntU = new Float32Array(n);
    this.interiorAntSpeed = new Float32Array(n);
    this.interiorAntAngle = new Float32Array(n);
    this.interiorAntAxis = new Uint8Array(n);
    this.interiorAntPhase = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      this.interiorAntU[i] = 0.03 + (i / n) * 0.9;
      const dir = i % 2 === 0 ? 1 : -1;
      this.interiorAntSpeed[i] = dir * (0.022 + ((i * 17) % 10) * 0.0028);
      this.interiorAntAngle[i] = (i * 2.3999632) % (Math.PI * 2);
      this.interiorAntAxis[i] = i % 7 < 4 ? 0 : 1;
      this.interiorAntPhase[i] = Math.random() * Math.PI * 2;
    }

    const antGeo = new THREE.CapsuleGeometry(0.0072, 0.022, 3, 5);
    this.interiorAntMat = new THREE.MeshStandardMaterial({
      color: '#c97b2c',
      emissive: '#6e3a0f',
      emissiveIntensity: 0.65,
      roughness: 0.45,
      metalness: 0.12,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.interiorAntMesh = new THREE.InstancedMesh(antGeo, this.interiorAntMat, n);
    this.interiorAntMesh.frustumCulled = false;
    this.interiorAntMesh.visible = false;
    this.interiorAntMesh.renderOrder = 5;
    this.scene.add(this.interiorAntMesh);
  }

  private buildVascularSapFlows(): void {
    const perFlow = this.isCompactDevice ? 66 : 112;
    this.vascularSapCount = perFlow * 2;
    this.sapPositions = new Float32Array(this.vascularSapCount * 3);
    this.sapColors = new Float32Array(this.vascularSapCount * 3);
    this.sapProgress = new Float32Array(this.vascularSapCount);
    this.sapIsXylem = new Uint8Array(this.vascularSapCount);
    this.sapRootIdx = new Int16Array(this.vascularSapCount);
    this.sapAxisIdx = new Uint8Array(this.vascularSapCount);
    this.sapAngle = new Float32Array(this.vascularSapCount);
    this.sapJitter = new Float32Array(this.vascularSapCount);

    const rootCount = Math.max(1, this.rootCurves.length);
    for (let i = 0; i < this.vascularSapCount; i++) {
      const isXylem = i < perFlow ? 1 : 0;
      const localIdx = isXylem ? i : i - perFlow;
      this.sapIsXylem[i] = isXylem;
      this.sapProgress[i] = (localIdx / perFlow + (localIdx % 7) * 0.031) % 1;
      this.sapRootIdx[i] = localIdx % rootCount;
      // Repartir el flujo entre los dos ejes del árbol (~4:3 para reflejar eje principal y secundario)
      this.sapAxisIdx[i] = localIdx % 7 < 4 ? 0 : 1;
      this.sapAngle[i] = (localIdx * 2.3999632) % (Math.PI * 2);
      this.sapJitter[i] = 0.84 + ((localIdx * 37) % 100) / 290;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.sapPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.sapColors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.19,
      map: this.glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.vascularSapPoints = new THREE.Points(geo, mat);
    this.vascularSapPoints.frustumCulled = false;
    this.vascularSapPoints.renderOrder = 4;
    this.scene.add(this.vascularSapPoints);
  }

  private buildGroundwaterPlane(): void {
    this.waterUniforms = {
      uTime: { value: 0 },
      uEnergy: { value: 0 },
      uWetland: { value: 0 },
    };
    const geo = new THREE.CircleGeometry(15.5, 56);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vLocalPos;
        uniform float uTime;
        uniform float uEnergy;
        void main() {
          vUv = uv;
          vec3 p = position;
          float r = length(p.xz);
          float ripple = sin(r * 2.2 - uTime * 1.45) * 0.045 * (1.0 + uEnergy * 1.3);
          p.y += ripple;
          vLocalPos = p;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vLocalPos;
        uniform float uTime;
        uniform float uEnergy;
        uniform float uWetland;
        void main() {
          float r = length(vLocalPos.xz);
          float radialFade = smoothstep(15.2, 2.2, r);
          float rings = sin(r * 3.1 - uTime * 1.6) * 0.5 + 0.5;
          float shimmer = sin(vLocalPos.x * 1.8 + uTime * 0.9) * cos(vLocalPos.z * 1.8 - uTime * 0.7) * 0.5 + 0.5;
          vec3 deepCol = mix(vec3(0.09, 0.28, 0.38), vec3(0.14, 0.44, 0.52), uWetland);
          vec3 crestCol = mix(vec3(0.26, 0.68, 0.85), vec3(0.45, 0.86, 0.88), uWetland);
          vec3 col = mix(deepCol, crestCol, rings * 0.48 + shimmer * 0.24 + uEnergy * 0.18);
          float alpha = radialFade * (0.34 + rings * 0.16 + uWetland * 0.22 + uEnergy * 0.1);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.waterMesh = new THREE.Mesh(geo, mat);
    this.waterMesh.position.y = this.currentWaterY;
    this.scene.add(this.waterMesh);
  }

  private buildWeatherAndParticles(): void {
    // 1. Rain lines
    const drops = this.isCompactDevice ? 140 : 280;
    const rainPos = new Float32Array(drops * 6);
    this.rainVel = new Float32Array(drops);
    for (let i = 0; i < drops; i++) {
      const rx = (Math.random() - 0.5) * 16;
      const ry = Math.random() * 13;
      const rz = (Math.random() - 0.5) * 16;
      rainPos[i * 6] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx - 0.08;
      rainPos[i * 6 + 4] = ry - 0.48;
      rainPos[i * 6 + 5] = rz;
      this.rainVel[i] = 7.5 + Math.random() * 4.5;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: '#8ecbe3',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // 2. Night stars
    const starCount = this.isCompactDevice ? 140 : 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.46;
      const rad = 36 + Math.random() * 14;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * rad;
      starPos[i * 3 + 1] = Math.cos(phi) * rad + 2;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * rad;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: '#e5f0ff',
      size: 0.24,
      map: this.glowTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starPoints = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starPoints);

    // 3. Airborne dust, pollen & spore particles
    this.airParticleCount = this.isCompactDevice ? 70 : 130;
    this.airParticleBase = new Float32Array(this.airParticleCount * 3);
    this.airParticlePhases = new Float32Array(this.airParticleCount);
    const airPos = new Float32Array(this.airParticleCount * 3);
    const airCols = new Float32Array(this.airParticleCount * 3);
    const airPalette = [
      new THREE.Color('#dfe9d4'),
      new THREE.Color('#e8dfa0'),
      new THREE.Color('#9cd8b8'),
    ];
    for (let i = 0; i < this.airParticleCount; i++) {
      const r = 1.4 + Math.random() * 8.5;
      const a = Math.random() * Math.PI * 2;
      const bx = Math.cos(a) * r;
      const by = 0.4 + Math.random() * 9.5;
      const bz = Math.sin(a) * r;
      this.airParticleBase[i * 3] = bx;
      this.airParticleBase[i * 3 + 1] = by;
      this.airParticleBase[i * 3 + 2] = bz;
      airPos[i * 3] = bx;
      airPos[i * 3 + 1] = by;
      airPos[i * 3 + 2] = bz;
      this.airParticlePhases[i] = Math.random() * Math.PI * 2;
      const col = airPalette[i % airPalette.length];
      airCols[i * 3] = col.r;
      airCols[i * 3 + 1] = col.g;
      airCols[i * 3 + 2] = col.b;
    }
    const airGeo = new THREE.BufferGeometry();
    airGeo.setAttribute('position', new THREE.BufferAttribute(airPos, 3));
    airGeo.setAttribute('color', new THREE.BufferAttribute(airCols, 3));
    const airMat = new THREE.PointsMaterial({
      size: 0.13,
      map: this.glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.airParticles = new THREE.Points(airGeo, airMat);
    this.scene.add(this.airParticles);

    // 4. Subtle ambient nocturnal bat sonar ring
    const sonarGeo = new THREE.RingGeometry(0.92, 1.0, 42);
    this.sonarRingMat = new THREE.MeshBasicMaterial({
      color: '#a892f5',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sonarRingMesh = new THREE.Mesh(sonarGeo, this.sonarRingMat);
    this.sonarRingMesh.position.set(3.25, 7.05, -1.15);
    this.sonarRingMesh.lookAt(0, 7.1, 0);
    this.sonarRingMesh.visible = false;
    this.scene.add(this.sonarRingMesh);

    // 5. Trunk tactile tap ripple (uses Cuerpo channel rose-magenta #e0537d)
    const tapGeo = new THREE.RingGeometry(0.88, 1.0, 48);
    tapGeo.rotateX(-Math.PI / 2);
    this.tapRippleMat = new THREE.MeshBasicMaterial({
      color: '#e0537d',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.tapRippleMesh = new THREE.Mesh(tapGeo, this.tapRippleMat);
    this.tapRippleMesh.visible = false;
    this.scene.add(this.tapRippleMesh);
  }

  private buildSpeciesNodes(): void {
    const wSeg = this.isCompactDevice ? 16 : 22;
    const hSeg = this.isCompactDevice ? 12 : 16;
    const coreGeo = new THREE.SphereGeometry(0.24, wSeg, hSeg);
    const haloGeo = new THREE.PlaneGeometry(0.95, 0.95);
    const activeRingGeo = new THREE.RingGeometry(0.32, 0.375, 48);
    const silGeo = new THREE.PlaneGeometry(0.83, 0.83);
    const hitGeo = new THREE.SphereGeometry(0.56, 12, 10);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    const bubbleVert = `
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalDir = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `;
    const bubbleFrag = `
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uRimBoost;
      uniform float uPat;
      void main() {
        if (uOpacity <= 0.004) discard;
        // Dibujo propio de cada tipo de ser (uPat = posición en TIPOS_SER)
        vec2 q = normalize(vNormalDir).xy; float rr = length(q); float extra = 0.0;
        float ndotv = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
        float fresnel = 1.0 - clamp(ndotv, 0.0, 1.0);
        // Esfera transparente con borde más definido que el centro
        float rimCrisp = pow(fresnel, 2.55);
        float rimGlow = pow(fresnel, 4.8);
        float centerFill = 0.26;
        if (uPat > 0.5 && uPat < 1.5) extra = 0.85 * (1.0 - smoothstep(0.05, 0.11, abs(rr - 0.52)));
        if (uPat > 1.5 && uPat < 2.5) extra = 0.85 * (1.0 - smoothstep(0.34, 0.42, rr));
        if (uPat > 2.5 && uPat < 3.5) { float dash = smoothstep(-0.25, 0.25, sin(atan(q.y, q.x) * 10.0)); rimCrisp *= dash; rimGlow *= dash; }
        if (uPat > 3.5 && uPat < 4.5) centerFill = 0.62;
        if (uPat > 4.5 && uPat < 5.5) extra = 0.55 * smoothstep(0.55, 0.9, sin(q.y * 11.0)) * (1.0 - smoothstep(0.75, 0.85, rr));
        if (uPat > 5.5) extra = 0.85 * (1.0 - smoothstep(0.05, 0.11, abs(rr - 0.42))) + 0.85 * (1.0 - smoothstep(0.14, 0.2, rr));
        float alpha = clamp((centerFill + rimCrisp * 0.78 + rimGlow * 0.3 + extra) * uOpacity, 0.0, 0.96);
        vec3 rimTint = mix(uColor, vec3(1.0), 0.22);
        vec3 col = mix(uColor, rimTint, clamp(rimCrisp * 0.72 + rimGlow * (0.38 + uRimBoost * 0.36), 0.0, 1.0));
        col = mix(col, uColor, clamp(extra, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `;

    for (const ser of SERES) {
      const col = new THREE.Color(colorDeSer(ser));
      const group = new THREE.Group();
      const basePos = new THREE.Vector3(...ser.pos3d);
      group.position.copy(basePos);

      const coreUniforms = {
        uColor: { value: col.clone() },
        uOpacity: { value: 0.94 },
        uRimBoost: { value: 0.48 },
        uPat: { value: TIPOS_SER[ser.tipoSer].i },
      };
      const coreMat = new THREE.ShaderMaterial({
        uniforms: coreUniforms,
        vertexShader: bubbleVert,
        fragmentShader: bubbleFrag,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.scale.setScalar(ser.escala);
      core.renderOrder = 5;
      group.add(core);

      const haloMat = new THREE.MeshBasicMaterial({
        map: this.glowTex,
        color: col,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.renderOrder = 4;
      group.add(halo);

      const activeRingMat = new THREE.MeshBasicMaterial({
        color: col.clone().lerp(new THREE.Color('#ffffff'), 0.34),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const activeRing = new THREE.Mesh(activeRingGeo, activeRingMat);
      activeRing.visible = false;
      activeRing.renderOrder = 7;
      group.add(activeRing);

      const silhouetteTex = createSilhouetteTexture(ser.tipoSilueta || ser.id);
      const silhouetteMat = new THREE.MeshBasicMaterial({
        map: silhouetteTex,
        color: col,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const silhouette = new THREE.Mesh(silGeo, silhouetteMat);
      silhouette.visible = false;
      silhouette.renderOrder = 8;
      group.add(silhouette);

      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.scale.setScalar(Math.max(0.92, ser.escala));
      hitMesh.userData = { serId: ser.id };
      group.add(hitMesh);
      this.pickableMeshes.push(hitMesh);

      this.scene.add(group);
      this.nodeBundles.set(ser.id, {
        ser,
        group,
        core,
        coreMat,
        coreUniforms,
        halo,
        haloMat,
        activeRing,
        activeRingMat,
        activeRingOpacity: 0,
        silhouette,
        silhouetteMat,
        silhouetteTex,
        hitMesh,
        basePos,
        morph: 0,
        baseOpacity: 0.94,
        baseEmissive: 0.48,
        baseHaloOpacity: 0.45,
        burstAge: -1,
        burstPopped: false,
      });
    }
  }

  private buildBubbleBurstPool(): void {
    this.burstMaxParticles = this.isCompactDevice ? 112 : 192;
    const n = this.burstMaxParticles;
    this.burstActive = new Uint8Array(n);
    this.burstPositions = new Float32Array(n * 3);
    this.burstVel = new Float32Array(n * 3);
    this.burstColors = new Float32Array(n * 3);
    this.burstBaseColors = new Float32Array(n * 3);
    this.burstLife = new Float32Array(n);
    this.burstMax = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      this.burstPositions[i * 3] = 9999;
      this.burstPositions[i * 3 + 1] = 9999;
      this.burstPositions[i * 3 + 2] = 9999;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.burstPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.burstColors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.16,
      map: this.glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.bubbleBurstPoints = new THREE.Points(geo, mat);
    this.bubbleBurstPoints.frustumCulled = false;
    this.bubbleBurstPoints.visible = false;
    this.bubbleBurstPoints.renderOrder = 6;
    this.scene.add(this.bubbleBurstPoints);
  }

  private triggerBubbleBurst(serId: string): void {
    const bundle = this.nodeBundles.get(serId);
    if (!bundle || !bundle.group.visible) return;
    // Avoid double-restarting within the first 120 ms of an already triggered touch
    if (bundle.burstAge >= 0 && bundle.burstAge < 0.12) return;
    bundle.burstAge = 0;
    bundle.burstPopped = false;
  }

  private spawnBubbleBurstParticles(bundle: NodeMeshBundle): void {
    const count = this.isCompactDevice ? 16 : 24;
    const origin = bundle.group.position;
    const baseRadius = 0.28 * bundle.ser.escala;
    this.tmpColor2.set(colorDeSer(bundle.ser));
    const goldenAngle = 2.3999632;

    for (let k = 0; k < count; k++) {
      const idx = this.burstCursor;
      this.burstCursor = (this.burstCursor + 1) % this.burstMaxParticles;

      const tY = 1 - ((k + 0.5) / count) * 2;
      const radXZ = Math.sqrt(Math.max(0, 1 - tY * tY));
      const theta = k * goldenAngle + (Math.random() - 0.5) * 0.45;
      const dx = Math.cos(theta) * radXZ;
      const dy = tY + (Math.random() - 0.5) * 0.22;
      const dz = Math.sin(theta) * radXZ;
      const invLen = 1 / Math.max(0.001, Math.hypot(dx, dy, dz));
      const nx = dx * invLen;
      const ny = dy * invLen;
      const nz = dz * invLen;

      this.burstActive[idx] = 1;
      this.burstPositions[idx * 3] = origin.x + nx * baseRadius;
      this.burstPositions[idx * 3 + 1] = origin.y + ny * baseRadius;
      this.burstPositions[idx * 3 + 2] = origin.z + nz * baseRadius;

      const speed = (1.05 + Math.random() * 1.15) * (0.85 + bundle.ser.escala * 0.22);
      this.burstVel[idx * 3] = nx * speed;
      this.burstVel[idx * 3 + 1] = ny * speed;
      this.burstVel[idx * 3 + 2] = nz * speed;

      const tint = 0.78 + Math.random() * 0.22;
      this.burstBaseColors[idx * 3] = Math.min(1, this.tmpColor2.r * tint + 0.14);
      this.burstBaseColors[idx * 3 + 1] = Math.min(1, this.tmpColor2.g * tint + 0.14);
      this.burstBaseColors[idx * 3 + 2] = Math.min(1, this.tmpColor2.b * tint + 0.14);
      this.burstColors[idx * 3] = this.burstBaseColors[idx * 3];
      this.burstColors[idx * 3 + 1] = this.burstBaseColors[idx * 3 + 1];
      this.burstColors[idx * 3 + 2] = this.burstBaseColors[idx * 3 + 2];

      this.burstLife[idx] = 0;
      this.burstMax[idx] = 1.25 + Math.random() * 0.45;
    }
    this.bubbleBurstPoints.visible = true;
  }

  /** Crea o retira las líneas según las voces que suenan en Componer. */
  private actualizarRed(): void {
    const st = this.state;
    const deseadas = new Map<string, Omit<LineaRed, 'curva' | 'malla' | 'indices' | 'progreso' | 'opacidad' | 'semilla' | 'saliendo'> & { pa?: 'copa' | 'tronco' | 'raiz'; pb?: 'copa' | 'tronco' | 'raiz' }>();
    if (st.eyeMode) {
      const { relaciones, vecinos } = redDeComposicion(st.activeSoundingIds, st);
      for (const r of relaciones) {
        deseadas.set('r' + r.de + r.a + r.canal, {
          a: r.de,
          b: r.a,
          escucha: true,
          pa: r.de === 'yarumo' ? r.punto : undefined,
          pb: r.a === 'yarumo' ? r.punto : undefined,
          color: colorDeSer(SER_MAP[r.de === 'yarumo' ? r.a : r.de]),
        });
      }
      for (const [a, b] of vecinos) {
        deseadas.set('v' + [a, b].sort().join('|'), { a, b, escucha: false, color: colorDeSer(SER_MAP[a]) });
      }
    }
    for (const [k, o] of this.lineasRed) o.saliendo = !deseadas.has(k);
    for (const [k, d] of deseadas) {
      if (this.lineasRed.has(k)) continue;
      const A = this.resolveEndpoint(d.a, d.pa);
      const B = this.resolveEndpoint(d.b, d.pb);
      const m = A.clone().lerp(B, 0.5);
      const f = A.distanceTo(B);
      if (d.escucha) {
        m.y += f * 0.12;
      } else {
        m.x += (A.z - B.z) * 0.12;
        m.z += (B.x - A.x) * 0.12;
        m.y += f * 0.16;
      }
      const curva = new THREE.QuadraticBezierCurve3(A, m, B);
      const geo = new THREE.TubeGeometry(curva, 40, d.escucha ? 0.026 : 0.011, 6, false);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(d.color),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const malla = new THREE.Mesh(geo, mat);
      malla.renderOrder = 3;
      malla.frustumCulled = false;
      geo.setDrawRange(0, 0);
      this.scene.add(malla);
      this.lineasRed.set(k, {
        a: d.a,
        b: d.b,
        escucha: d.escucha,
        color: d.color,
        curva,
        malla,
        indices: geo.index ? geo.index.count : 0,
        progreso: 0,
        opacidad: 0,
        semilla: Math.random(),
        saliendo: false,
      });
    }
  }

  /** Dibuja las líneas poco a poco y hace viajar partículas por ellas. */
  private animarRed(dt: number, t: number): void {
    if (!this.lineasRed.size && !this.particulasRed) return;
    if (!this.particulasRed) {
      this.posParticulas = new Float32Array(MAX_PARTICULAS_RED * 3).fill(9999);
      this.colParticulas = new Float32Array(MAX_PARTICULAS_RED * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(this.posParticulas, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(this.colParticulas, 3));
      this.particulasRed = new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          size: 0.2,
          map: this.glowTex,
          vertexColors: true,
          transparent: true,
          opacity: 1,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      this.particulasRed.frustumCulled = false;
      this.scene.add(this.particulasRed);
    }
    const pos = this.posParticulas!;
    const col = this.colParticulas!;
    const ahora = performance.now();
    const quieto = this.state.reducedMotion;
    let i = 0;
    pos.fill(9999);
    for (const [k, o] of this.lineasRed) {
      o.progreso = Math.min(1, o.progreso + dt * (quieto ? 9 : 1.1));
      const suena =
        (this.soundingUntil.get(o.a) ?? 0) > ahora || (this.soundingUntil.get(o.b) ?? 0) > ahora;
      const meta = o.saliendo ? 0 : o.escucha ? (suena ? 0.95 : 0.5) : suena ? 0.5 : 0.24;
      o.opacidad += (meta - o.opacidad) * Math.min(1, dt * 5);
      o.malla.material.opacity = o.opacidad;
      const e = 1 - Math.pow(1 - o.progreso, 3);
      o.malla.geometry.setDrawRange(0, Math.floor((o.indices * e) / 36) * 36);
      if (o.saliendo && o.opacidad < 0.012) {
        this.scene.remove(o.malla);
        o.malla.geometry.dispose();
        o.malla.material.dispose();
        this.lineasRed.delete(k);
        continue;
      }
      if (!quieto && !o.saliendo && o.progreso >= 1) {
        for (let j = 0; j < (o.escucha ? 2 : 1) && i < MAX_PARTICULAS_RED; j++) {
          const u = (t * (o.escucha ? 0.22 : 0.13) + o.semilla + j * 0.5) % 1;
          o.curva.getPoint(u, this.tmpVecRed);
          pos[i * 3] = this.tmpVecRed.x;
          pos[i * 3 + 1] = this.tmpVecRed.y;
          pos[i * 3 + 2] = this.tmpVecRed.z;
          this.tmpColorRed.set(o.color);
          const brillo = (suena ? 1 : 0.5) * Math.sin(u * Math.PI);
          col[i * 3] = this.tmpColorRed.r * brillo;
          col[i * 3 + 1] = this.tmpColorRed.g * brillo;
          col[i * 3 + 2] = this.tmpColorRed.b * brillo;
          i++;
        }
      }
    }
    this.particulasRed.geometry.attributes.position.needsUpdate = true;
    this.particulasRed.geometry.attributes.color.needsUpdate = true;
  }

  private updateBubbleBurstParticles(dt: number, elapsed: number): void {
    const n = this.burstMaxParticles;
    const drag = Math.exp(-2.15 * dt);
    let anyActive = false;

    for (let i = 0; i < n; i++) {
      if (this.burstActive[i] === 0) continue;
      this.burstLife[i] += dt;
      const k = this.burstLife[i] / this.burstMax[i];
      if (k >= 1) {
        this.burstActive[i] = 0;
        this.burstPositions[i * 3] = 9999;
        this.burstPositions[i * 3 + 1] = 9999;
        this.burstPositions[i * 3 + 2] = 9999;
        this.burstColors[i * 3] = 0;
        this.burstColors[i * 3 + 1] = 0;
        this.burstColors[i * 3 + 2] = 0;
        continue;
      }

      anyActive = true;
      const i3 = i * 3;
      this.burstVel[i3] *= drag;
      this.burstVel[i3 + 1] *= drag;
      this.burstVel[i3 + 2] *= drag;

      const swirl = Math.sin(elapsed * 3.1 + i * 1.37) * 0.14 * dt;
      this.burstPositions[i3] += this.burstVel[i3] * dt + swirl;
      this.burstPositions[i3 + 1] += this.burstVel[i3 + 1] * dt + 0.08 * dt;
      this.burstPositions[i3 + 2] += this.burstVel[i3 + 2] * dt - swirl;

      const fade = (1 - k) * (1 - k * 0.45);
      this.burstColors[i3] = this.burstBaseColors[i3] * fade;
      this.burstColors[i3 + 1] = this.burstBaseColors[i3 + 1] * fade;
      this.burstColors[i3 + 2] = this.burstBaseColors[i3 + 2] * fade;
    }

    this.bubbleBurstPoints.visible = anyActive;
    if (anyActive) {
      (this.bubbleBurstPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.bubbleBurstPoints.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private resolveEndpoint(serId: string, punto?: 'copa' | 'tronco' | 'raiz'): THREE.Vector3 {
    if (serId === 'yarumo' && punto && PUNTOS_YARUMO_3D[punto]) {
      const p = PUNTOS_YARUMO_3D[punto];
      return new THREE.Vector3(p[0], p[1], p[2]);
    }
    const s = SER_MAP[serId];
    if (!s) return new THREE.Vector3(0, 1, 0);
    return new THREE.Vector3(s.pos3d[0], s.pos3d[1], s.pos3d[2]);
  }

  private seedParticleWaveLaunch(idx: number, track: FlowTrack): void {
    const wfRad = this.waveSystem.getWaveFrontRadius(track.rel.de);
    const maxLaunch = Math.max(0.36, Math.min(1.85, track.length * 0.45));
    this.flowParticleSpawnRad[idx] =
      wfRad > 0.05 ? Math.min(wfRad, maxLaunch) : 0.28 + Math.random() * 0.28;

    // Dirección 3D sobre la onda expansiva del ser emisor, ligeramente orientada al destino
    const rx = (Math.random() - 0.5) * 2;
    const ry = (Math.random() - 0.5) * 2;
    const rz = (Math.random() - 0.5) * 2;
    const dx = track.dirX * 0.55 + rx * 0.7;
    const dy = track.dirY * 0.55 + ry * 0.7;
    const dz = track.dirZ * 0.55 + rz * 0.7;
    const inv = 1 / Math.max(0.001, Math.hypot(dx, dy, dz));
    const i3 = idx * 3;
    this.flowParticleLaunchDir[i3] = dx * inv;
    this.flowParticleLaunchDir[i3 + 1] = dy * inv;
    this.flowParticleLaunchDir[i3 + 2] = dz * inv;

    // Desvío 3D propio y suave por cada viaje para romper la rigidez de la curva base
    const driftMag = Math.min(1.25, Math.max(0.42, track.length * 0.17)) * (0.5 + Math.random() * 0.8);
    const ux = (Math.random() - 0.5) * 2;
    const uy = (Math.random() - 0.5) * 2;
    const uz = (Math.random() - 0.5) * 2;
    // Proyecta parcialmente perpendicular al vector de relación para abrir volumen 3D
    const dot = ux * track.dirX + uy * track.dirY + uz * track.dirZ;
    const px = ux - track.dirX * dot * 0.78;
    const py = uy - track.dirY * dot * 0.78;
    const pz = uz - track.dirZ * dot * 0.78;
    const pInv = 1 / Math.max(0.001, Math.hypot(px, py, pz));
    this.flowParticleDrift[i3] = px * pInv * driftMag;
    this.flowParticleDrift[i3 + 1] = py * pInv * driftMag;
    this.flowParticleDrift[i3 + 2] = pz * pInv * driftMag;
  }

  private buildAcousticFlows(): void {
    const particlesPerTrack = this.isCompactDevice ? 2 : 3;

    for (const rel of RELACIONES) {
      const pA = this.resolveEndpoint(rel.de, rel.de === 'yarumo' ? rel.punto : undefined);
      const pB = this.resolveEndpoint(rel.a, rel.a === 'yarumo' ? rel.punto : undefined);
      const mid = pA.clone().lerp(pB, 0.5);
      const dist = pA.distanceTo(pB);
      const arch = Math.min(1.6, dist * 0.24 + 0.25);
      mid.y += rel.canal === 'suelo' || rel.canal === 'agua' ? -arch * 0.35 : arch * 0.55;
      mid.x += (pA.z - pB.z) * 0.08;

      const invDist = 1 / Math.max(0.001, dist);
      const dirX = (pB.x - pA.x) * invDist;
      const dirY = (pB.y - pA.y) * invDist;
      const dirZ = (pB.z - pA.z) * invDist;

      const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
      const col = new THREE.Color(CANALES[rel.canal]?.c ?? '#54b67f');
      const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(22));
      const lineMat = new THREE.LineBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      this.scene.add(line);

      this.flowTracks.push({
        rel,
        curve,
        line,
        lineMat,
        color: col,
        length: dist,
        dirX,
        dirY,
        dirZ,
        connected: false,
        visible: true,
      });
    }

    this.flowParticleCount = this.flowTracks.length * particlesPerTrack;
    this.flowParticlePositions = new Float32Array(this.flowParticleCount * 3);
    this.flowParticleColors = new Float32Array(this.flowParticleCount * 3);
    this.flowParticleProgress = new Float32Array(this.flowParticleCount);
    this.flowParticleTrackIdx = new Int16Array(this.flowParticleCount);
    this.flowParticleSeed = new Float32Array(this.flowParticleCount);
    this.flowParticleLatAmp = new Float32Array(this.flowParticleCount);
    this.flowParticleSpawnRad = new Float32Array(this.flowParticleCount);
    this.flowParticleLaunchDir = new Float32Array(this.flowParticleCount * 3);
    this.flowParticleDrift = new Float32Array(this.flowParticleCount * 3);

    let idx = 0;
    for (let tIdx = 0; tIdx < this.flowTracks.length; tIdx++) {
      const track = this.flowTracks[tIdx];
      const baseWander = Math.min(0.78, Math.max(0.3, track.length * 0.115));
      for (let k = 0; k < particlesPerTrack; k++) {
        this.flowParticleTrackIdx[idx] = tIdx;
        this.flowParticleProgress[idx] = (k / particlesPerTrack + tIdx * 0.07) % 1;
        this.flowParticleSeed[idx] = Math.random() * Math.PI * 20;
        this.flowParticleLatAmp[idx] = baseWander * (0.72 + Math.random() * 0.7);
        this.seedParticleWaveLaunch(idx, track);
        idx++;
      }
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.flowParticlePositions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(this.flowParticleColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.041,
      map: this.glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.flowParticles = new THREE.Points(pGeo, pMat);
    this.flowParticles.frustumCulled = false;
    this.scene.add(this.flowParticles);
  }

  private hideStageImmediate(stageIdx: number): void {
    const form = this.stageForms[stageIdx];
    form.group.visible = false;
    form.interiorGroup.visible = false;
    form.interiorUniforms.uOpacity.value = 0;
    this.stageLidarPoints[stageIdx].visible = false;
    this.stageLidarOpacities[stageIdx].value = 0;
    this.stageAntStreams[stageIdx].points.visible = false;
  }

  private applyStageVisuals(
    stageIdx: number,
    weight: number,
    scaleXZ: number,
    scaleY: number,
    barkOpacity: number,
    lidarOpacity: number,
    antBaseOpacity: number
  ): void {
    const form = this.stageForms[stageIdx];
    form.group.visible = weight > 0.005;
    if (!form.group.visible) return;

    form.group.scale.set(scaleXZ, scaleY, scaleXZ);
    form.group.rotation.z = form.tiltZ;

    const effBark = barkOpacity * weight;
    for (const mat of form.barkMaterials) {
      mat.opacity = effBark;
      mat.depthWrite = effBark > 0.58;
    }

    // Oculta el callo/corte de poda en la bifurcación al estar dentro del tallo para abrir paso hacia ambos ejes
    const showJunction = this.insideMix < 0.22;
    for (const jm of form.junctionMeshes) {
      jm.visible = showJunction;
    }

    // Cavidad interior translúcida con anillos nodales y vibraciones de la madera
    const effInterior = this.insideMix * weight;
    form.interiorGroup.visible = effInterior > 0.008;
    if (form.interiorGroup.visible) {
      form.interiorUniforms.uOpacity.value = effInterior;
      form.interiorUniforms.uTime.value = this.elapsed;
      form.interiorUniforms.uVibration.value = this.insideWoodVibration;
      form.interiorUniforms.uVibColor.value.copy(this.insideWoodVibColor);
    }

    // En capa LiDAR la copa (hojas, flores y frutos) mantiene exactamente la misma opacidad y aspecto que en la capa orgánica
    for (const fm of form.foliageMaterials) {
      const eff = fm.baseOpacity * weight;
      fm.mat.opacity = eff;
      fm.mat.depthWrite = eff > 0.55;
      if (fm.mat.map) {
        fm.mat.emissiveIntensity = 0.26;
      }
    }

    const effLidar = lidarOpacity * weight;
    this.stageLidarOpacities[stageIdx].value = effLidar;
    this.stageLidarPoints[stageIdx].visible = effLidar > 0.01;

    const antStream = this.stageAntStreams[stageIdx];
    const effAnt = antBaseOpacity * weight;
    antStream.mat.opacity = effAnt;
    antStream.points.visible = effAnt > 0.02;
  }

  private updateStageAnts(stageIdx: number, dt: number, energy: number): void {
    const form = this.stageForms[stageIdx];
    const stream = this.stageAntStreams[stageIdx];
    if (!stream.points.visible) return;

    const axes = form.axes;
    const speed = 0.09 + energy * 0.1;
    const step = dt * speed;
    const posAttr = stream.points.geometry.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < stream.count; i++) {
      const u = (stream.offsets[i] + step * (0.75 + (i % 5) * 0.12)) % 1;
      stream.offsets[i] = u;
      const axis = axes.length > 1 ? axes[stream.axisChoice[i]] : axes[0];
      const rad = samplePrebakedAxis(axis, u, this.tmpVec) * 0.45;
      const ang = stream.phases[i] + u * 8.5;
      stream.positions[i * 3] = this.tmpVec.x + Math.cos(ang) * rad;
      stream.positions[i * 3 + 1] = this.tmpVec.y;
      stream.positions[i * 3 + 2] = this.tmpVec.z + Math.sin(ang) * rad;
    }
    posAttr.needsUpdate = true;
  }

  public updateState(next: SceneVisualState): void {
    const prevSel = this.state.selectedId;
    const prevStage = getEtapaEfectiva(this.state);
    const prevSoundEnabled = this.state.soundEnabled;
    const prevEyeMode = this.state.eyeMode;

    this.state = { ...next };

    this.activeSoundingSet.clear();
    for (let i = 0; i < next.activeSoundingIds.length; i++) {
      this.activeSoundingSet.add(next.activeSoundingIds[i]);
    }

    // Clear stale soundingUntil on mode change, deselection, switching being, or mute
    if (prevEyeMode !== next.eyeMode || !next.selectedId) {
      this.soundingUntil.clear();
    } else if (prevSel && prevSel !== next.selectedId) {
      this.soundingUntil.delete(prevSel);
    }
    if (prevSoundEnabled && !next.soundEnabled) {
      this.soundingUntil.clear();
    }

    const nextStage = getEtapaEfectiva(next);
    if (nextStage !== prevStage) {
      if (this.stageTransition) {
        this.hideStageImmediate(this.stageTransition.from);
        this.activeStage = this.stageTransition.to;
      }
      if (nextStage !== this.activeStage) {
        this.stageTransition = {
          from: this.activeStage,
          to: nextStage,
          progress: 0,
          duration: 0.55,
        };
      }
    }

    this.rainLines.visible = next.modo === 'anio' && next.temporada === 'lluvias';

    this.syncVisibilityAndTracks();
    this.actualizarRed();

    if (prevSel !== next.selectedId && next.selectedId && SER_MAP[next.selectedId]) {
      this.triggerBubbleBurst(next.selectedId);
      if (!next.eyeMode && performance.now() > this.manualFlightUntil) {
        this.focusBeing(next.selectedId);
      }
    }
  }

  public setIdleOrbit(active: boolean): void {
    this.idleOrbitActive = active;
  }

  public markBeingSounding(beingId: string, durationMs = 1200): void {
    if (!beingId) return;
    const bundle = this.nodeBundles.get(beingId);
    if (!bundle || !bundle.group.visible) return;
    const until = performance.now() + Math.max(450, Math.min(2200, durationMs));
    const prev = this.soundingUntil.get(beingId) ?? 0;
    if (until > prev) {
      this.soundingUntil.set(beingId, until);
    }
  }

  public triggerAcousticPulse(hexColor: string, beingId?: string, durationMs = 1500): void {
    this.tapRippleMat.color.set(hexColor);
    this.tapRippleProgress = 0;
    if (beingId) {
      this.markBeingSounding(beingId, durationMs);
      this.triggerBubbleBurst(beingId);
      const bundle = this.nodeBundles.get(beingId);
      if (bundle && bundle.group.visible) {
        const liveEnergy = this.callbacks.getAudioEnergy();
        this.waveSystem.emitVoiceWave(
          beingId,
          bundle.group.position,
          colorDeSer(bundle.ser),
          Math.max(0.18, Math.min(0.7, liveEnergy > 0.02 ? liveEnergy : 0.34))
        );
      }
    }
  }

  public flyToView(vistaId: VistaId): void {
    if (vistaId === 'interior') {
      this.enterInsideTrunk();
      return;
    }
    const preset = VISTAS.find((v) => v.id === vistaId);
    if (!preset) return;
    this.flyToCustom(preset.position, preset.target);
  }

  public flyToCustom(position: [number, number, number], target: [number, number, number]): void {
    if (this.insideTrunkActive) {
      this.exitInsideTrunk();
    }
    this.flyCamPos.set(position[0], position[1], position[2]);
    this.flyTarget.set(target[0], target[1], target[2]);
    this.isFlying = true;
    this.idleOrbitActive = false;
    this.manualFlightUntil = performance.now() + 900;
  }

  public focusBeing(serId: string): void {
    // Al explorar dentro del tronco, elegir un ser para escuchar su canal no saca la cámara de la cavidad
    if (this.insideTrunkActive) return;
    const ser = SER_MAP[serId];
    if (!ser) return;
    const p = new THREE.Vector3(...ser.pos3d);
    const radial = new THREE.Vector3(p.x, 0, p.z);
    if (radial.lengthSq() < 0.25) {
      radial.set(0.35, 0, 1).normalize();
    } else {
      radial.normalize();
    }
    this.flyTarget.copy(p);
    this.flyCamPos.copy(p).addScaledVector(radial, 4.4);
    this.flyCamPos.y = THREE.MathUtils.clamp(p.y + 1.15, -2.2, 10.6);
    this.isFlying = true;
    this.idleOrbitActive = false;
  }

  private enterInsideTrunk(): void {
    this.insideTrunkActive = true;
    this.insideEntering = true;
    this.insideEntryProgress = 0;
    this.insideEntryStartPos.copy(this.camera.position);
    this.camera.getWorldDirection(this.insideEntryStartDir);

    this.insideU = 0.035;
    this.insideTargetU = 0.035;
    this.insideYaw = 0;
    this.insideTargetYaw = 0;
    this.insidePitch = 1.04;
    this.insideTargetPitch = 1.04;
    this.insideDragActive = false;
    this.insideActiveTouches.clear();

    this.controls.enabled = false;
    this.isFlying = false;
    this.idleOrbitActive = false;
    this.manualFlightUntil = performance.now() + 1200;
    this.callbacks.onInsideAxisChange?.(this.insideAxis);
  }

  private exitInsideTrunk(): void {
    this.insideTrunkActive = false;
    this.insideEntering = false;
    this.insideDragActive = false;
    this.insideActiveTouches.clear();
    // Alinea controls.target con la mirada actual para que la salida sea completamente continua y sin saltos
    this.camera.getWorldDirection(this.insideDir);
    this.controls.target.copy(this.camera.position).addScaledVector(this.insideDir, 2.2);
    this.controls.enabled = true;
  }

  public setInsideTrunkAxis(axis: 0 | 1): void {
    const form = this.stageForms[this.stageMorph.activeStage] ?? this.stageForms[2];
    const resolved: 0 | 1 = form.axes.length > 1 ? axis : 0;
    this.insideAxis = resolved;
    if (this.insideTrunkActive && this.insideTargetU < 0.16) {
      this.insideTargetU = 0.22;
    }
    this.callbacks.onInsideAxisChange?.(resolved);
  }

  private maybeSteerAxisAtReiteration(prevU: number, nextU: number): void {
    const form = this.stageForms[this.stageMorph.activeStage] ?? this.stageForms[2];
    if (form.axes.length < 2) return;
    // Al subir cruzando la zona de reiteración, sigue el eje hacia el que apunta la mirada (izquierda = Eje A, derecha = Eje B)
    if (nextU > prevU && prevU <= 0.17 && nextU >= 0.1) {
      const lookX = Math.sin(this.insideTargetYaw);
      if (lookX < -0.14 && this.insideAxis !== 0) {
        this.insideAxis = 0;
        this.callbacks.onInsideAxisChange?.(0);
      } else if (lookX > 0.14 && this.insideAxis !== 1) {
        this.insideAxis = 1;
        this.callbacks.onInsideAxisChange?.(1);
      }
    }
  }

  private sampleInsideTrunkPosition(u: number, axisBlend: number, outPos: THREE.Vector3): number {
    const form = this.stageForms[this.stageMorph.activeStage] ?? this.stageForms[2];
    const axes = form.axes;
    const radA = samplePrebakedAxis(axes[0], u, this.insidePosA);
    let rad = radA;
    if (axes.length > 1) {
      const radB = samplePrebakedAxis(axes[1], u, this.insidePosB);
      this.insidePosA.lerp(this.insidePosB, axisBlend);
      rad = THREE.MathUtils.lerp(radA, radB, axisBlend);
    }
    const totalTiltZ = this.treeRoot.rotation.z + this.stageMorph.tiltZ;
    const cosT = Math.cos(totalTiltZ);
    const sinT = Math.sin(totalTiltZ);
    outPos.set(
      this.insidePosA.x * cosT - this.insidePosA.y * sinT,
      this.insidePosA.x * sinT + this.insidePosA.y * cosT,
      this.insidePosA.z
    );
    return rad;
  }

  private updateInteriorAnts(dt: number, elapsed: number, motionFactor: number): void {
    const show = this.insideMix > 0.01;
    this.interiorAntMesh.visible = show;
    if (!show) return;

    this.interiorAntMat.opacity = this.insideMix * 0.94;
    const form = this.stageForms[this.stageMorph.activeStage] ?? this.stageForms[2];
    const axes = form.axes;
    const totalTiltZ = this.treeRoot.rotation.z + this.stageMorph.tiltZ;
    const cosT = Math.cos(totalTiltZ);
    const sinT = Math.sin(totalTiltZ);
    const vibBoost = 1.0 + this.insideWoodVibration * 0.65;
    const n = this.interiorAntCount;

    for (let i = 0; i < n; i++) {
      let u = this.interiorAntU[i] + this.interiorAntSpeed[i] * dt * motionFactor * vibBoost;
      if (u > 0.94) u = 0.03;
      else if (u < 0.03) u = 0.94;
      this.interiorAntU[i] = u;

      const axis = axes.length > 1 ? axes[this.interiorAntAxis[i]] : axes[0];
      const rad = samplePrebakedAxis(axis, u, this.insideAntPos) * 0.85;
      const uAhead = this.interiorAntSpeed[i] >= 0 ? Math.min(0.99, u + 0.012) : Math.max(0.01, u - 0.012);
      samplePrebakedAxis(axis, uAhead, this.insideAntNext);

      this.insideAntTan.subVectors(this.insideAntNext, this.insideAntPos);
      if (this.insideAntTan.lengthSq() < 1e-6) {
        this.insideAntTan.set(0, this.interiorAntSpeed[i] >= 0 ? 1 : -1, 0);
      } else {
        this.insideAntTan.normalize();
      }

      if (Math.abs(this.insideAntTan.dot(this.upAxis)) > 0.92) {
        this.insideAntSide.set(1, 0, 0).cross(this.insideAntTan).normalize();
      } else {
        this.insideAntSide.copy(this.upAxis).cross(this.insideAntTan).normalize();
      }
      this.insideAntSide2.copy(this.insideAntTan).cross(this.insideAntSide).normalize();

      const ph = this.interiorAntPhase[i];
      const ang = this.interiorAntAngle[i] + Math.sin(elapsed * 1.4 + ph) * 0.22 + u * 2.4;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);

      const lx = this.insideAntPos.x + (this.insideAntSide.x * cosA + this.insideAntSide2.x * sinA) * rad;
      const ly = this.insideAntPos.y + (this.insideAntSide.y * cosA + this.insideAntSide2.y * sinA) * rad;
      const lz = this.insideAntPos.z + (this.insideAntSide.z * cosA + this.insideAntSide2.z * sinA) * rad;

      this.insideAntPos.set(lx * cosT - ly * sinT, lx * sinT + ly * cosT, lz);
      this.insideAntQuat.setFromUnitVectors(this.upAxis, this.insideAntTan);
      const sc = 0.85 + (i % 4) * 0.13;
      this.insideAntScale.set(sc, sc, sc * 0.72);
      this.insideAntMat4.compose(this.insideAntPos, this.insideAntQuat, this.insideAntScale);
      this.interiorAntMesh.setMatrixAt(i, this.insideAntMat4);
    }
    this.interiorAntMesh.instanceMatrix.needsUpdate = true;
  }

  private syncVisibilityAndTracks(): void {
    const linked = new Set<string>([this.state.selectedId]);

    for (const track of this.flowTracks) {
      const vis = esRelacionVisible(track.rel, this.state);
      const connected =
        vis &&
        this.state.selectedId.length > 0 &&
        (track.rel.de === this.state.selectedId || track.rel.a === this.state.selectedId);
      track.visible = vis;
      track.connected = connected;
      track.line.visible = vis;
      track.lineMat.opacity = connected ? 0.56 : 0.12;
      if (connected) {
        linked.add(track.rel.de);
        linked.add(track.rel.a);
      }
    }

    for (const [id, bundle] of this.nodeBundles) {
      const vis = esSerVisible(bundle.ser, this.state);
      const isSel = id === this.state.selectedId;
      // Hide immediately whenever filtered out (never leave stale selected nodes floating)
      bundle.group.visible = vis;

      if (!vis) {
        bundle.morph = 0;
        bundle.silhouette.visible = false;
        bundle.silhouetteMat.opacity = 0;
        this.soundingUntil.delete(id);
        continue;
      }

      const active = esSerActivo(bundle.ser, this.state);
      const inTime = esSerEnTiempoActual(bundle.ser, this.state);
      const inGroup = estaEnGrupo(bundle.ser, this.state);
      const fullPresence = active && inTime && inGroup;
      const isLinked = linked.has(id);

      const opacity = isSel ? 0.98 : fullPresence ? (isLinked ? 0.94 : 0.78) : 0.26;
      const emissiveInt = isSel ? 0.85 : fullPresence ? (isLinked ? 0.56 : 0.38) : 0.14;
      const haloOp = isSel ? 0.68 : fullPresence ? (isLinked ? 0.45 : 0.28) : 0.1;

      bundle.baseOpacity = opacity;
      bundle.baseEmissive = emissiveInt;
      bundle.baseHaloOpacity = haloOp;
    }

    // Emit label metadata once per state/filter change (not every frame)
    this.emitLabelMetadata();
    this.projectLabelPositions();
  }

  private getCurrentMood(): MoodPalette {
    if (this.state.modo === 'dia') {
      return MOODS[this.state.momento] ?? MOODS.dia;
    }
    if (this.state.modo === 'anio') {
      return MOODS[this.state.temporada] ?? MOODS.lluvias;
    }
    return MOODS.vida;
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.projectLabelPositions();
  }

  private updatePointerFromEvent(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  }

  private handleWheel(e: WheelEvent): void {
    if (!this.insideTrunkActive) return;
    e.preventDefault();
    if (this.insideEntering && this.insideEntryProgress > 0.25) {
      this.insideEntering = false;
    }
    const prevU = this.insideTargetU;
    // Rueda hacia arriba sube por el interior del tallo; hacia abajo desciende hacia la base
    const delta = -Math.sign(e.deltaY) * Math.min(0.065, Math.abs(e.deltaY) * 0.00048);
    this.insideTargetU = THREE.MathUtils.clamp(prevU + delta, 0.02, 0.9);
    this.maybeSteerAxisAtReiteration(prevU, this.insideTargetU);
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.insideTrunkActive) {
      if (this.insideActiveTouches.has(e.pointerId)) {
        const prev = this.insideActiveTouches.get(e.pointerId)!;
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        prev.x = e.clientX;
        prev.y = e.clientY;

        if (this.insideActiveTouches.size >= 2) {
          const pts = Array.from(this.insideActiveTouches.values());
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          if (this.insideLastPinchDist > 0) {
            const prevU = this.insideTargetU;
            const pinchDelta = (dist - this.insideLastPinchDist) * 0.0018;
            this.insideTargetU = THREE.MathUtils.clamp(prevU + pinchDelta, 0.02, 0.9);
            this.maybeSteerAxisAtReiteration(prevU, this.insideTargetU);
          }
          this.insideLastPinchDist = dist;
          this.insideTargetPitch = THREE.MathUtils.clamp(this.insideTargetPitch + dy * 0.004, -1.32, 1.42);
          return;
        }

        if (this.insideDragActive && e.pointerId === this.insideDragPointerId) {
          if (this.insideEntering && this.insideEntryProgress > 0.2) {
            this.insideEntering = false;
          }
          this.insideTargetYaw -= dx * 0.0068;
          if (this.insideDragMode === 'pitch' || e.shiftKey) {
            this.insideTargetPitch = THREE.MathUtils.clamp(this.insideTargetPitch + dy * 0.0058, -1.32, 1.42);
          } else {
            const prevU = this.insideTargetU;
            const nextU = THREE.MathUtils.clamp(prevU + dy * 0.00155, 0.02, 0.9);
            this.insideTargetU = nextU;
            this.maybeSteerAxisAtReiteration(prevU, nextU);
            // Permite inclinar suavemente la mirada vertical en los extremos o al recorrer el tallo
            const atEdge = (nextU <= 0.021 && dy < 0) || (nextU >= 0.899 && dy > 0);
            this.insideTargetPitch = THREE.MathUtils.clamp(
              this.insideTargetPitch + dy * (atEdge ? 0.0052 : 0.0016),
              -1.28,
              1.4
            );
          }
          this.insideLastPointer.x = e.clientX;
          this.insideLastPointer.y = e.clientY;
        }
        return;
      }
    }

    // Skip hover raycasting while orbiting/dragging for zero input lag
    if (e.buttons !== 0) return;
    this.updatePointerFromEvent(e);
    this.hoverDirty = true;
  }

  private updateHoverPick(): void {
    if (!this.hoverDirty) return;
    this.hoverDirty = false;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickableMeshes, false);
    let nextHover: string | null = null;
    for (const h of hits) {
      const serId = h.object.userData.serId as string | undefined;
      if (serId && this.nodeBundles.get(serId)?.group.visible) {
        nextHover = serId;
        break;
      }
    }
    if (nextHover !== this.hoveredId) {
      this.hoveredId = nextHover;
      this.renderer.domElement.style.cursor = nextHover ? 'pointer' : 'grab';
      this.callbacks.onHoverSer(nextHover);
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    if (this.insideTrunkActive) {
      this.insideActiveTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.insideActiveTouches.size === 1) {
        this.insideDragActive = true;
        this.insideDragPointerId = e.pointerId;
        this.insideDragMode = e.button === 2 || e.shiftKey ? 'pitch' : 'look_climb';
        this.insideLastPointer = { x: e.clientX, y: e.clientY };
        this.insideLastPinchDist = 0;
        this.renderer.domElement.style.cursor = 'grabbing';
        try {
          this.renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture failure on synthetic pointers
        }
      } else if (this.insideActiveTouches.size >= 2) {
        const pts = Array.from(this.insideActiveTouches.values());
        this.insideLastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    }
  }

  private handlePointerCancel(e: PointerEvent): void {
    this.insideActiveTouches.delete(e.pointerId);
    if (e.pointerId === this.insideDragPointerId) {
      this.insideDragActive = false;
      this.insideDragPointerId = -1;
      this.renderer.domElement.style.cursor = 'grab';
    }
    if (this.insideActiveTouches.size < 2) {
      this.insideLastPinchDist = 0;
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    this.insideActiveTouches.delete(e.pointerId);
    if (e.pointerId === this.insideDragPointerId) {
      this.insideDragActive = false;
      this.insideDragPointerId = -1;
      this.renderer.domElement.style.cursor = 'grab';
      try {
        if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
          this.renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore capture release errors
      }
    }
    if (this.insideActiveTouches.size < 2) {
      this.insideLastPinchDist = 0;
    }

    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return;

    this.updatePointerFromEvent(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const nodeHits = this.raycaster.intersectObjects(this.pickableMeshes, false);
    for (const h of nodeHits) {
      const serId = h.object.userData.serId as string | undefined;
      if (serId && this.nodeBundles.get(serId)?.group.visible) {
        this.triggerBubbleBurst(serId);
        this.callbacks.onSelectSer(serId);
        return;
      }
    }

    if (!this.insideTrunkActive) {
      const barkHits = this.raycaster.intersectObjects(this.barkMeshes, false);
      const visibleBarkHit = barkHits.find((h) => {
        let cur: THREE.Object3D | null = h.object;
        while (cur) {
          if (!cur.visible) return false;
          cur = cur.parent;
        }
        return true;
      });
      if (visibleBarkHit) {
        const hitPt = visibleBarkHit.point;
        this.tapRippleMesh.position.set(hitPt.x, THREE.MathUtils.clamp(hitPt.y, 0.3, 6.8), hitPt.z);
        this.triggerAcousticPulse('#e0537d', 'yarumo', 1950);
        this.callbacks.onTrunkTap();
        return;
      }

      // Empty canvas tap/click deselects cleanly so silhouettes & waves dissolve immediately
      if (this.state.selectedId) {
        this.callbacks.onSelectSer('');
      }
    }
  }

  private startLoop(): void {
    this.stopLoop();
    this.lastTime = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.animateFrame(dt);
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private animateFrame(dt: number): void {
    const motionFactor = this.state.reducedMotion ? 0.2 : 1.0;
    this.elapsed += dt;
    const t = this.elapsed;
    const energy = this.callbacks.getAudioEnergy();

    this.updateHoverPick();

    // 1. Frame-rate-independent camera flight, inside-trunk navigation & totem idle orbit
    this.insideMix = THREE.MathUtils.damp(this.insideMix, this.insideTrunkActive ? 1.0 : 0.0, 4.4, dt);
    const targetFov = THREE.MathUtils.lerp(44, 58, this.insideMix);
    const targetNear = THREE.MathUtils.lerp(0.15, 0.015, this.insideMix);
    if (
      Math.abs(this.camera.fov - targetFov) > 0.02 ||
      Math.abs(this.camera.near - targetNear) > 0.0005
    ) {
      this.camera.fov = targetFov;
      this.camera.near = targetNear;
      this.camera.updateProjectionMatrix();
    }

    if (this.insideTrunkActive) {
      this.insideU = THREE.MathUtils.damp(this.insideU, this.insideTargetU, 7.5, dt);
      this.insideYaw = THREE.MathUtils.damp(this.insideYaw, this.insideTargetYaw, 9.5, dt);
      this.insidePitch = THREE.MathUtils.damp(this.insidePitch, this.insideTargetPitch, 9.5, dt);
      this.insideAxisBlend = THREE.MathUtils.damp(
        this.insideAxisBlend,
        this.insideAxis === 1 ? 1.0 : 0.0,
        5.5,
        dt
      );

      this.sampleInsideTrunkPosition(this.insideU, this.insideAxisBlend, this.insidePosFinal);

      const cosP = Math.cos(this.insidePitch);
      const sinP = Math.sin(this.insidePitch);
      this.insideDir.set(
        Math.sin(this.insideYaw) * cosP,
        sinP,
        -Math.cos(this.insideYaw) * cosP
      );

      if (this.insideEntering) {
        this.insideEntryProgress = Math.min(1, this.insideEntryProgress + dt / 1.15);
        const p = this.insideEntryProgress;
        const smooth = p * p * (3 - 2 * p);
        this.camera.position.lerpVectors(this.insideEntryStartPos, this.insidePosFinal, smooth);
        this.tmpVec.lerpVectors(this.insideEntryStartDir, this.insideDir, smooth).normalize();
        this.insideLookTarget.copy(this.camera.position).add(this.tmpVec);
        this.camera.lookAt(this.insideLookTarget);
        if (p >= 1) {
          this.insideEntering = false;
        }
      } else {
        this.camera.position.copy(this.insidePosFinal);
        this.insideLookTarget.copy(this.insidePosFinal).add(this.insideDir);
        this.camera.lookAt(this.insideLookTarget);
      }
      this.controls.target.copy(this.insideLookTarget);
    } else {
      if (this.isFlying) {
        const posFactor = 1 - Math.exp(-6.2 * dt);
        const targetFactor = 1 - Math.exp(-6.8 * dt);
        this.camera.position.lerp(this.flyCamPos, posFactor);
        this.controls.target.lerp(this.flyTarget, targetFactor);
        if (
          this.camera.position.distanceToSquared(this.flyCamPos) < 0.015 &&
          this.controls.target.distanceToSquared(this.flyTarget) < 0.015
        ) {
          this.camera.position.copy(this.flyCamPos);
          this.controls.target.copy(this.flyTarget);
          this.isFlying = false;
        }
      } else if (this.idleOrbitActive && !this.state.reducedMotion) {
        const orbitAngle = dt * 0.11;
        const offsetX = this.camera.position.x - this.controls.target.x;
        const offsetZ = this.camera.position.z - this.controls.target.z;
        const cosA = Math.cos(orbitAngle);
        const sinA = Math.sin(orbitAngle);
        this.camera.position.x = this.controls.target.x + offsetX * cosA - offsetZ * sinA;
        this.camera.position.z = this.controls.target.z + offsetX * sinA + offsetZ * cosA;
      }
      this.controls.update();
    }

    // Luz suave que acompaña la mirada dentro de la cavidad hueca
    this.interiorLight.position.set(
      this.camera.position.x,
      this.camera.position.y + 0.16,
      this.camera.position.z
    );
    this.interiorLight.intensity = this.insideMix * (0.95 + this.insideWoodVibration * 0.45);

    // Sync 3D audio listener with live camera pose
    if (this.callbacks.onListenerUpdate) {
      this.camera.getWorldDirection(this.tmpForward);
      this.callbacks.onListenerUpdate(this.camera.position, this.tmpForward, this.camera.up);
    }

    // 2. Smooth atmospheric mood transition (frame-rate-independent)
    const mood = this.getCurrentMood();
    const lerpRate = 1 - Math.exp(-2.8 * dt);
    const bg = this.scene.background as THREE.Color;
    bg.lerp(mood.bg, lerpRate);
    this.skyUniforms.uZenith.value.lerp(mood.skyZenith, lerpRate);
    this.skyUniforms.uHorizon.value.lerp(mood.skyHorizon, lerpRate);
    this.skyUniforms.uNadir.value.lerp(mood.skyNadir, lerpRate);
    this.fog.color.copy(this.skyUniforms.uHorizon.value).lerp(this.skyUniforms.uZenith.value, 0.35);
    this.fog.density = THREE.MathUtils.damp(this.fog.density, mood.fogDensity, 2.8, dt);
    for (const dMat of this.distantTreeMats) {
      dMat.color.lerp(mood.distantTreeColor, lerpRate);
    }
    this.sunLight.color.lerp(mood.sunColor, lerpRate);
    this.sunLight.intensity = THREE.MathUtils.damp(this.sunLight.intensity, mood.sunIntensity, 2.8, dt);
    this.sunLight.position.lerp(mood.sunPos, 1 - Math.exp(-2.4 * dt));
    this.hemiLight.color.lerp(mood.hemiSky, lerpRate);
    this.hemiLight.groundColor.lerp(mood.hemiGround, lerpRate);
    this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, mood.hemiIntensity, 2.8, dt);
    this.rimLight.color.lerp(mood.rimColor, lerpRate);
    this.rimLight.intensity = THREE.MathUtils.damp(this.rimLight.intensity, mood.rimIntensity + energy * 0.55, 3.2, dt);

    // 3. Organic <-> LiDAR unified transition (+ translucidez exterior al entrar al tronco)
    const isLidar = this.state.capa === 'lidar';
    const trunkWaveTrans = this.waveSystem.getTrunkTransparencyFactor();
    const targetLidarMix = isLidar ? 1.0 : 0.0;
    this.currentLidarMix = THREE.MathUtils.damp(this.currentLidarMix, targetLidarMix, 4.2, dt);
    const lidarMix = this.currentLidarMix;

    const organicBarkOp = THREE.MathUtils.lerp(1.0, 0.52, trunkWaveTrans);
    const outsideBarkOp = THREE.MathUtils.lerp(organicBarkOp, 0.16, lidarMix);
    const targetBarkOp = THREE.MathUtils.lerp(outsideBarkOp, 0.12, this.insideMix);
    this.currentBarkOpacity = THREE.MathUtils.damp(this.currentBarkOpacity, targetBarkOp, 6.5, dt);

    const targetLidarOp = THREE.MathUtils.lerp(trunkWaveTrans * 0.14, 0.9, lidarMix);
    this.currentLidarOpacity = THREE.MathUtils.damp(this.currentLidarOpacity, targetLidarOp, 6.5, dt);
    this.lidarSharedTime.value = t;
    this.lidarSharedPulse.value = energy;
    this.lidarSharedMix.value = lidarMix;

    // Las hormigas internas de puntos se destacan al enfocar hormigas (dentro del tronco corren además las hormigas 3D)
    const antBaseOpacity = this.state.selectedId === 'hormigas' ? 0.82 : 0.0;

    // 4. Stage transition (zero geometry rebuild)
    this.treeRoot.rotation.z = Math.sin(t * 0.42) * 0.009 * motionFactor;

    if (this.stageTransition) {
      const tr = this.stageTransition;
      tr.progress = Math.min(1, tr.progress + dt / tr.duration);
      const eased = tr.progress * tr.progress * (3 - 2 * tr.progress);

      const fromWeight = 1 - eased;
      const toWeight = eased;

      const fromScaleY = THREE.MathUtils.lerp(0.8, 1.0, fromWeight);
      const fromScaleXZ = THREE.MathUtils.lerp(0.92, 1.0, fromWeight);
      const toScaleY = THREE.MathUtils.lerp(0.78, 1.0, toWeight);
      const toScaleXZ = THREE.MathUtils.lerp(0.88, 1.0, toWeight);

      this.applyStageVisuals(
        tr.from,
        fromWeight,
        fromScaleXZ,
        fromScaleY,
        this.currentBarkOpacity,
        this.currentLidarOpacity,
        antBaseOpacity
      );
      this.applyStageVisuals(
        tr.to,
        toWeight,
        toScaleXZ,
        toScaleY,
        this.currentBarkOpacity,
        this.currentLidarOpacity,
        antBaseOpacity
      );

      this.currentRootScale = THREE.MathUtils.lerp(
        this.stageForms[tr.from].rootScale,
        this.stageForms[tr.to].rootScale,
        eased
      );
      this.rootsGroup.scale.setScalar(this.currentRootScale);

      this.stageMorph.activeStage = eased >= 0.45 ? tr.to : tr.from;
      this.stageMorph.tiltZ = THREE.MathUtils.lerp(
        this.stageForms[tr.from].tiltZ,
        this.stageForms[tr.to].tiltZ,
        eased
      );

      this.updateStageAnts(tr.from, dt, energy);
      this.updateStageAnts(tr.to, dt, energy);

      if (tr.progress >= 1) {
        this.hideStageImmediate(tr.from);
        this.activeStage = tr.to;
        this.stageTransition = null;
        this.applyStageVisuals(
          this.activeStage,
          1.0,
          1.0,
          1.0,
          this.currentBarkOpacity,
          this.currentLidarOpacity,
          antBaseOpacity
        );
        this.currentRootScale = this.stageForms[this.activeStage].rootScale;
        this.rootsGroup.scale.setScalar(this.currentRootScale);
        this.stageMorph.activeStage = this.activeStage;
        this.stageMorph.tiltZ = this.stageForms[this.activeStage].tiltZ;
      }
    } else {
      this.applyStageVisuals(
        this.activeStage,
        1.0,
        1.0,
        1.0,
        this.currentBarkOpacity,
        this.currentLidarOpacity,
        antBaseOpacity
      );
      this.stageMorph.activeStage = this.activeStage;
      this.stageMorph.tiltZ = this.stageForms[this.activeStage].tiltZ;
      this.updateStageAnts(this.activeStage, dt, energy);
    }

    // Roots, mushrooms & mycelium LiDAR blending
    this.primaryRootMat.opacity = THREE.MathUtils.lerp(0.96, 0.14, lidarMix);
    this.primaryRootMat.depthWrite = this.primaryRootMat.opacity > 0.6;
    this.fineRootMat.opacity = THREE.MathUtils.lerp(0.88, 0.12, lidarMix);
    this.fineRootMat.depthWrite = this.fineRootMat.opacity > 0.6;

    const rootLidarOp = lidarMix * 0.9;
    this.rootLidarOpacity.value = rootLidarOp;
    this.rootLidarPoints.visible = rootLidarOp > 0.01;

    const shroomSolidOp = THREE.MathUtils.lerp(1.0, 0.13, lidarMix);
    for (const mMat of this.mushroomMaterials) {
      mMat.opacity = shroomSolidOp;
      mMat.depthWrite = shroomSolidOp > 0.6;
    }
    const showShroomLidar = lidarMix > 0.01;
    this.mushroomLidarLines.visible = showShroomLidar;
    this.mushroomLidarPoints.visible = showShroomLidar;
    if (showShroomLidar) {
      this.mushroomLidarLineMat.opacity = lidarMix * (0.48 + energy * 0.28);
      this.mushroomLidarUniforms.uTime.value = t;
      this.mushroomLidarUniforms.uOpacity.value = lidarMix * 0.9;
      this.mushroomLidarUniforms.uPulse.value = energy;
    }

    this.mycorrhizaMat.opacity = THREE.MathUtils.lerp(0.44, 0.68 + energy * 0.2, lidarMix);
    this.mycLineMat.opacity = THREE.MathUtils.lerp(0.28, 0.48 + energy * 0.15, lidarMix);
    const mycPtsMat = this.myceliumPoints.material as THREE.PointsMaterial;
    mycPtsMat.opacity = THREE.MathUtils.lerp(0.78, 0.96, lidarMix);

    // 4b. Dual vascular sap flows (Xilema UP light-blue + Floema DOWN amber)
    // Visible in BOTH organic and LiDAR layers, following both trunk axes, canopy leaves, and roots
    {
      const isNightSap = this.state.modo === 'dia' && this.state.momento === 'noche';
      const isTwilightSap =
        this.state.modo === 'dia' &&
        (this.state.momento === 'amanecer' || this.state.momento === 'atardecer');
      const isDaySap = !isNightSap && !isTwilightSap;

      // Xilema (azul claro, sube raíces -> hojas): más intenso y ágil de día, más lento de noche
      const xylemSpeed = isNightSap ? 0.028 : isTwilightSap ? 0.1 : isDaySap ? 0.185 : 0.15;
      const xylemIntensity = isNightSap ? 0.42 : isTwilightSap ? 0.84 : 1.38;
      // Floema (ámbar, baja hojas -> raíces): velocidad e intensidad constantes día y noche
      const phloemSpeed = 0.092;
      const phloemIntensity = 1.05;

      const sapMat = this.vascularSapPoints.material as THREE.PointsMaterial;
      sapMat.opacity = THREE.MathUtils.lerp(0.86, 0.98, Math.max(lidarMix, this.insideMix));
      const outerSapSize = THREE.MathUtils.lerp(0.19, 0.23, lidarMix) + energy * 0.035;
      sapMat.size = THREE.MathUtils.lerp(outerSapSize, 0.056 + energy * 0.012, this.insideMix);

      const sapPosAttr = this.vascularSapPoints.geometry.attributes.position as THREE.BufferAttribute;
      const sapColAttr = this.vascularSapPoints.geometry.attributes.color as THREE.BufferAttribute;
      const activeForm = this.stageForms[this.stageMorph.activeStage] ?? this.stageForms[2];
      const axes = activeForm.axes;
      const rootCount = this.rootCurves.length;
      const rootScale = this.currentRootScale;
      const totalTiltZ = this.treeRoot.rotation.z + this.stageMorph.tiltZ;
      const cosT = Math.cos(totalTiltZ);
      const sinT = Math.sin(totalTiltZ);
      // En capa orgánica corren visibles; en LiDAR brillan dentro del hueco; dentro del tronco abrazan la pared interior
      const outerXylemRad = THREE.MathUtils.lerp(1.14, 0.48, lidarMix);
      const outerPhloemRad = THREE.MathUtils.lerp(1.22, 0.76, lidarMix);
      const xylemRadMult = THREE.MathUtils.lerp(outerXylemRad, 0.78, this.insideMix);
      const phloemRadMult = THREE.MathUtils.lerp(outerPhloemRad, 0.88, this.insideMix);
      const rootSplit = 0.34;
      const invRootSplit = 1 / rootSplit;
      const invTrunkSpan = 1 / (1 - rootSplit);
      const layerBright = THREE.MathUtils.lerp(0.98, 1.22, Math.max(lidarMix, this.insideMix));

      for (let i = 0; i < this.vascularSapCount; i++) {
        const isXylem = this.sapIsXylem[i] === 1;
        const jit = this.sapJitter[i];
        let p = this.sapProgress[i];
        if (isXylem) {
          p = (p + dt * xylemSpeed * jit * motionFactor) % 1;
        } else {
          p = (p - dt * phloemSpeed * jit * motionFactor) % 1;
          if (p < 0) p += 1;
        }
        this.sapProgress[i] = p;

        if (p < rootSplit && rootCount > 0) {
          // Segmento radicular continuo: p=0 punta de raíz profunda (u=1), p=rootSplit cuello del tronco (u=0)
          const curveU = 1 - p * invRootSplit;
          const curve = this.rootCurves[this.sapRootIdx[i] % rootCount];
          curve.getPoint(curveU, this.tmpVec);
          const ang = this.sapAngle[i] + p * 5.0;
          const offR = isXylem ? 0.04 : 0.06;
          this.sapPositions[i * 3] = this.tmpVec.x * rootScale + Math.cos(ang) * offR;
          this.sapPositions[i * 3 + 1] = this.tmpVec.y * rootScale + (isXylem ? 0.03 : -0.02);
          this.sapPositions[i * 3 + 2] = this.tmpVec.z * rootScale + Math.sin(ang) * offR;
        } else {
          // Segmento de ambos ejes del tronco hasta abrirse hacia las hojas de la copa
          const axisU = THREE.MathUtils.clamp((p - rootSplit) * invTrunkSpan, 0, 0.995);
          const axis = axes.length > 1 ? axes[this.sapAxisIdx[i]] : axes[0];
          const baseRad = samplePrebakedAxis(axis, axisU, this.tmpVec);
          const crownFan = axisU > 0.76 ? ((axisU - 0.76) / 0.24) * 1.15 : 0;
          const rad = baseRad * (isXylem ? xylemRadMult : phloemRadMult) + crownFan;
          const ang = this.sapAngle[i] + axisU * (isXylem ? 5.2 : -4.6);
          const lx = this.tmpVec.x + Math.cos(ang) * rad;
          const ly = this.tmpVec.y + crownFan * 0.28;
          const lz = this.tmpVec.z + Math.sin(ang) * rad;
          this.sapPositions[i * 3] = lx * cosT - ly * sinT;
          this.sapPositions[i * 3 + 1] = lx * sinT + ly * cosT;
          this.sapPositions[i * 3 + 2] = lz;
        }

        const edgeFade =
          THREE.MathUtils.smoothstep(p, 0.0, 0.08) * (1 - THREE.MathUtils.smoothstep(p, 0.92, 1.0));
        if (isXylem) {
          this.tmpColor2.copy(this.xylemRootColor).lerp(this.xylemLeafColor, p);
          const bright = (0.32 + edgeFade * 0.85) * xylemIntensity * layerBright;
          this.sapColors[i * 3] = Math.min(1, this.tmpColor2.r * bright);
          this.sapColors[i * 3 + 1] = Math.min(1, this.tmpColor2.g * bright);
          this.sapColors[i * 3 + 2] = Math.min(1, this.tmpColor2.b * bright);
        } else {
          this.tmpColor2.copy(this.phloemRootColor).lerp(this.phloemLeafColor, p);
          const bright = (0.32 + edgeFade * 0.85) * phloemIntensity * layerBright;
          this.sapColors[i * 3] = Math.min(1, this.tmpColor2.r * bright);
          this.sapColors[i * 3 + 1] = Math.min(1, this.tmpColor2.g * bright);
          this.sapColors[i * 3 + 2] = Math.min(1, this.tmpColor2.b * bright);
        }
      }
      sapPosAttr.needsUpdate = true;
      sapColAttr.needsUpdate = true;
    }

    // 4c. Hormigas Azteca 3D recorriendo la cavidad interior cuando se entra al tronco
    this.updateInteriorAnts(dt, t, motionFactor);

    // 6. Subterranean mycelium nutrient pulses
    const mycAttr = this.myceliumPoints.geometry.attributes.position as THREE.BufferAttribute;
    const mycArr = mycAttr.array as Float32Array;
    let mIdx = 0;
    const pulsesPer = this.myceliumPulsesPerCurve;
    for (let c = 0; c < this.myceliumCurves.length; c++) {
      const curve = this.myceliumCurves[c];
      for (let k = 0; k < pulsesPer; k++) {
        const u = (t * (0.16 + energy * 0.14) + c * 0.13 + k / pulsesPer) % 1;
        curve.getPoint(u, this.tmpVec);
        mycArr[mIdx * 3] = this.tmpVec.x;
        mycArr[mIdx * 3 + 1] = this.tmpVec.y;
        mycArr[mIdx * 3 + 2] = this.tmpVec.z;
        mIdx++;
      }
    }
    mycAttr.needsUpdate = true;

    // 7. Groundwater / "Otro pasado posible" wetland rising to surface
    const targetWaterY = this.state.pasado ? 0.06 : -3.35;
    const targetWetland = this.state.pasado ? 1.0 : 0.0;
    this.currentWaterY = THREE.MathUtils.damp(this.currentWaterY, targetWaterY, 2.8, dt);
    this.currentWetlandMix = THREE.MathUtils.damp(this.currentWetlandMix, targetWetland, 2.8, dt);
    this.waterMesh.position.y = this.currentWaterY;
    this.waterUniforms.uTime.value = t;
    this.waterUniforms.uEnergy.value = energy;
    this.waterUniforms.uWetland.value = this.currentWetlandMix;
    this.undergroundLight.position.y = this.currentWaterY + 0.9;
    this.undergroundLight.intensity = 2.2 + this.currentWetlandMix * 1.4 + energy * 1.2;

    // 8. Rain, night stars, airborne particles, sonar & trunk tap ripple
    if (this.rainLines.visible) {
      const rAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const rArr = rAttr.array as Float32Array;
      const drops = this.rainVel.length;
      for (let i = 0; i < drops; i++) {
        const dy = this.rainVel[i] * dt;
        rArr[i * 6 + 1] -= dy;
        rArr[i * 6 + 4] -= dy;
        if (rArr[i * 6 + 1] < -0.2) {
          const rx = (Math.random() - 0.5) * 16;
          const ry = 11.5 + Math.random() * 3.5;
          const rz = (Math.random() - 0.5) * 16;
          rArr[i * 6] = rx;
          rArr[i * 6 + 1] = ry;
          rArr[i * 6 + 2] = rz;
          rArr[i * 6 + 3] = rx - 0.08;
          rArr[i * 6 + 4] = ry - 0.48;
          rArr[i * 6 + 5] = rz;
        }
      }
      rAttr.needsUpdate = true;
    }

    const isNight = this.state.modo === 'dia' && this.state.momento === 'noche';
    const starMat = this.starPoints.material as THREE.PointsMaterial;
    starMat.opacity = THREE.MathUtils.damp(starMat.opacity, isNight ? 0.85 : 0.0, 2.8, dt);
    this.starPoints.visible = starMat.opacity > 0.01;
    this.starPoints.rotation.y = t * 0.006;

    const airAttr = this.airParticles.geometry.attributes.position as THREE.BufferAttribute;
    const airArr = airAttr.array as Float32Array;
    for (let i = 0; i < this.airParticleCount; i++) {
      const ph = this.airParticlePhases[i];
      const bx = this.airParticleBase[i * 3];
      const by = this.airParticleBase[i * 3 + 1];
      const bz = this.airParticleBase[i * 3 + 2];
      airArr[i * 3] = bx + Math.sin(t * 0.24 + ph) * 0.42;
      airArr[i * 3 + 1] = by + Math.sin(t * 0.19 + ph * 1.4) * 0.34;
      airArr[i * 3 + 2] = bz + Math.cos(t * 0.21 + ph * 0.8) * 0.42;
    }
    airAttr.needsUpdate = true;
    const airMat = this.airParticles.material as THREE.PointsMaterial;
    airMat.opacity = isNight ? 0.56 + Math.sin(t * 1.6) * 0.08 : 0.38;

    const nowMs = performance.now();
    const hasSelected = this.state.selectedId.length > 0;
    const selTimedSounding =
      hasSelected && (this.soundingUntil.get(this.state.selectedId) ?? 0) > nowMs;
    const selSounding = this.state.eyeMode
      ? hasSelected && this.state.soundEnabled && this.activeSoundingSet.has(this.state.selectedId)
      : this.state.soundEnabled
      ? hasSelected || selTimedSounding
      : selTimedSounding;
    const showAmbientSonar = isNight && !(this.state.selectedId === 'murcielagos' && selSounding);
    if (showAmbientSonar) {
      const sCycle = (t * 0.22) % 1;
      if (sCycle < 0.58) {
        const sPhase = sCycle / 0.58;
        const scale = 0.4 + sPhase * 2.1;
        this.sonarRingMesh.scale.setScalar(scale);
        this.sonarRingMat.opacity = Math.sin(sPhase * Math.PI) * 0.16;
        this.sonarRingMesh.visible = true;
      } else {
        this.sonarRingMesh.visible = false;
      }
    } else {
      this.sonarRingMesh.visible = false;
    }

    if (this.tapRippleProgress < 1.0) {
      this.tapRippleProgress += dt * 0.65;
      const p = Math.min(1, this.tapRippleProgress);
      this.tapRippleMesh.scale.setScalar(0.8 + p * 2.2);
      this.tapRippleMat.opacity = Math.sin(p * Math.PI) * 0.24;
      this.tapRippleMesh.visible = true;
    } else {
      this.tapRippleMesh.visible = false;
    }

    // 9. Animate 3D species nodes: transparent rimmed bubbles (varied escala) + 2s burst + silhouette morph
    let voiceSourceCount = 0;
    let woodVibTarget = 0;
    let woodVibSerId = '';
    for (const [id, bundle] of this.nodeBundles) {
      if (!bundle.group.visible) {
        bundle.morph = 0;
        bundle.activeRingOpacity = 0;
        bundle.activeRing.visible = false;
        bundle.activeRingMat.opacity = 0;
        bundle.burstAge = -1;
        bundle.burstPopped = false;
        bundle.silhouette.visible = false;
        bundle.silhouetteMat.opacity = 0;
        continue;
      }
      const isSel = id === this.state.selectedId;
      const isHover = id === this.hoveredId;
      const floatY = Math.sin(t * 1.15 + bundle.basePos.x * 0.9 + bundle.basePos.z) * 0.09 * motionFactor;
      bundle.group.position.set(bundle.basePos.x, bundle.basePos.y + floatY, bundle.basePos.z);

      const dist = this.camera.position.distanceTo(bundle.group.position);
      const depthScale = THREE.MathUtils.clamp(1.16 - (dist - 5.5) * 0.04, 0.44, 1.15);
      const depthOpacity = THREE.MathUtils.clamp(1.12 - (dist - 6.0) * 0.036, 0.36, 1.0);

      // Prioridad visual:
      // - En vista del ojo: solo el último ser tocado (isSel) muestra silueta y onda;
      //   los demás seres activos mantienen un brillo sutil en su círculo.
      // - En vista normal: el ser seleccionado muestra silueta y onda mientras suena.
      const timedSounding = (this.soundingUntil.get(id) ?? 0) > nowMs;
      const isActiveInEye = this.state.eyeMode && this.state.soundEnabled && this.activeSoundingSet.has(id);
      const isSecondarySounding = isActiveInEye && !isSel;
      const isSounding = this.state.eyeMode
        ? isSel && isActiveInEye
        : this.state.soundEnabled
        ? isSel || timedSounding
        : timedSounding;

      if ((isSounding || isActiveInEye) && WOOD_VIBRATION_BEING_IDS.has(id)) {
        const candidateVib = THREE.MathUtils.clamp(0.32 + energy * 1.15, 0.28, 1.0);
        if (candidateVib > woodVibTarget) {
          woodVibTarget = candidateVib;
          woodVibSerId = id;
        }
      }

      bundle.morph = THREE.MathUtils.damp(
        bundle.morph,
        isSounding ? 1.0 : 0.0,
        isSounding ? 3.8 : 7.0,
        dt
      );
      if (!isSounding && bundle.morph < 0.05) {
        bundle.morph = 0;
      }

      if (isSounding && voiceSourceCount < this.voiceSourcesScratch.length) {
        const entry = this.voiceSourcesScratch[voiceSourceCount++];
        entry.id = id;
        entry.pos.copy(bundle.group.position);
        entry.colorHex = colorDeSer(bundle.ser);
        const rawLv = energy * (isSel ? 1.0 : 0.82);
        entry.level = THREE.MathUtils.clamp(rawLv, timedSounding ? 0.04 : 0.025, 1.0);
      }

      // 2-second sound bubble expand -> burst into points -> reform animation
      let bubbleScaleMult = 1.0;
      let bubbleAlphaMult = 1.0;
      let bubbleRimExtra = 0.0;
      let bubbleVisible = true;
      if (bundle.burstAge >= 0) {
        bundle.burstAge += dt;
        const ba = bundle.burstAge;
        if (ba < 0.24) {
          const p = ba / 0.24;
          bubbleScaleMult = 1.0 + Math.sin(p * Math.PI * 0.5) * 0.85;
          bubbleAlphaMult = 1.0 - p * 0.36;
          bubbleRimExtra = p * 0.95;
          if (ba >= 0.21 && !bundle.burstPopped) {
            bundle.burstPopped = true;
            this.spawnBubbleBurstParticles(bundle);
          }
        } else if (ba < 1.42) {
          if (!bundle.burstPopped) {
            bundle.burstPopped = true;
            this.spawnBubbleBurstParticles(bundle);
          }
          bubbleVisible = false;
          bubbleAlphaMult = 0;
        } else if (ba < 2.0) {
          const p = (ba - 1.42) / 0.58;
          const smooth = p * p * (3 - 2 * p);
          bubbleScaleMult = 0.14 + smooth * 0.86;
          bubbleAlphaMult = smooth;
          bubbleRimExtra = (1 - smooth) * 0.45;
        } else {
          bundle.burstAge = -1;
          bundle.burstPopped = false;
        }
      }

      const secondaryPulse = isSecondarySounding
        ? 0.5 + 0.5 * Math.sin(t * 2.3 + bundle.basePos.x * 1.2 + bundle.basePos.y)
        : 0;
      const scaleFromData = bundle.ser.escala;
      const baseNodeScale =
        (isSel ? 1.28 : isHover ? 1.18 : isSecondarySounding ? 1.08 + secondaryPulse * 0.05 : 1.0) *
        scaleFromData *
        depthScale;
      const circleScale = baseNodeScale * (1.0 + bundle.morph * 0.12) * bubbleScaleMult;
      const curS =
        bundle.burstAge >= 0
          ? circleScale
          : THREE.MathUtils.damp(bundle.core.scale.x, circleScale, 12.0, dt);
      bundle.core.visible = bubbleVisible;
      bundle.core.scale.setScalar(curS);

      const nodeBaseOpacity = isSecondarySounding
        ? Math.max(bundle.baseOpacity, 0.94)
        : bundle.baseOpacity;
      const nodeBaseRim = isSecondarySounding
        ? Math.max(bundle.baseEmissive, 0.72) + 0.36 + secondaryPulse * 0.24
        : bundle.baseEmissive;
      const nodeBaseHalo = isSecondarySounding
        ? Math.max(bundle.baseHaloOpacity, 0.52) + secondaryPulse * 0.14
        : bundle.baseHaloOpacity;

      bundle.coreUniforms.uOpacity.value =
        nodeBaseOpacity * Math.max(depthOpacity, 0.55) * bubbleAlphaMult;
      bundle.coreUniforms.uRimBoost.value =
        nodeBaseRim + bubbleRimExtra;

      bundle.halo.lookAt(this.camera.position);
      bundle.halo.scale.setScalar(
        baseNodeScale *
          (isSecondarySounding
            ? 1.26 + secondaryPulse * 0.14
            : 1.15 + Math.sin(t * 2.2 + bundle.basePos.y) * 0.08 + energy * 0.25 * bundle.morph) *
          (bundle.burstAge >= 0 && bundle.burstAge < 0.24 ? 1.25 : 1.0)
      );
      bundle.haloMat.opacity =
        nodeBaseHalo * depthOpacity * (1.0 - bundle.morph * 0.2) * (bubbleVisible ? 1.0 : 0.28);

      // Anillo luminoso en todo ser activo/sonando (en vista normal y en pantalla completa)
      const isActivelySounding = this.state.eyeMode ? isActiveInEye : isSounding;
      bundle.activeRingOpacity = THREE.MathUtils.damp(
        bundle.activeRingOpacity,
        isActivelySounding ? 1.0 : 0.0,
        isActivelySounding ? 8.0 : 7.0,
        dt
      );
      if (!isActivelySounding && bundle.activeRingOpacity < 0.03) {
        bundle.activeRingOpacity = 0;
      }
      if (bundle.activeRingOpacity > 0.03) {
        const ringBreath = 0.5 + 0.5 * Math.sin(t * 2.8 * motionFactor + bundle.basePos.x * 1.1 + bundle.basePos.y);
        bundle.activeRing.visible = true;
        bundle.activeRing.lookAt(this.camera.position);
        bundle.activeRing.scale.setScalar(
          baseNodeScale * (1.03 + ringBreath * 0.07 + energy * 0.1 * bundle.morph)
        );
        bundle.activeRingMat.opacity =
          bundle.activeRingOpacity * depthOpacity * (0.68 + ringBreath * 0.24);
      } else {
        bundle.activeRing.visible = false;
        bundle.activeRingMat.opacity = 0;
      }

      // Las burbujas ya no se transforman en silueta: el dibujo de cada tipo se mantiene.
      if (false) {
        bundle.silhouette.visible = true;
        bundle.silhouette.lookAt(this.camera.position);
        const pulseScale = 1.0 + energy * 0.34 * bundle.morph + Math.sin(t * 3.4 + bundle.basePos.x) * 0.03 * motionFactor;
        const silScale = (0.36 + bundle.morph * 0.86) * depthScale * pulseScale * (0.78 + scaleFromData * 0.24);
        bundle.silhouette.scale.setScalar(silScale);
        bundle.silhouetteMat.opacity = Math.min(
          1,
          Math.max(0.28, bundle.baseOpacity) * depthOpacity * bundle.morph * (0.88 + energy * 0.2)
        );
      } else {
        bundle.silhouette.visible = false;
        bundle.silhouetteMat.opacity = 0;
      }
    }

    this.insideWoodVibration = THREE.MathUtils.damp(
      this.insideWoodVibration,
      woodVibTarget,
      woodVibTarget > this.insideWoodVibration ? 9.0 : 4.5,
      dt
    );
    if (woodVibSerId && SER_MAP[woodVibSerId]) {
      this.tmpColor2.set('#e2a84b').lerp(new THREE.Color(colorDeSer(SER_MAP[woodVibSerId])), 0.38);
      this.insideWoodVibColor.lerp(this.tmpColor2, 1 - Math.exp(-5.0 * dt));
    }

    this.updateBubbleBurstParticles(dt, t);
    this.animarRed(dt, t);

    // 9b. Update 3D concentric spherical voice waves AND per-being acoustic waves every frame
    this.waveSystem.updateVoiceWaves(dt, this.voiceSourcesScratch, voiceSourceCount);

    const activeBundle = hasSelected ? this.nodeBundles.get(this.state.selectedId) : undefined;
    if (activeBundle && activeBundle.group.visible && (selSounding || activeBundle.morph > 0.05)) {
      this.waveSystem.update(
        dt,
        t,
        this.state.selectedId,
        activeBundle.group.position,
        colorDeSer(activeBundle.ser),
        energy,
        selSounding,
        this.currentWaterY,
        this.stageMorph,
        activeBundle.ser.tipoOnda,
        activeBundle.morph
      );
    } else {
      this.waveSystem.update(
        dt,
        t,
        '',
        this.tmpVec.set(0, 0, 0),
        '#52b77a',
        0,
        false,
        this.currentWaterY,
        this.stageMorph,
        undefined,
        0
      );
    }

    // 10. Acoustic relation flow particles: spawn from expanding wave, drift along unique 3D paths, slow & subtle
    const flowAttr = this.flowParticles.geometry.attributes.position as THREE.BufferAttribute;
    const flowColAttr = this.flowParticles.geometry.attributes.color as THREE.BufferAttribute;
    const energyFlowMult = 1 + energy * 0.22;
    for (let i = 0; i < this.flowParticleCount; i++) {
      const trackIdx = this.flowParticleTrackIdx[i];
      const track = this.flowTracks[trackIdx];
      if (!track.visible) {
        this.flowParticlePositions[i * 3] = 9999;
        this.flowParticlePositions[i * 3 + 1] = 9999;
        this.flowParticlePositions[i * 3 + 2] = 9999;
        continue;
      }
      // Velocidad de las partículas viajeras: 0,09 en reposo y 0,22 cuando la relación está activa
      const speed = (track.connected ? 0.22 : 0.09) * energyFlowMult;
      const prevU = this.flowParticleProgress[i];
      const nextU = (prevU + dt * speed * motionFactor) % 1;
      this.flowParticleProgress[i] = nextU;

      // Al nacer un nuevo recorrido, emerge desde la onda expansiva del ser emisor con su propio desvío 3D
      if (nextU < prevU) {
        this.seedParticleWaveLaunch(i, track);
      }

      track.curve.getPoint(nextU, this.tmpVec);

      // Despegue suave desde el frente esférico de la onda que se expande
      const launchFade = 1.0 - THREE.MathUtils.smoothstep(nextU, 0.0, 0.42);
      const spawnRad = this.flowParticleSpawnRad[i] * launchFade;
      const i3 = i * 3;
      const lx = this.flowParticleLaunchDir[i3] * spawnRad;
      const ly = this.flowParticleLaunchDir[i3 + 1] * spawnRad;
      const lz = this.flowParticleLaunchDir[i3 + 2] * spawnRad;

      // Trayectoria 3D propia menos rígida: arco lateral propio + ruido suave multi-armónico
      const arcEnv = Math.sin(nextU * Math.PI);
      const dxArch = this.flowParticleDrift[i3] * arcEnv;
      const dyArch = this.flowParticleDrift[i3 + 1] * arcEnv;
      const dzArch = this.flowParticleDrift[i3 + 2] * arcEnv;

      const seed = this.flowParticleSeed[i];
      const latAmp = this.flowParticleLatAmp[i] * arcEnv;
      const nPhase = nextU * 4.4 + seed;
      const nx =
        (Math.sin(nPhase * 1.13 + t * 0.28) + 0.55 * Math.cos(nPhase * 2.19 - t * 0.21 + seed)) * 0.68;
      const ny =
        (Math.cos(nPhase * 1.31 - t * 0.25 + seed * 1.7) + 0.5 * Math.sin(nPhase * 2.07 + t * 0.19)) * 0.68;
      const nz =
        (Math.sin(nPhase * 0.93 + t * 0.23 + seed * 2.3) + 0.55 * Math.cos(nPhase * 1.83 - t * 0.22)) * 0.68;

      this.flowParticlePositions[i3] = this.tmpVec.x + lx + dxArch + nx * latAmp;
      this.flowParticlePositions[i3 + 1] = this.tmpVec.y + ly + dyArch + ny * latAmp;
      this.flowParticlePositions[i3 + 2] = this.tmpVec.z + lz + dzArch + nz * latAmp;

      // Aparición y desvanecimiento suaves a lo largo de su recorrido
      const appearFade = THREE.MathUtils.smoothstep(nextU, 0.0, 0.24);
      const vanishFade = 1.0 - THREE.MathUtils.smoothstep(nextU, 0.66, 1.0);
      const lifeEnv = appearFade * vanishFade;
      const bright = (track.connected ? 1.32 + energy * 0.38 : 0.58) * lifeEnv;
      this.flowParticleColors[i3] = Math.min(1, track.color.r * bright);
      this.flowParticleColors[i3 + 1] = Math.min(1, track.color.g * bright);
      this.flowParticleColors[i3 + 2] = Math.min(1, track.color.b * bright);
    }
    flowAttr.needsUpdate = true;
    flowColAttr.needsUpdate = true;

    // 11. Project 2D screen label positions directly via ref callback (zero React re-renders per frame)
    this.projectLabelPositions();
  }

  private emitLabelMetadata(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const linked = new Set<string>(this.state.selectedId ? [this.state.selectedId] : []);
    for (const track of this.flowTracks) {
      if (track.connected) {
        linked.add(track.rel.de);
        linked.add(track.rel.a);
      }
    }

    const labels: ProjectedLabel[] = [];
    for (const [id, bundle] of this.nodeBundles) {
      if (!bundle.group.visible) continue;
      this.tmpVec2.copy(bundle.group.position);
      this.tmpVec2.y += 0.42;
      this.tmpVec2.project(this.camera);

      const sx = (this.tmpVec2.x * 0.5 + 0.5) * width;
      const sy = (-this.tmpVec2.y * 0.5 + 0.5) * height;
      const onScreen = this.tmpVec2.z <= 1 && sx >= -60 && sx <= width + 60 && sy >= -40 && sy <= height + 40;

      labels.push({
        id,
        nombre: bundle.ser.nombre,
        x: Math.round(sx),
        y: Math.round(sy),
        visible: onScreen,
        selected: id === this.state.selectedId,
        linked: linked.has(id),
        active: esSerActivo(bundle.ser, this.state),
        inGroup: estaEnGrupo(bundle.ser, this.state),
        enTiempo: esSerEnTiempoActual(bundle.ser, this.state),
        notaTemporal: notaTemporalSer(bundle.ser, this.state),
        color: colorDeSer(bundle.ser),
        pasado: Boolean(bundle.ser.pasado),
      });
    }
    this.callbacks.onLabelsUpdate(labels);
  }

  private projectLabelPositions(): void {
    if (!this.callbacks.onLabelPositions) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    for (const [id, bundle] of this.nodeBundles) {
      let entry = this.labelPositions.get(id);
      if (!entry) {
        entry = { x: 0, y: 0, visible: false };
        this.labelPositions.set(id, entry);
      }
      if (!bundle.group.visible) {
        entry.visible = false;
        continue;
      }
      this.tmpVec2.copy(bundle.group.position);
      this.tmpVec2.y += 0.42;
      this.tmpVec2.project(this.camera);

      const sx = (this.tmpVec2.x * 0.5 + 0.5) * width;
      const sy = (-this.tmpVec2.y * 0.5 + 0.5) * height;
      const onScreen =
        this.tmpVec2.z >= -1 &&
        this.tmpVec2.z <= 1 &&
        sx >= -60 &&
        sx <= width + 60 &&
        sy >= -40 &&
        sy <= height + 40;
      entry.x = Math.round(sx);
      entry.y = Math.round(sy);
      entry.visible = onScreen;
    }
    this.callbacks.onLabelPositions(this.labelPositions);
  }

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();

    window.removeEventListener('resize', this.boundResize);
    this.renderer.domElement.removeEventListener('pointermove', this.boundPointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.boundPointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.boundPointerCancel);
    this.renderer.domElement.removeEventListener('wheel', this.boundWheel);
    this.renderer.domElement.removeEventListener('contextmenu', this.boundContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.controls.dispose();
    this.waveSystem.dispose();
    for (const bundle of this.nodeBundles.values()) {
      bundle.silhouetteTex.dispose();
    }
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTexs = new Set<THREE.Texture>();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            const std = m as THREE.MeshStandardMaterial;
            if (std.map && !disposedTexs.has(std.map)) {
              disposedTexs.add(std.map);
              std.map.dispose();
            }
            if (std.roughnessMap && !disposedTexs.has(std.roughnessMap)) {
              disposedTexs.add(std.roughnessMap);
              std.roughnessMap.dispose();
            }
            m.dispose();
          }
        }
      }
    });
    if (!disposedTexs.has(this.glowTex)) {
      this.glowTex.dispose();
    }
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
