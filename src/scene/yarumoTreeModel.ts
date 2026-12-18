import * as THREE from 'three';
import { FLORES_Y_FRUTOS } from '../data/yarumoData';

/**
 * ============================================================================
 * MÓDULO DEL MODELO 3D DEL YARUMO (Cecropia peltata)
 * ============================================================================
 *
 * Este módulo encapsula toda la construcción geométrica del árbol y preconstruye
 * una sola vez al cargar la página las cuatro formas de «La vida del árbol»:
 * - Etapa 0 («Brota»): tronco único delgado y joven, sin bifurcación.
 * - Etapa 1 («Se reitera»): corte de poda oblicuo y dos ejes jóvenes surgiendo.
 * - Etapa 2 («Hoy»): dos ejes reiterados (19,3 cm y 14,8 cm DAP), copa de 8 m
 *   e inflorescencias/infrutescencias.
 * - Etapa 3 («Vejez y claro»): los mismos dos troncos más gruesos e inclinados,
 *   con copa senescente plateada y rala.
 *
 * Todas las geometrías base y texturas se crean una sola vez y se reutilizan
 * entre etapas. Cada etapa trae precalculadas su nube LiDAR y sus trayectorias
 * tabuladas (acceso O(1) por cuadro) para hormigas y líneas acústicas internas.
 */

export interface LidarSample {
  pos: THREE.Vector3;
  col: THREE.Color;
  size: number;
  /** 0 = tronco y raíces, 0.35 = ejes principales, 0.9 = ramas en candelabro, 1.0 = copa foliar */
  canopyWeight?: number;
  /** 0 = tronco y copa, 1 = raíces */
  isSubsoil?: number;
}

export interface TrunkAxisRadii {
  rStart: number;
  rEnd: number;
}

/** Trayectoria precalculada O(1) para hormigas y líneas acústicas internas */
export interface PrebakedTrunkAxis {
  samples: number;
  /** Tuplas contiguas [x, y, z, radio] en coordenadas locales de la etapa */
  data: Float32Array;
}

/** Muestra una posición y radio en O(1) sin asignaciones de memoria ni búsqueda binaria */
export function samplePrebakedAxis(
  axis: PrebakedTrunkAxis,
  u: number,
  outPos: THREE.Vector3
): number {
  const clamped = u <= 0 ? 0 : u >= 1 ? 1 : u;
  const maxIdx = axis.samples - 1;
  const f = clamped * maxIdx;
  const i0 = Math.floor(f);
  const i1 = i0 < maxIdx ? i0 + 1 : maxIdx;
  const alpha = f - i0;
  const o0 = i0 * 4;
  const o1 = i1 * 4;
  const d = axis.data;
  outPos.set(
    d[o0] + (d[o1] - d[o0]) * alpha,
    d[o0 + 1] + (d[o1 + 1] - d[o0 + 1]) * alpha,
    d[o0 + 2] + (d[o1 + 2] - d[o0 + 2]) * alpha
  );
  return d[o0 + 3] + (d[o1 + 3] - d[o0 + 3]) * alpha;
}

export interface InteriorCavityUniforms {
  uOpacity: { value: number };
  uTime: { value: number };
  uVibration: { value: number };
  uVibColor: { value: THREE.Color };
}

/** Forma completa preconstruida de una etapa de vida del yarumo */
export interface StageTreeForm {
  stageIndex: number;
  group: THREE.Group;
  /** Materiales de corteza y corte de poda (su opacidad sigue la translucidez LiDAR * fundido de etapa) */
  barkMaterials: THREE.MeshStandardMaterial[];
  /** Materiales de hojas, flores y frutos con su opacidad base propia */
  foliageMaterials: { mat: THREE.MeshStandardMaterial; baseOpacity: number }[];
  /** Mallas de tronco interactivas para detectar el toque táctil */
  barkMeshes: THREE.Mesh[];
  /** Mallas de callo/corte en la bifurcación (se ocultan suavemente al recorrer el interior del tronco) */
  junctionMeshes: THREE.Mesh[];
  /** Grupo de cavidad interior translúcida (paredes BackSide + anillos nodales) visible en «Dentro del tronco» */
  interiorGroup: THREE.Group;
  interiorUniforms: InteriorCavityUniforms;
  /** Puntos LiDAR precalculados en coordenadas locales de `group` */
  lidarSamples: LidarSample[];
  /** Trayectorias huecas precalculadas (1 eje en «Brota», 2 ejes en las demás etapas) */
  axes: PrebakedTrunkAxis[];
  height: number;
  rootScale: number;
  tiltZ: number;
  isTwin: boolean;
}

/** Estado ligero de la etapa actual para sincronizar ondas acústicas internas */
export interface TrunkStageMorph {
  activeStage: number;
  tiltZ: number;
  cutY: number;
}

export interface YarumoTreeBuildOptions {
  isSoftwareGl: boolean;
  isCompactDevice: boolean;
  glowTex: THREE.CanvasTexture;
}

export interface YarumoTreeModelHandle {
  treeRoot: THREE.Group;
  rootsGroup: THREE.Group;
  subsoilWorldGroup: THREE.Group;
  /** Las 4 etapas preconstruidas una sola vez: [0 Brota, 1 Se reitera, 2 Hoy, 3 Vejez y claro] */
  stageForms: [StageTreeForm, StageTreeForm, StageTreeForm, StageTreeForm];
  reiterationPoint: THREE.Vector3;
  primaryRootMat: THREE.MeshStandardMaterial;
  fineRootMat: THREE.MeshStandardMaterial;
  mycorrhizaMat: THREE.LineBasicMaterial;
  mycLineMat: THREE.LineBasicMaterial;
  mushroomMaterials: THREE.MeshStandardMaterial[];
  mushroomLidarLines: THREE.LineSegments;
  mushroomLidarLineMat: THREE.LineBasicMaterial;
  mushroomLidarPoints: THREE.Points;
  mushroomLidarUniforms: {
    uTime: { value: number };
    uOpacity: { value: number };
    uPulse: { value: number };
    uPixelRatio: { value: number };
  };
  rootCurves: THREE.CatmullRomCurve3[];
  allRootCurves: THREE.CatmullRomCurve3[];
  myceliumCurves: THREE.CatmullRomCurve3[];
  myceliumPoints: THREE.Points;
  mushroomsGroup: THREE.Group;
  rootLidarSamples: LidarSample[];
}

function createBarkTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#736c62';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const w = 1 + Math.random() * 3;
    const shade = 88 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgba(${shade}, ${shade - 5}, ${shade - 12}, 0.25)`;
    ctx.fillRect(x, 0, w, 512);
  }

  // Anillos internodales característicos de Cecropia (cicatrices foliares)
  for (let y = 18; y < 512; y += 34) {
    ctx.fillStyle = 'rgba(42, 37, 32, 0.55)';
    ctx.fillRect(0, y, 512, 3);
    ctx.fillStyle = 'rgba(182, 176, 162, 0.35)';
    ctx.fillRect(0, y + 3, 512, 2);
  }

  // Pequeños líquenes en la corteza
  for (let i = 0; i < 120; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 2 + Math.random() * 7;
    ctx.fillStyle = 'rgba(155, 176, 152, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 6);
  map.colorSpace = THREE.SRGBColorSpace;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = 256;
  rCanvas.height = 256;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, 256, 256);
  for (let y = 9; y < 256; y += 17) {
    rCtx.fillStyle = '#999999';
    rCtx.fillRect(0, y, 256, 2);
  }
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 6);

  return { map, roughnessMap };
}

/** Textura procedimental de corte de poda en tallo hueco de Cecropia (madera clara y médula hueca) */
function createPruningCutTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.fillStyle = '#6c6356';
  ctx.fillRect(0, 0, size, size);

  const woodGrad = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, size * 0.48);
  woodGrad.addColorStop(0, '#bfa476');
  woodGrad.addColorStop(0.45, '#e2d3b2');
  woodGrad.addColorStop(0.84, '#d0bc92');
  woodGrad.addColorStop(0.92, '#8b795f');
  woodGrad.addColorStop(1, '#5e564c');
  ctx.fillStyle = woodGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(130, 104, 68, 0.28)';
  ctx.lineWidth = 1.6;
  for (const r of [0.22, 0.29, 0.36, 0.42]) {
    ctx.beginPath();
    ctx.arc(cx, cy, size * r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120, 96, 62, 0.22)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * size * 0.16, cy + Math.sin(a) * size * 0.16);
    ctx.lineTo(cx + Math.cos(a) * size * 0.45, cy + Math.sin(a) * size * 0.45);
    ctx.stroke();
  }

  // Cavidad central hueca característica del yarumo (Cecropia)
  const pithGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * 0.16);
  pithGrad.addColorStop(0, '#1c1510');
  pithGrad.addColorStop(0.75, '#34271e');
  pithGrad.addColorStop(1, '#7a6345');
  ctx.fillStyle = pithGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.16, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Textura procedimental de hoja palmeada peltada de 9 lóbulos (Cecropia peltata) */
function createCecropiaLeafTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  const lobes = 9;
  const angles: number[] = [];
  const lengths: number[] = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 - Math.PI / 2;
    angles.push(a);
    // Lóbulos superiores más largos, inferiores un poco más cortos (forma peltada real)
    const symmetry = Math.cos(a + Math.PI / 2);
    lengths.push(86 + symmetry * 22 + (i % 2 === 0 ? 4 : -3));
  }

  // Silueta de la lámina foliar de 9 lóbulos profundos
  ctx.beginPath();
  for (let i = 0; i < lobes; i++) {
    const a = angles[i];
    const nextA = angles[(i + 1) % lobes];
    const len = lengths[i];
    const midA = a + ((nextA - a + Math.PI * 2) % (Math.PI * 2)) * 0.5;
    const sinusR = 34 + (i % 2) * 4;
    const prevMidA = a - ((a - angles[(i + lobes - 1) % lobes] + Math.PI * 2) % (Math.PI * 2)) * 0.5;

    const tipX = cx + Math.cos(a) * len;
    const tipY = cy + Math.sin(a) * len;
    const leftCtrlA = a - 0.22;
    const rightCtrlA = a + 0.22;
    const lobeW = len * 0.72;

    if (i === 0) {
      ctx.moveTo(cx + Math.cos(prevMidA) * sinusR, cy + Math.sin(prevMidA) * sinusR);
    }
    ctx.quadraticCurveTo(
      cx + Math.cos(leftCtrlA) * lobeW,
      cy + Math.sin(leftCtrlA) * lobeW,
      tipX,
      tipY
    );
    ctx.quadraticCurveTo(
      cx + Math.cos(rightCtrlA) * lobeW,
      cy + Math.sin(rightCtrlA) * lobeW,
      cx + Math.cos(midA) * sinusR,
      cy + Math.sin(midA) * sinusR
    );
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 114);
  grad.addColorStop(0, '#eef9ea');
  grad.addColorStop(0.28, '#bde3ba');
  grad.addColorStop(0.75, '#8bc290');
  grad.addColorStop(1, '#6ca373');
  ctx.fillStyle = grad;
  ctx.fill();

  // Nervaduras radiales plateadas características del yarumo
  ctx.strokeStyle = 'rgba(244, 253, 240, 0.85)';
  ctx.lineCap = 'round';
  for (let i = 0; i < lobes; i++) {
    const a = angles[i];
    const len = lengths[i] * 0.88;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.stroke();

    // Nervios laterales tenues
    ctx.lineWidth = 1.1;
    for (let s = 0.22; s < 0.85; s += 0.16) {
      const bx = cx + Math.cos(a) * len * s;
      const by = cy + Math.sin(a) * len * s;
      const sideL = (1 - s * 0.45) * 14;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a - 0.65) * sideL, by + Math.sin(a - 0.65) * sideL);
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a + 0.65) * sideL, by + Math.sin(a + 0.65) * sideL);
      ctx.stroke();
    }
  }

  // Punto peltado central donde se inserta el pecíolo
  ctx.fillStyle = '#eff8e8';
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTaperedLimbGeometry(
  pts: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  radialSegs: number,
  tubularSegs: number,
  yOffset = 0
): {
  geo: THREE.BufferGeometry;
  worldCurve: THREE.CatmullRomCurve3;
  localCurve: THREE.CatmullRomCurve3;
} {
  const worldCurve = new THREE.CatmullRomCurve3(pts);
  const localPts = yOffset === 0 ? pts : pts.map((p) => new THREE.Vector3(p.x, p.y - yOffset, p.z));
  const localCurve = yOffset === 0 ? worldCurve : new THREE.CatmullRomCurve3(localPts);
  const geo = new THREE.TubeGeometry(localCurve, tubularSegs, 1, radialSegs, false);
  const posAttr = geo.attributes.position;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    localCurve.getPointAt(t, c);
    const r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.8));
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      v.fromBufferAttribute(posAttr, idx).sub(c).multiplyScalar(r).add(c);
      posAttr.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return { geo, worldCurve, localCurve };
}

function appendLimbLidarSamples(
  target: LidarSample[],
  localCurve: THREE.CatmullRomCurve3,
  rStart: number,
  rEnd: number,
  count: number,
  hexColor: string,
  scaleXZ: number,
  scaleY: number,
  yOffset: number,
  canopyWeight = 0,
  sizeBoost = 1.0,
  maxT = 1.0
): void {
  const baseCol = new THREE.Color(hexColor);
  const upRef = new THREE.Vector3(0, 1, 0);
  const sideA = new THREE.Vector3();
  const sideB = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const t = Math.random() * maxT;
    const pt = localCurve.getPointAt(t);
    const tangent = localCurve.getTangentAt(t).normalize();
    const r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.8));

    if (Math.abs(tangent.dot(upRef)) > 0.92) {
      sideA.set(1, 0, 0).cross(tangent).normalize();
    } else {
      sideA.copy(upRef).cross(tangent).normalize();
    }
    sideB.copy(tangent).cross(sideA).normalize();

    const theta = Math.random() * Math.PI * 2;
    // Mantiene los puntos sobre la pared exterior del tallo para dejar ver el interior hueco y el flujo interno
    const shell = r * (0.94 + Math.random() * 0.1);
    const lx = (pt.x + sideA.x * Math.cos(theta) * shell + sideB.x * Math.sin(theta) * shell) * scaleXZ;
    const ly = (pt.y + sideA.y * Math.cos(theta) * shell + sideB.y * Math.sin(theta) * shell) * scaleY + yOffset;
    const lz = (pt.z + sideA.z * Math.cos(theta) * shell + sideB.z * Math.sin(theta) * shell) * scaleXZ;

    const col = baseCol.clone().offsetHSL((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.09);
    target.push({
      pos: new THREE.Vector3(lx, ly, lz),
      col,
      size: (0.7 + Math.random() * 0.52) * sizeBoost,
      canopyWeight,
      isSubsoil: 0,
    });
  }
}

/** Precalcula una trayectoria tabulada O(1) de base + eje superior para hormigas y ondas internas */
function bakeStageAxisPath(
  baseCurve: THREE.CatmullRomCurve3,
  baseScaleXZ: number,
  upperCurve: THREE.CatmullRomCurve3,
  upperRadii: TrunkAxisRadii,
  upperScaleXZ: number,
  upperScaleY: number,
  cutY: number,
  samples = 48
): PrebakedTrunkAxis {
  const data = new Float32Array(samples * 4);
  const pt = new THREE.Vector3();
  const baseFrac = 0.12;

  for (let i = 0; i < samples; i++) {
    const u = i / (samples - 1);
    let x: number;
    let y: number;
    let z: number;
    let rad: number;

    if (u <= baseFrac) {
      const tb = u / baseFrac;
      baseCurve.getPointAt(tb, pt);
      x = pt.x * baseScaleXZ;
      y = pt.y;
      z = pt.z * baseScaleXZ;
      rad = THREE.MathUtils.lerp(0.37, 0.29, tb) * baseScaleXZ;
    } else {
      const tu = (u - baseFrac) / (1 - baseFrac);
      upperCurve.getPointAt(tu, pt);
      x = pt.x * upperScaleXZ;
      y = cutY + (pt.y - cutY) * upperScaleY;
      z = pt.z * upperScaleXZ;
      rad = THREE.MathUtils.lerp(upperRadii.rStart, upperRadii.rEnd, Math.pow(tu, 0.8)) * upperScaleXZ;
    }

    const o = i * 4;
    data[o] = x;
    data[o + 1] = y;
    data[o + 2] = z;
    data[o + 3] = rad;
  }

  return { samples, data };
}

function createInteriorCavityUniforms(): InteriorCavityUniforms {
  return {
    uOpacity: { value: 0 },
    uTime: { value: 0 },
    uVibration: { value: 0 },
    uVibColor: { value: new THREE.Color('#e2a84b') },
  };
}

/** Paredes internas translúcidas del tallo hueco con fibras vasculares, bandas de nudos y vibración acústica */
function createInteriorWallMaterial(uniforms: InteriorCavityUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: uniforms.uOpacity,
      uTime: uniforms.uTime,
      uVibration: uniforms.uVibration,
      uVibColor: uniforms.uVibColor,
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vWorldY;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      uniform float uTime;
      uniform float uVibration;
      void main() {
        vUv = uv;
        vec3 pos = position;
        vec4 wp0 = modelMatrix * vec4(pos, 1.0);
        float vibWave = sin(wp0.y * 16.0 - uTime * 18.0) * 0.55 + sin(wp0.y * 29.0 + uTime * 11.0) * 0.45;
        pos += normal * (vibWave * 0.0085 * uVibration);
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldY = wp.y;
        vec4 mvPos = viewMatrix * wp;
        vNormalDir = normalize(-normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vWorldY;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uVibration;
      uniform vec3 uVibColor;
      void main() {
        if (uOpacity <= 0.004) discard;
        // Fibras vasculares longitudinales (vUv.y rodea la circunferencia, vUv.x sube por el tallo)
        float fibers = sin(vUv.y * 125.66 + sin(vUv.x * 18.0) * 1.4) * 0.5 + 0.5;
        float fineGrain = sin(vUv.y * 282.7 + vWorldY * 3.5) * 0.5 + 0.5;

        // Anillos internodales marcados en la pared interior del tallo de Cecropia
        float nodePhase = fract(vWorldY * 2.55);
        float nodeDark = exp(-pow((nodePhase - 0.5) * 17.0, 2.0));
        float nodeHighlight = exp(-pow((nodePhase - 0.56) * 24.0, 2.0));

        float heightTint = clamp((vWorldY + 0.2) / 7.5, 0.0, 1.0);
        vec3 baseWood = mix(vec3(0.36, 0.27, 0.18), vec3(0.46, 0.42, 0.28), heightTint);
        vec3 fiberWood = mix(vec3(0.58, 0.48, 0.34), vec3(0.66, 0.65, 0.46), heightTint);
        vec3 col = mix(baseWood, fiberWood, fibers * 0.58 + fineGrain * 0.18);
        col = mix(col, vec3(0.22, 0.16, 0.10), nodeDark * 0.58);
        col += vec3(0.24, 0.21, 0.14) * nodeHighlight * 0.32;

        // Vibraciones viajeras por la madera cuando suena un ser cuyo canal es madera
        float vibRipple = sin(vWorldY * 11.5 - uTime * 9.5) * 0.5 + 0.5;
        float vibFine = sin(vWorldY * 24.0 + uTime * 14.0) * 0.5 + 0.5;
        float vibGlow = (pow(vibRipple, 2.6) * 0.65 + vibFine * 0.2 + nodeDark * 0.55) * uVibration;
        col += uVibColor * vibGlow * 0.62;

        // Translucidez suave que deja filtrar la luz exterior y los seres cercanos
        float ndotv = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 1.6);
        float alpha = (0.34 + fresnel * 0.26 + nodeDark * 0.14 + vibGlow * 0.16) * uOpacity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.82));
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });
}

/** Material compartido para los anillos nodales (tabiques perforados) dentro del tallo hueco */
function createNodalRingMaterial(uniforms: InteriorCavityUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: uniforms.uOpacity,
      uTime: uniforms.uTime,
      uVibration: uniforms.uVibration,
      uVibColor: uniforms.uVibColor,
    },
    vertexShader: `
      varying float vWorldY;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorldY = wp.y;
        vec4 mvPos = viewMatrix * wp;
        mat3 instNorm = mat3(instanceMatrix);
        vNormalDir = normalize(normalMatrix * instNorm * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying float vWorldY;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uVibration;
      uniform vec3 uVibColor;
      void main() {
        if (uOpacity <= 0.004) discard;
        float ndotv = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
        vec3 innerRingCol = mix(vec3(0.42, 0.32, 0.20), vec3(0.76, 0.65, 0.46), 0.35 + 0.65 * (1.0 - ndotv));
        float vibPulse = (sin(vWorldY * 11.5 - uTime * 9.5) * 0.5 + 0.5) * uVibration;
        vec3 col = innerRingCol + uVibColor * (0.35 + vibPulse * 0.75) * uVibration;
        float alpha = (0.58 + vibPulse * 0.24) * uOpacity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
}

/** Construye en una sola InstancedMesh los anillos de los nudos internos a lo largo de la cavidad */
function buildStageNodalRings(
  ringGeo: THREE.TorusGeometry,
  ringMat: THREE.ShaderMaterial,
  baseCurve: THREE.CatmullRomCurve3,
  baseScaleXZ: number,
  upperCurves: { curve: THREE.CatmullRomCurve3; radii: TrunkAxisRadii }[],
  upperScaleXZ: number,
  upperScaleY: number,
  cutY: number
): THREE.InstancedMesh {
  const baseTs = [0.22, 0.55, 0.86];
  const upperTs = [0.06, 0.14, 0.22, 0.3, 0.38, 0.46, 0.54, 0.62, 0.7, 0.78, 0.86, 0.93];
  const total = baseTs.length + upperCurves.length * upperTs.length;
  const inst = new THREE.InstancedMesh(ringGeo, ringMat, total);

  const zAxis = new THREE.Vector3(0, 0, 1);
  const pt = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const mat4 = new THREE.Matrix4();
  let idx = 0;

  for (let i = 0; i < baseTs.length; i++) {
    const t = baseTs[i];
    baseCurve.getPointAt(t, pt);
    baseCurve.getTangentAt(t, tangent);
    pt.x *= baseScaleXZ;
    pt.z *= baseScaleXZ;
    tangent.set(tangent.x * baseScaleXZ, tangent.y, tangent.z * baseScaleXZ).normalize();
    quat.setFromUnitVectors(zAxis, tangent);
    const rad = THREE.MathUtils.lerp(0.37, 0.29, Math.pow(t, 0.8)) * baseScaleXZ;
    scale.set(rad, rad, rad * 0.75);
    mat4.compose(pt, quat, scale);
    inst.setMatrixAt(idx++, mat4);
  }

  for (let c = 0; c < upperCurves.length; c++) {
    const { curve, radii } = upperCurves[c];
    for (let i = 0; i < upperTs.length; i++) {
      const t = upperTs[i];
      curve.getPointAt(t, pt);
      curve.getTangentAt(t, tangent);
      pt.set(pt.x * upperScaleXZ, cutY + (pt.y - cutY) * upperScaleY, pt.z * upperScaleXZ);
      tangent.set(tangent.x * upperScaleXZ, tangent.y * upperScaleY, tangent.z * upperScaleXZ).normalize();
      quat.setFromUnitVectors(zAxis, tangent);
      const rad = THREE.MathUtils.lerp(radii.rStart, radii.rEnd, Math.pow(t, 0.8)) * upperScaleXZ;
      scale.set(rad, rad, rad * 0.72);
      mat4.compose(pt, quat, scale);
      inst.setMatrixAt(idx++, mat4);
    }
  }

  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  inst.renderOrder = 3;
  return inst;
}

interface SharedFlowerFruitGeos {
  peduncleGeo: THREE.CylinderGeometry;
  spatheGeo: THREE.ConeGeometry;
  flowerSpikeGeo: THREE.CylinderGeometry;
  fruitPeduncleGeo: THREE.CylinderGeometry;
  fruitSpikeGeo: THREE.CapsuleGeometry;
}

/** Construye inflorescencias (espigas amarillentas) e infrutescencias (dedos verdes) instanciadas */
function createInstancedFlowersAndFruits(
  geos: SharedFlowerFruitGeos,
  flowerTips: [number, number, number][],
  fruitTips: [number, number, number][],
  baseOpacity: number,
  isCompactDevice: boolean
): { group: THREE.Group; materials: THREE.MeshStandardMaterial[] } {
  const group = new THREE.Group();
  const spikesPerFlower = isCompactDevice ? 5 : 8;
  const fruitsPerCluster = isCompactDevice ? 3 : 4;

  const peduncleMat = new THREE.MeshStandardMaterial({
    color: '#6e8c58',
    roughness: 0.72,
    transparent: true,
    opacity: baseOpacity,
    depthWrite: baseOpacity > 0.55,
  });
  const spatheMat = new THREE.MeshStandardMaterial({
    color: '#95a976',
    roughness: 0.65,
    transparent: true,
    opacity: baseOpacity,
    depthWrite: baseOpacity > 0.55,
  });
  const flowerSpikeMat = new THREE.MeshStandardMaterial({
    color: '#e2d78e',
    emissive: '#4d461d',
    emissiveIntensity: 0.2,
    roughness: 0.62,
    transparent: true,
    opacity: baseOpacity,
    depthWrite: baseOpacity > 0.55,
  });
  const fruitSpikeMatA = new THREE.MeshStandardMaterial({
    color: '#7da35b',
    emissive: '#273818',
    emissiveIntensity: 0.16,
    roughness: 0.58,
    transparent: true,
    opacity: baseOpacity,
    depthWrite: baseOpacity > 0.55,
  });
  const fruitSpikeMatB = new THREE.MeshStandardMaterial({
    color: '#a39957',
    emissive: '#332d14',
    emissiveIntensity: 0.16,
    roughness: 0.64,
    transparent: true,
    opacity: baseOpacity,
    depthWrite: baseOpacity > 0.55,
  });

  const peduncleInst = new THREE.InstancedMesh(
    geos.peduncleGeo,
    peduncleMat,
    flowerTips.length + fruitTips.length
  );
  const spatheInst = new THREE.InstancedMesh(geos.spatheGeo, spatheMat, flowerTips.length);
  const flowerSpikeInst = new THREE.InstancedMesh(
    geos.flowerSpikeGeo,
    flowerSpikeMat,
    flowerTips.length * spikesPerFlower
  );

  const totalFruits = fruitTips.length * fruitsPerCluster;
  const halfFruits = Math.ceil(totalFruits / 2);
  const fruitInstA = new THREE.InstancedMesh(geos.fruitSpikeGeo, fruitSpikeMatA, halfFruits);
  const fruitInstB = new THREE.InstancedMesh(
    geos.fruitSpikeGeo,
    fruitSpikeMatB,
    Math.max(1, totalFruits - halfFruits)
  );

  const vPos = new THREE.Vector3();
  const vScale = new THREE.Vector3();
  const eRot = new THREE.Euler();
  const qRot = new THREE.Quaternion();
  const mParent = new THREE.Matrix4();
  const mHolder = new THREE.Matrix4();
  const mChild = new THREE.Matrix4();
  const mOut = new THREE.Matrix4();

  let pedIdx = 0;
  let spikeIdx = 0;
  for (let c = 0; c < flowerTips.length; c++) {
    const [fx, fy, fz] = flowerTips[c];
    vPos.set(fx, fy - 0.08, fz);
    qRot.identity();
    vScale.set(1, 1, 1);
    mOut.compose(vPos, qRot, vScale);
    peduncleInst.setMatrixAt(pedIdx++, mOut);

    vPos.set(fx, fy - 0.14, fz);
    eRot.set(Math.PI, 0, 0);
    qRot.setFromEuler(eRot);
    mOut.compose(vPos, qRot, vScale);
    spatheInst.setMatrixAt(c, mOut);

    mParent.makeTranslation(fx, fy - 0.15, fz);
    for (let i = 0; i < spikesPerFlower; i++) {
      const ang = (i / spikesPerFlower) * Math.PI * 2 + c * 0.45;
      const lenScale = 0.82 + ((i * 37 + c * 19) % 10) * 0.036;
      const splay = 0.16 + (i % 2) * 0.11;
      eRot.set(0, ang, splay, 'YXZ');
      qRot.setFromEuler(eRot);
      vPos.set(0, 0, 0);
      vScale.set(1, 1, 1);
      mHolder.compose(vPos, qRot, vScale);

      vPos.set(0, -0.19 * lenScale, 0);
      qRot.identity();
      vScale.set(1, lenScale, 1);
      mChild.compose(vPos, qRot, vScale);

      mOut.multiplyMatrices(mParent, mHolder).multiply(mChild);
      flowerSpikeInst.setMatrixAt(spikeIdx++, mOut);
    }
  }

  let fruitIdxA = 0;
  let fruitIdxB = 0;
  for (let c = 0; c < fruitTips.length; c++) {
    const [rx, ry, rz] = fruitTips[c];
    vPos.set(rx, ry - 0.09, rz);
    qRot.identity();
    vScale.set(1.22, 1.18, 1.22);
    mOut.compose(vPos, qRot, vScale);
    peduncleInst.setMatrixAt(pedIdx++, mOut);

    mParent.makeTranslation(rx, ry - 0.17, rz);
    for (let i = 0; i < fruitsPerCluster; i++) {
      const ang = (i / fruitsPerCluster) * Math.PI * 2 + c * 0.6;
      const lenScale = 0.88 + ((i * 29 + c * 13) % 10) * 0.032;
      const splay = 0.13 + (i % 2) * 0.08;
      eRot.set(0, ang, splay, 'YXZ');
      qRot.setFromEuler(eRot);
      vPos.set(0, 0, 0);
      vScale.set(1, 1, 1);
      mHolder.compose(vPos, qRot, vScale);

      vPos.set(0, -0.21 * lenScale, 0);
      qRot.identity();
      vScale.set(1, lenScale, 1);
      mChild.compose(vPos, qRot, vScale);

      mOut.multiplyMatrices(mParent, mHolder).multiply(mChild);
      if ((i + c) % 2 === 0 && fruitIdxA < halfFruits) {
        fruitInstA.setMatrixAt(fruitIdxA++, mOut);
      } else if (fruitIdxB < Math.max(1, totalFruits - halfFruits)) {
        fruitInstB.setMatrixAt(fruitIdxB++, mOut);
      }
    }
  }

  for (const inst of [peduncleInst, spatheInst, flowerSpikeInst, fruitInstA, fruitInstB]) {
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);
  }

  return {
    group,
    materials: [peduncleMat, spatheMat, flowerSpikeMat, fruitSpikeMatA, fruitSpikeMatB],
  };
}

function createGeastrumMushroom(
  rayGeo: THREE.ConeGeometry,
  sacGeo: THREE.SphereGeometry,
  ostioleGeo: THREE.ConeGeometry,
  rayMat: THREE.MeshStandardMaterial,
  sacMat: THREE.MeshStandardMaterial,
  ostioleMat: THREE.MeshStandardMaterial,
  rays: number
): { group: THREE.Group; rayAngles: number[] } {
  const group = new THREE.Group();
  const rayAngles: number[] = [];

  for (let i = 0; i < rays; i++) {
    const ang = (i / rays) * Math.PI * 2 + (i % 2) * 0.09;
    rayAngles.push(ang);
    const holder = new THREE.Group();
    holder.rotation.y = ang;
    const ray = new THREE.Mesh(rayGeo, rayMat);
    ray.position.set(0.12, 0.026, 0);
    ray.rotation.z = -Math.PI * 0.44;
    holder.add(ray);
    group.add(holder);
  }

  const sac = new THREE.Mesh(sacGeo, sacMat);
  sac.position.y = 0.075;
  group.add(sac);

  const ostiole = new THREE.Mesh(ostioleGeo, ostioleMat);
  ostiole.position.y = 0.145;
  group.add(ostiole);

  return { group, rayAngles };
}

/**
 * Construye una sola vez el modelo completo del yarumo con sus 4 etapas de vida
 * prearmadas, sus raíces, micorrizas, micelio y hongos Geastrum.
 */
export function buildYarumoTreeModel(options: YarumoTreeBuildOptions): YarumoTreeModelHandle {
  const { isSoftwareGl, isCompactDevice, glowTex } = options;
  const treeRoot = new THREE.Group();
  const rootsGroup = new THREE.Group();
  const subsoilWorldGroup = new THREE.Group();
  treeRoot.add(rootsGroup);

  const cutY = 0.52;
  const reiterationPoint = new THREE.Vector3(0.0, cutY, 0.0);

  const lidarDensity = isCompactDevice ? 0.34 : 0.82;
  const castShadows = !isSoftwareGl && !isCompactDevice;

  // Texturas compartidas creadas UNA SOLA VEZ
  const barkTex = createBarkTextures();
  const cutTex = createPruningCutTexture();
  const leafTex = createCecropiaLeafTexture();

  // Geometrías compartidas de hojas y flores/frutos creadas UNA SOLA VEZ
  const leafGeo = new THREE.PlaneGeometry(1.45, 1.45, 3, 3);
  const lPos = leafGeo.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const lx = lPos.getX(i);
    const ly = lPos.getY(i);
    lPos.setZ(i, -(lx * lx + ly * ly) * 0.22);
  }
  leafGeo.computeVertexNormals();

  const sharedFlowerFruitGeos: SharedFlowerFruitGeos = {
    peduncleGeo: new THREE.CylinderGeometry(0.011, 0.014, 0.16, 6),
    spatheGeo: new THREE.ConeGeometry(0.046, 0.085, 7),
    flowerSpikeGeo: new THREE.CylinderGeometry(0.014, 0.009, 0.38, 6),
    fruitPeduncleGeo: new THREE.CylinderGeometry(0.014, 0.017, 0.19, 6),
    fruitSpikeGeo: new THREE.CapsuleGeometry(0.028, 0.36, 4, 8),
  };

  // Geometría compartida para los anillos nodales (tabiques huecos) del interior del tallo
  const sharedNodalRingGeo = new THREE.TorusGeometry(0.84, 0.135, 6, isCompactDevice ? 12 : 18);

  // Base común sobre el cuello de la raíz (-0,14 m -> 0,52 m)
  const baseStemData = createTaperedLimbGeometry(
    [new THREE.Vector3(0, -0.14, 0), new THREE.Vector3(0, 0.18, 0.01), new THREE.Vector3(0, cutY, 0.0)],
    0.37,
    0.29,
    isCompactDevice ? 9 : 13,
    isCompactDevice ? 7 : 10,
    0
  );

  // Corte de poda oblicuo (usado en la etapa 1 «Se reitera»)
  const cutCapGeo = new THREE.CylinderGeometry(0.245, 0.275, 0.08, 16);

  // Tronco único delgado y joven de la etapa 0 («Brota»)
  const saplingRadii: TrunkAxisRadii = { rStart: 0.11, rEnd: 0.032 };
  const saplingTrunkData = createTaperedLimbGeometry(
    [
      new THREE.Vector3(0.0, cutY - 0.02, 0.0),
      new THREE.Vector3(-0.02, 1.45, 0.02),
      new THREE.Vector3(0.02, 2.45, -0.01),
      new THREE.Vector3(0.01, 3.45, -0.02),
    ],
    saplingRadii.rStart,
    saplingRadii.rEnd,
    isCompactDevice ? 8 : 11,
    isCompactDevice ? 14 : 20,
    cutY
  );

  const saplingTwigSpecs: [THREE.Vector3[], number, number][] = [
    [[saplingTrunkData.worldCurve.getPointAt(0.76), new THREE.Vector3(-0.42, 3.05, 0.28), new THREE.Vector3(-0.76, 3.38, 0.46)], 0.032, 0.012],
    [[saplingTrunkData.worldCurve.getPointAt(0.82), new THREE.Vector3(0.44, 3.18, -0.26), new THREE.Vector3(0.78, 3.48, -0.44)], 0.03, 0.012],
    [[saplingTrunkData.worldCurve.getPointAt(0.88), new THREE.Vector3(0.18, 3.42, 0.42), new THREE.Vector3(0.32, 3.72, 0.72)], 0.026, 0.01],
    [[saplingTrunkData.worldCurve.getPointAt(0.92), new THREE.Vector3(-0.22, 3.52, -0.38), new THREE.Vector3(-0.36, 3.82, -0.64)], 0.024, 0.01],
  ];
  const saplingTwigs = saplingTwigSpecs.map(([pts, r0, r1]) => ({
    ...createTaperedLimbGeometry(pts, r0, r1, 5, 7, cutY),
    r0,
    r1,
  }));
  const saplingTips: THREE.Vector3[] = [
    ...saplingTwigs.map((tw) => tw.worldCurve.getPointAt(1)),
    saplingTrunkData.worldCurve.getPointAt(1),
  ];

  // Callo basal + dos troncos reiterados (~4:3 DAP) + 12 ramas en candelabro
  const callusGeo = new THREE.SphereGeometry(0.25, 12, 9);
  callusGeo.scale(1.38, 0.72, 1.02);

  const axisARadii: TrunkAxisRadii = { rStart: 0.212, rEnd: 0.088 };
  const axisAData = createTaperedLimbGeometry(
    [
      new THREE.Vector3(-0.09, 0.44, 0.02),
      new THREE.Vector3(-0.42, 1.85, 0.11),
      new THREE.Vector3(-0.78, 3.8, 0.14),
      new THREE.Vector3(-1.02, 5.75, 0.04),
      new THREE.Vector3(-0.98, 7.65, -0.1),
    ],
    axisARadii.rStart,
    axisARadii.rEnd,
    isCompactDevice ? 9 : 13,
    isCompactDevice ? 20 : 28,
    cutY
  );

  const axisBRadii: TrunkAxisRadii = { rStart: 0.162, rEnd: 0.072 };
  const axisBData = createTaperedLimbGeometry(
    [
      new THREE.Vector3(0.09, 0.46, -0.02),
      new THREE.Vector3(0.45, 1.85, -0.1),
      new THREE.Vector3(0.82, 3.8, -0.05),
      new THREE.Vector3(1.06, 5.75, 0.08),
      new THREE.Vector3(1.02, 7.65, 0.16),
    ],
    axisBRadii.rStart,
    axisBRadii.rEnd,
    isCompactDevice ? 8 : 12,
    isCompactDevice ? 20 : 28,
    cutY
  );

  const secondarySpecs: [THREE.Vector3[], number, number][] = [
    // Copa Eje A (19,3 cm DAP)
    [[axisAData.worldCurve.getPointAt(0.72), new THREE.Vector3(-1.95, 6.38, 0.66), new THREE.Vector3(-2.72, 7.08, 1.15)], 0.092, 0.036],
    [[axisAData.worldCurve.getPointAt(0.79), new THREE.Vector3(-2.08, 6.86, -0.82), new THREE.Vector3(-2.78, 7.55, -1.42)], 0.088, 0.034],
    [[axisAData.worldCurve.getPointAt(0.85), new THREE.Vector3(-1.12, 7.52, 1.02), new THREE.Vector3(-1.25, 8.22, 1.65)], 0.082, 0.032],
    [[axisAData.worldCurve.getPointAt(0.92), new THREE.Vector3(-1.52, 7.98, 0.08), new THREE.Vector3(-1.95, 8.58, 0.18)], 0.076, 0.028],
    [[axisAData.worldCurve.getPointAt(0.76), new THREE.Vector3(-0.36, 6.68, 0.78), new THREE.Vector3(0.12, 7.38, 1.32)], 0.075, 0.028],
    [[axisAData.worldCurve.getPointAt(0.95), new THREE.Vector3(-0.35, 8.14, -0.48), new THREE.Vector3(0.18, 8.62, -0.78)], 0.072, 0.028],
    // Copa Eje B (14,8 cm DAP)
    [[axisBData.worldCurve.getPointAt(0.72), new THREE.Vector3(1.98, 6.32, 0.78), new THREE.Vector3(2.75, 6.95, 1.28)], 0.082, 0.032],
    [[axisBData.worldCurve.getPointAt(0.79), new THREE.Vector3(2.12, 6.82, -0.62), new THREE.Vector3(2.86, 7.42, -1.24)], 0.08, 0.03],
    [[axisBData.worldCurve.getPointAt(0.86), new THREE.Vector3(1.58, 7.52, 0.78), new THREE.Vector3(2.05, 8.22, 1.18)], 0.074, 0.028],
    [[axisBData.worldCurve.getPointAt(0.93), new THREE.Vector3(1.52, 7.98, -0.18), new THREE.Vector3(1.92, 8.58, -0.42)], 0.068, 0.026],
    [[axisBData.worldCurve.getPointAt(0.75), new THREE.Vector3(0.38, 6.62, -0.82), new THREE.Vector3(-0.18, 7.28, -1.48)], 0.072, 0.028],
    [[axisBData.worldCurve.getPointAt(0.94), new THREE.Vector3(0.42, 8.12, 0.34), new THREE.Vector3(-0.12, 8.62, 0.45)], 0.068, 0.026],
  ];

  const branchTips: THREE.Vector3[] = [];
  const secondaryLimbs = secondarySpecs.map(([pts, r0, r1]) => {
    const built = createTaperedLimbGeometry(
      pts,
      r0,
      r1,
      isCompactDevice ? 5 : 7,
      isCompactDevice ? 8 : 11,
      cutY
    );
    branchTips.push(built.worldCurve.getPointAt(1));
    branchTips.push(built.worldCurve.getPointAt(0.68));
    return { ...built, r0, r1 };
  });
  branchTips.push(axisAData.worldCurve.getPointAt(1));
  branchTips.push(axisBData.worldCurve.getPointAt(1));

  // Pre-cálculo de distribución foliar común para copas reiteradas (Etapas 1-3)
  const leavesPerTip = isCompactDevice ? 4 : 6;
  const twinLeafCount = branchTips.length * leavesPerTip;
  const basePalette = ['#8ec998', '#a4dbac', '#bce5c2', '#d2ead6', '#7ab585'];
  const leafSenescentColor = new THREE.Color('#c8d4cc');
  const leafTemplates: {
    lx: number;
    ly: number;
    lz: number;
    rx: number;
    ry: number;
    rz: number;
    scale: number;
    color: THREE.Color;
  }[] = [];

  let lIdx = 0;
  for (const tip of branchTips) {
    for (let k = 0; k < leavesPerTip; k++) {
      const phi = (k / leavesPerTip) * Math.PI * 2 + Math.random() * 0.55;
      const spread = 0.25 + Math.random() * 0.68;
      const lift = (Math.random() - 0.35) * 0.55;
      const col = new THREE.Color(basePalette[lIdx % basePalette.length]).offsetHSL(
        (Math.random() - 0.5) * 0.03,
        (Math.random() - 0.5) * 0.06,
        (Math.random() - 0.5) * 0.07
      );
      leafTemplates.push({
        lx: tip.x + Math.cos(phi) * spread,
        ly: tip.y - cutY + lift,
        lz: tip.z + Math.sin(phi) * spread,
        rx: -Math.PI * 0.5 + (Math.random() - 0.5) * 0.72,
        ry: phi + Math.random() * 0.6,
        rz: (Math.random() - 0.5) * 0.65,
        scale: 0.68 + Math.random() * 0.62,
        color: col,
      });
      lIdx++;
    }
  }

  const dummy = new THREE.Object3D();

  const makeBarkMat = (tint = '#ffffff') =>
    new THREE.MeshStandardMaterial({
      map: barkTex.map,
      roughnessMap: barkTex.roughnessMap,
      color: tint,
      roughness: 0.88,
      metalness: 0.04,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });

  const makeLeafMat = (baseOpacity: number) =>
    new THREE.MeshStandardMaterial({
      map: leafTex,
      alphaTest: 0.3,
      side: THREE.DoubleSide,
      roughness: 0.52,
      metalness: 0.03,
      emissive: new THREE.Color('#2d563c'),
      emissiveIntensity: 0.26,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: baseOpacity > 0.55,
    });

  const makeTrunkMesh = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[]) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadows;
    mesh.receiveShadow = castShadows;
    mesh.userData = { isTrunk: true };
    return mesh;
  };

  // --- ETAPA 0: «BROTA» (un solo tronco delgado y joven, sin bifurcación) ---
  const buildStage0Brota = (): StageTreeForm => {
    const group = new THREE.Group();
    const barkMat = makeBarkMat('#c8d0be');
    const leafMat = makeLeafMat(1.0);
    const barkMeshes: THREE.Mesh[] = [];
    const lidarSamples: LidarSample[] = [];

    const baseScaleXZ = 0.38;
    const baseMesh = makeTrunkMesh(baseStemData.geo, barkMat);
    baseMesh.scale.set(baseScaleXZ, 1.0, baseScaleXZ);
    group.add(baseMesh);
    barkMeshes.push(baseMesh);

    const upper = new THREE.Group();
    upper.position.set(0, cutY, 0);
    const stemMesh = makeTrunkMesh(saplingTrunkData.geo, barkMat);
    upper.add(stemMesh);
    barkMeshes.push(stemMesh);
    for (const tw of saplingTwigs) {
      const m = makeTrunkMesh(tw.geo, barkMat);
      upper.add(m);
      barkMeshes.push(m);
    }

    const sapLeavesPerTip = isCompactDevice ? 3 : 4;
    const sapLeafCount = saplingTips.length * sapLeavesPerTip;
    const sapLeaves = new THREE.InstancedMesh(leafGeo, leafMat, sapLeafCount);
    sapLeaves.castShadow = castShadows;
    sapLeaves.receiveShadow = castShadows;
    let sIdx = 0;
    for (const tip of saplingTips) {
      for (let k = 0; k < sapLeavesPerTip; k++) {
        const phi = (k / sapLeavesPerTip) * Math.PI * 2 + Math.random() * 0.6;
        const spread = 0.14 + Math.random() * 0.32;
        const lift = (Math.random() - 0.3) * 0.26;
        const lx = tip.x + Math.cos(phi) * spread;
        const ly = tip.y - cutY + lift;
        const lz = tip.z + Math.sin(phi) * spread;

        dummy.position.set(lx, ly, lz);
        dummy.rotation.set(
          -Math.PI * 0.5 + (Math.random() - 0.5) * 0.65,
          phi + Math.random() * 0.5,
          (Math.random() - 0.5) * 0.55
        );
        const sc = 0.38 + Math.random() * 0.26;
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        sapLeaves.setMatrixAt(sIdx, dummy.matrix);

        const col = new THREE.Color('#9cd4a4').offsetHSL(
          (Math.random() - 0.5) * 0.03,
          0.04,
          (Math.random() - 0.5) * 0.08
        );
        sapLeaves.setColorAt(sIdx, col);
        sIdx++;
      }
    }
    sapLeaves.instanceMatrix.needsUpdate = true;
    if (sapLeaves.instanceColor) sapLeaves.instanceColor.needsUpdate = true;
    upper.add(sapLeaves);
    group.add(upper);

    appendLimbLidarSamples(lidarSamples, baseStemData.localCurve, 0.37, 0.29, Math.max(20, Math.round(74 * lidarDensity)), '#d2be96', baseScaleXZ, 1.0, 0, 0.0, 1.0);
    appendLimbLidarSamples(lidarSamples, saplingTrunkData.localCurve, saplingRadii.rStart, saplingRadii.rEnd, Math.max(105, Math.round(340 * lidarDensity)), '#b4dba8', 1.0, 1.0, cutY, 0.0, 1.02);
    for (const tw of saplingTwigs) {
      appendLimbLidarSamples(lidarSamples, tw.localCurve, tw.r0, tw.r1, Math.max(16, Math.round(48 * lidarDensity)), '#c2d9ae', 1.0, 1.0, cutY, 0.0, 0.94, 0.7);
    }

    // Cavidad interior translúcida + anillos nodales para la vista «Dentro del tronco»
    const interiorUniforms = createInteriorCavityUniforms();
    const interiorWallMat = createInteriorWallMaterial(interiorUniforms);
    const interiorRingMat = createNodalRingMaterial(interiorUniforms);
    const interiorGroup = new THREE.Group();
    interiorGroup.visible = false;

    const innerBase = new THREE.Mesh(baseStemData.geo, interiorWallMat);
    innerBase.scale.set(baseScaleXZ, 1.0, baseScaleXZ);
    innerBase.renderOrder = 2;
    interiorGroup.add(innerBase);

    const innerUpper = new THREE.Group();
    innerUpper.position.set(0, cutY, 0);
    const innerStem = new THREE.Mesh(saplingTrunkData.geo, interiorWallMat);
    innerStem.renderOrder = 2;
    innerUpper.add(innerStem);
    interiorGroup.add(innerUpper);

    const nodalRings = buildStageNodalRings(
      sharedNodalRingGeo,
      interiorRingMat,
      baseStemData.worldCurve,
      baseScaleXZ,
      [{ curve: saplingTrunkData.worldCurve, radii: saplingRadii }],
      1.0,
      1.0,
      cutY
    );
    interiorGroup.add(nodalRings);
    group.add(interiorGroup);

    const singleAxis = bakeStageAxisPath(
      baseStemData.worldCurve,
      baseScaleXZ,
      saplingTrunkData.worldCurve,
      saplingRadii,
      1.0,
      1.0,
      cutY
    );

    return {
      stageIndex: 0,
      group,
      barkMaterials: [barkMat],
      foliageMaterials: [{ mat: leafMat, baseOpacity: 1.0 }],
      barkMeshes,
      junctionMeshes: [],
      interiorGroup,
      interiorUniforms,
      lidarSamples,
      axes: [singleAxis],
      height: 3.45,
      rootScale: 0.45,
      tiltZ: 0,
      isTwin: false,
    };
  };

  // --- ETAPAS 1, 2 Y 3: ÁRBOL REITERADO EN DOS EJES ---
  interface TwinStageConfig {
    stageIndex: number;
    baseScaleXZ: number;
    twinScaleXZ: number;
    twinScaleY: number;
    tiltZ: number;
    rootScale: number;
    showPruningCut: boolean;
    showCallus: boolean;
    showFlowersFruits: boolean;
    flowerBaseOpacity: number;
    senescentLeaves: boolean;
    leafBaseOpacity: number;
    leafScaleMult: number;
    barkTint?: string;
  }

  const flowerTipCoords: [number, number, number][] = [
    [-2.05, 6.72 - cutY, 0.78],
    [-1.45, 7.62 - cutY, -0.58],
    [-0.38, 7.22 - cutY, 0.92],
    [1.72, 6.68 - cutY, 0.72],
    [1.92, 7.12 - cutY, -0.78],
    [0.52, 7.64 - cutY, 0.44],
  ];
  const fruitTipCoords: [number, number, number][] = [
    [-2.28, 7.12 - cutY, -0.82],
    [-1.12, 7.98 - cutY, 1.12],
    [2.18, 6.84 - cutY, 0.94],
    [1.38, 7.82 - cutY, -0.25],
    [-0.22, 7.85 - cutY, -0.68],
  ];

  const buildTwinStage = (cfg: TwinStageConfig): StageTreeForm => {
    const group = new THREE.Group();
    const barkMat = makeBarkMat(cfg.barkTint ?? '#ffffff');
    const barkMaterials: THREE.MeshStandardMaterial[] = [barkMat];
    const foliageMaterials: { mat: THREE.MeshStandardMaterial; baseOpacity: number }[] = [];
    const barkMeshes: THREE.Mesh[] = [];
    const junctionMeshes: THREE.Mesh[] = [];
    const lidarSamples: LidarSample[] = [];

    const baseMesh = makeTrunkMesh(baseStemData.geo, barkMat);
    baseMesh.scale.set(cfg.baseScaleXZ, 1.0, cfg.baseScaleXZ);
    group.add(baseMesh);
    barkMeshes.push(baseMesh);

    if (cfg.showPruningCut) {
      const cutTopMat = new THREE.MeshStandardMaterial({
        map: cutTex,
        roughness: 0.78,
        metalness: 0.04,
        transparent: true,
        opacity: 1.0,
        depthWrite: true,
      });
      barkMaterials.push(cutTopMat);
      const cutCap = makeTrunkMesh(cutCapGeo, [barkMat, cutTopMat, barkMat]);
      cutCap.position.set(0, cutY + 0.02, 0);
      cutCap.rotation.z = -0.22;
      cutCap.scale.set(cfg.baseScaleXZ * 0.95, 1.0, cfg.baseScaleXZ * 0.95);
      group.add(cutCap);
      barkMeshes.push(cutCap);
      junctionMeshes.push(cutCap);
    }

    if (cfg.showCallus) {
      const callus = makeTrunkMesh(callusGeo, barkMat);
      callus.position.set(0, cutY - 0.02, 0);
      callus.scale.set(cfg.baseScaleXZ, 1.0, cfg.baseScaleXZ);
      group.add(callus);
      barkMeshes.push(callus);
      junctionMeshes.push(callus);
    }

    const upper = new THREE.Group();
    upper.position.set(0, cutY, 0);
    upper.scale.set(cfg.twinScaleXZ, cfg.twinScaleY, cfg.twinScaleXZ);

    const axisAMesh = makeTrunkMesh(axisAData.geo, barkMat);
    const axisBMesh = makeTrunkMesh(axisBData.geo, barkMat);
    upper.add(axisAMesh, axisBMesh);
    barkMeshes.push(axisAMesh, axisBMesh);

    for (const limb of secondaryLimbs) {
      const m = makeTrunkMesh(limb.geo, barkMat);
      upper.add(m);
      barkMeshes.push(m);
    }

    // Copa de hojas palmeadas instanciadas
    const leafMat = makeLeafMat(cfg.leafBaseOpacity);
    foliageMaterials.push({ mat: leafMat, baseOpacity: cfg.leafBaseOpacity });
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, twinLeafCount);
    leaves.castShadow = castShadows;
    leaves.receiveShadow = castShadows;

    for (let i = 0; i < leafTemplates.length; i++) {
      const lt = leafTemplates[i];
      const sc = lt.scale * cfg.leafScaleMult * (cfg.senescentLeaves && i % 3 === 0 ? 0.55 : 1.0);
      dummy.position.set(lt.lx, lt.ly, lt.lz);
      dummy.rotation.set(lt.rx, lt.ry, lt.rz);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);

      const col = cfg.senescentLeaves
        ? lt.color.clone().lerp(leafSenescentColor, 0.52)
        : lt.color.clone();
      leaves.setColorAt(i, col);
    }
    leaves.instanceMatrix.needsUpdate = true;
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    upper.add(leaves);

    // Inflorescencias e infrutescencias (Etapas 2 y 3 si FLORES_Y_FRUTOS = true)
    if (FLORES_Y_FRUTOS && cfg.showFlowersFruits && cfg.flowerBaseOpacity > 0) {
      const ff = createInstancedFlowersAndFruits(
        sharedFlowerFruitGeos,
        flowerTipCoords,
        fruitTipCoords,
        cfg.flowerBaseOpacity,
        isCompactDevice
      );
      upper.add(ff.group);
      for (const m of ff.materials) {
        foliageMaterials.push({ mat: m, baseOpacity: cfg.flowerBaseOpacity });
      }
    }

    group.add(upper);

    // Puntos LiDAR precalculados para base, corte, dos ejes huecos y ramas en candelabro
    appendLimbLidarSamples(lidarSamples, baseStemData.localCurve, 0.37, 0.29, Math.max(26, Math.round(105 * lidarDensity)), '#d2be96', cfg.baseScaleXZ, 1.0, 0, 0.0, 1.0);
    if (cfg.showPruningCut) {
      const cutCol = new THREE.Color('#f0e2c2');
      const cutPts = Math.max(18, Math.round(54 * lidarDensity));
      for (let i = 0; i < cutPts; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = (0.06 + Math.random() * 0.16) * cfg.baseScaleXZ;
        lidarSamples.push({
          pos: new THREE.Vector3(Math.cos(a) * r, cutY + 0.04, Math.sin(a) * r),
          col: cutCol.clone().offsetHSL((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.12),
          size: 0.78 + Math.random() * 0.46,
          canopyWeight: 0.2,
        });
      }
    }
    appendLimbLidarSamples(lidarSamples, axisAData.localCurve, axisARadii.rStart, axisARadii.rEnd, Math.max(150, Math.round(540 * lidarDensity)), '#cee2b4', cfg.twinScaleXZ, cfg.twinScaleY, cutY, 0.0, 1.04);
    appendLimbLidarSamples(lidarSamples, axisBData.localCurve, axisBRadii.rStart, axisBRadii.rEnd, Math.max(130, Math.round(460 * lidarDensity)), '#bee4bc', cfg.twinScaleXZ, cfg.twinScaleY, cutY, 0.0, 1.04);
    for (const limb of secondaryLimbs) {
      appendLimbLidarSamples(lidarSamples, limb.localCurve, limb.r0, limb.r1, Math.max(28, Math.round(92 * lidarDensity)), '#c2d9ae', cfg.twinScaleXZ, cfg.twinScaleY, cutY, 0.0, 0.94, 0.72);
    }

    // Cavidad interior translúcida de base + dos ejes reiterados + anillos de los nudos
    const interiorUniforms = createInteriorCavityUniforms();
    const interiorWallMat = createInteriorWallMaterial(interiorUniforms);
    const interiorRingMat = createNodalRingMaterial(interiorUniforms);
    const interiorGroup = new THREE.Group();
    interiorGroup.visible = false;

    const innerBase = new THREE.Mesh(baseStemData.geo, interiorWallMat);
    innerBase.scale.set(cfg.baseScaleXZ, 1.0, cfg.baseScaleXZ);
    innerBase.renderOrder = 2;
    interiorGroup.add(innerBase);

    const innerUpper = new THREE.Group();
    innerUpper.position.set(0, cutY, 0);
    innerUpper.scale.set(cfg.twinScaleXZ, cfg.twinScaleY, cfg.twinScaleXZ);
    const innerAxisA = new THREE.Mesh(axisAData.geo, interiorWallMat);
    const innerAxisB = new THREE.Mesh(axisBData.geo, interiorWallMat);
    innerAxisA.renderOrder = 2;
    innerAxisB.renderOrder = 2;
    innerUpper.add(innerAxisA, innerAxisB);
    interiorGroup.add(innerUpper);

    const nodalRings = buildStageNodalRings(
      sharedNodalRingGeo,
      interiorRingMat,
      baseStemData.worldCurve,
      cfg.baseScaleXZ,
      [
        { curve: axisAData.worldCurve, radii: axisARadii },
        { curve: axisBData.worldCurve, radii: axisBRadii },
      ],
      cfg.twinScaleXZ,
      cfg.twinScaleY,
      cutY
    );
    interiorGroup.add(nodalRings);
    group.add(interiorGroup);

    // Trayectorias huecas O(1) para hormigas y líneas acústicas internas
    const axisA = bakeStageAxisPath(
      baseStemData.worldCurve,
      cfg.baseScaleXZ,
      axisAData.worldCurve,
      axisARadii,
      cfg.twinScaleXZ,
      cfg.twinScaleY,
      cutY
    );
    const axisB = bakeStageAxisPath(
      baseStemData.worldCurve,
      cfg.baseScaleXZ,
      axisBData.worldCurve,
      axisBRadii,
      cfg.twinScaleXZ,
      cfg.twinScaleY,
      cutY
    );

    return {
      stageIndex: cfg.stageIndex,
      group,
      barkMaterials,
      foliageMaterials,
      barkMeshes,
      junctionMeshes,
      interiorGroup,
      interiorUniforms,
      lidarSamples,
      axes: [axisA, axisB],
      height: cutY + (7.65 - cutY) * cfg.twinScaleY,
      rootScale: cfg.rootScale,
      tiltZ: cfg.tiltZ,
      isTwin: true,
    };
  };

  const stage0 = buildStage0Brota();
  const stage1 = buildTwinStage({
    stageIndex: 1,
    baseScaleXZ: 0.68,
    twinScaleXZ: 0.48,
    twinScaleY: 0.56,
    tiltZ: 0,
    rootScale: 0.72,
    showPruningCut: true,
    showCallus: false,
    showFlowersFruits: false,
    flowerBaseOpacity: 0,
    senescentLeaves: false,
    leafBaseOpacity: 1.0,
    leafScaleMult: 0.82,
    barkTint: '#d8ddd2',
  });
  const stage2 = buildTwinStage({
    stageIndex: 2,
    baseScaleXZ: 1.0,
    twinScaleXZ: 1.0,
    twinScaleY: 1.0,
    tiltZ: 0,
    rootScale: 1.0,
    showPruningCut: false,
    showCallus: true,
    showFlowersFruits: true,
    flowerBaseOpacity: 1.0,
    senescentLeaves: false,
    leafBaseOpacity: 1.0,
    leafScaleMult: 1.0,
  });
  const stage3 = buildTwinStage({
    stageIndex: 3,
    baseScaleXZ: 1.18,
    twinScaleXZ: 1.18,
    twinScaleY: 1.0,
    tiltZ: 0.14,
    rootScale: 1.08,
    showPruningCut: false,
    showCallus: true,
    showFlowersFruits: true,
    flowerBaseOpacity: 0.55,
    senescentLeaves: true,
    leafBaseOpacity: 0.86,
    leafScaleMult: 0.94,
    barkTint: '#d0cac0',
  });

  const stageForms: [StageTreeForm, StageTreeForm, StageTreeForm, StageTreeForm] = [
    stage0,
    stage1,
    stage2,
    stage3,
  ];
  for (const sf of stageForms) {
    treeRoot.add(sf.group);
  }

  // ============================================================================
  // RAÍCES, MICORRIZAS, MICELIO Y HONGOS ESTRELLA (Geastrum) — COMPARTIDOS
  // ============================================================================
  const rootCurves: THREE.CatmullRomCurve3[] = [];
  const allRootCurves: THREE.CatmullRomCurve3[] = [];
  const myceliumCurves: THREE.CatmullRomCurve3[] = [];
  const rootLidarSamples: LidarSample[] = [];

  const primaryRootMat = new THREE.MeshStandardMaterial({
    color: '#7c624c',
    emissive: '#281d14',
    emissiveIntensity: 0.24,
    roughness: 0.9,
    metalness: 0.03,
    transparent: true,
    opacity: 0.96,
    depthWrite: true,
  });

  const fineRootMat = new THREE.MeshStandardMaterial({
    color: '#9a7b5d',
    emissive: '#352617',
    emissiveIntensity: 0.28,
    roughness: 0.85,
    metalness: 0.02,
    transparent: true,
    opacity: 0.88,
    depthWrite: true,
  });

  const addTaperedRoot = (
    pts: THREE.Vector3[],
    rStart: number,
    rEnd: number,
    mat: THREE.MeshStandardMaterial,
    tubularSegs: number,
    radialSegs: number,
    registerCurve: boolean,
    lidarCount: number
  ): THREE.CatmullRomCurve3 => {
    const curve = new THREE.CatmullRomCurve3(pts);
    if (registerCurve) rootCurves.push(curve);
    allRootCurves.push(curve);

    const geo = new THREE.TubeGeometry(curve, tubularSegs, 1, radialSegs, false);
    const posAttr = geo.attributes.position;
    const v = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      curve.getPointAt(t, c);
      const r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.72));
      for (let j = 0; j <= radialSegs; j++) {
        const iIdx = i * (radialSegs + 1) + j;
        v.fromBufferAttribute(posAttr, iIdx).sub(c).multiplyScalar(r).add(c);
        posAttr.setXYZ(iIdx, v.x, v.y, v.z);
      }
    }
    geo.computeVertexNormals();
    rootsGroup.add(new THREE.Mesh(geo, mat));

    if (lidarCount > 0) {
      const warmCol = new THREE.Color('#d89c62');
      const deepWaterCol = new THREE.Color('#4db2dc');
      const mycoGlowCol = new THREE.Color('#f0d89a');
      const scaled = Math.max(6, Math.round(lidarCount * lidarDensity));
      const upRef = new THREE.Vector3(0, 1, 0);
      const sideA = new THREE.Vector3();
      const sideB = new THREE.Vector3();

      for (let s = 0; s < scaled; s++) {
        const t = Math.random();
        const pt = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t).normalize();
        const rad = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.72));

        if (Math.abs(tangent.dot(upRef)) > 0.92) {
          sideA.set(1, 0, 0).cross(tangent).normalize();
        } else {
          sideA.copy(upRef).cross(tangent).normalize();
        }
        sideB.copy(tangent).cross(sideA).normalize();

        const theta = Math.random() * Math.PI * 2;
        const shellR = rad * (0.92 + Math.random() * 0.28) + 0.014;
        const pos = pt
          .clone()
          .addScaledVector(sideA, Math.cos(theta) * shellR)
          .addScaledVector(sideB, Math.sin(theta) * shellR);

        const depthMix = THREE.MathUtils.clamp((-pt.y - 1.0) / 2.3, 0, 1);
        const col = warmCol.clone().lerp(deepWaterCol, depthMix);
        if (!registerCurve) {
          col.lerp(mycoGlowCol, 0.42);
        }
        col.offsetHSL((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.1);

        rootLidarSamples.push({
          pos,
          col,
          size: (registerCurve ? 0.72 : 0.58) + Math.random() * 0.48,
          isSubsoil: 1,
        });
      }
    }
    return curve;
  };

  const primaryRootPaths: [THREE.Vector3[], number, number][] = [
    [[new THREE.Vector3(0, 0.12, 0), new THREE.Vector3(-0.35, -0.85, 0.25), new THREE.Vector3(-0.22, -1.95, 0.48), new THREE.Vector3(-0.08, -3.15, 0.62)], 0.26, 0.045],
    [[new THREE.Vector3(-0.14, 0.08, 0.1), new THREE.Vector3(-1.12, -0.62, 0.68), new THREE.Vector3(-2.18, -1.35, 1.28), new THREE.Vector3(-3.05, -2.08, 1.62)], 0.25, 0.042],
    [[new THREE.Vector3(0.15, 0.08, -0.1), new THREE.Vector3(1.16, -0.58, -0.48), new THREE.Vector3(2.24, -1.42, -0.98), new THREE.Vector3(3.15, -2.12, -1.3)], 0.24, 0.042],
    [[new THREE.Vector3(0.1, 0.05, 0.15), new THREE.Vector3(0.88, -0.92, 1.08), new THREE.Vector3(1.78, -1.85, 1.68), new THREE.Vector3(2.28, -2.72, 2.12)], 0.23, 0.04],
    [[new THREE.Vector3(-0.12, 0.05, -0.15), new THREE.Vector3(-0.98, -0.82, -0.96), new THREE.Vector3(-1.98, -1.75, -1.58), new THREE.Vector3(-2.68, -2.58, -1.86)], 0.23, 0.04],
    [[new THREE.Vector3(0.06, 0.02, 0.06), new THREE.Vector3(0.45, -1.2, -0.56), new THREE.Vector3(0.68, -2.42, -0.96), new THREE.Vector3(0.42, -3.22, -0.52)], 0.21, 0.038],
    [[new THREE.Vector3(-0.12, 0.04, 0.02), new THREE.Vector3(-1.55, -0.44, -0.25), new THREE.Vector3(-2.88, -0.96, -0.38)], 0.21, 0.036],
    [[new THREE.Vector3(0.12, 0.04, 0.02), new THREE.Vector3(1.52, -0.46, 0.35), new THREE.Vector3(2.85, -1.04, 0.58)], 0.21, 0.036],
  ];

  const fineRootTips: THREE.Vector3[] = [];
  const fineRootMids: THREE.Vector3[] = [];

  for (let pIdx = 0; pIdx < primaryRootPaths.length; pIdx++) {
    const [pts, r0, r1] = primaryRootPaths[pIdx];
    const mainCurve = addTaperedRoot(
      pts,
      r0,
      r1,
      primaryRootMat,
      isCompactDevice ? 12 : 16,
      isCompactDevice ? 6 : 8,
      true,
      100
    );

    const branchTValues = isCompactDevice ? [0.42, 0.74] : [0.34, 0.62, 0.84];
    for (let b = 0; b < branchTValues.length; b++) {
      const bt = branchTValues[b];
      const origin = mainCurve.getPointAt(bt);
      const tangent = mainCurve.getTangentAt(bt);
      const sideSign = (pIdx + b) % 2 === 0 ? 1 : -1;
      const perp = new THREE.Vector3(-tangent.z * sideSign, -0.35, tangent.x * sideSign).normalize();
      const len = 0.75 + ((pIdx * 13 + b * 7) % 5) * 0.16;

      const mid = origin
        .clone()
        .addScaledVector(perp, len * 0.55)
        .add(new THREE.Vector3(0, -0.22 - b * 0.08, 0));
      const tip = origin
        .clone()
        .addScaledVector(perp, len)
        .addScaledVector(tangent, 0.35)
        .add(new THREE.Vector3(0, -0.48 - b * 0.1, 0));

      const fineCurve = addTaperedRoot(
        [origin, mid, tip],
        0.048 - b * 0.008,
        0.011,
        fineRootMat,
        isCompactDevice ? 8 : 10,
        5,
        false,
        24
      );
      fineRootMids.push(fineCurve.getPointAt(0.55));
      fineRootTips.push(tip);

      if (!isCompactDevice && b >= 1) {
        const subOrigin = fineCurve.getPointAt(0.55);
        const subTip = subOrigin.clone().add(
          new THREE.Vector3(
            sideSign * 0.32 + Math.sin(pIdx * 2.1 + b) * 0.25,
            -0.32,
            Math.cos(pIdx * 1.7 + b) * 0.35
          )
        );
        const subMid = subOrigin.clone().lerp(subTip, 0.5).add(new THREE.Vector3(0, -0.06, 0));
        addTaperedRoot([subOrigin, subMid, subTip], 0.018, 0.006, fineRootMat, 6, 4, false, 10);
        fineRootTips.push(subTip);
      }
    }
  }

  // Micorrizas y red de micelio subterráneo
  const mycorrhizaMat = new THREE.LineBasicMaterial({
    color: '#f5dfa6',
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const mycLineMat = new THREE.LineBasicMaterial({
    color: '#e8c48e',
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const mycoSegCoords: number[] = [];
  for (let i = 0; i < fineRootTips.length; i++) {
    const tip = fineRootTips[i];
    const filaments = isCompactDevice ? 3 : 5;
    for (let f = 0; f < filaments; f++) {
      const ang = (f / filaments) * Math.PI * 2 + i * 0.9;
      const spread = 0.26 + ((i * 11 + f * 5) % 6) * 0.07;
      const drop = -0.08 - (f % 3) * 0.1;
      const pEnd = new THREE.Vector3(
        tip.x + Math.cos(ang) * spread,
        tip.y + drop,
        tip.z + Math.sin(ang) * spread
      );
      mycoSegCoords.push(tip.x, tip.y, tip.z, pEnd.x, pEnd.y, pEnd.z);
    }

    const nextTip = fineRootTips[(i + 1) % fineRootTips.length];
    if (tip.distanceTo(nextTip) < 2.9) {
      const bridgeMid = tip.clone().lerp(nextTip, 0.5).add(new THREE.Vector3(0, -0.14, 0));
      const bridgeCurve = new THREE.CatmullRomCurve3([tip, bridgeMid, nextTip]);
      myceliumCurves.push(bridgeCurve);
      const bGeo = new THREE.BufferGeometry().setFromPoints(bridgeCurve.getPoints(12));
      subsoilWorldGroup.add(new THREE.Line(bGeo, mycorrhizaMat));
    }
  }
  if (mycoSegCoords.length > 0) {
    const mycoGeo = new THREE.BufferGeometry();
    mycoGeo.setAttribute('position', new THREE.Float32BufferAttribute(mycoSegCoords, 3));
    subsoilWorldGroup.add(new THREE.LineSegments(mycoGeo, mycorrhizaMat));
  }

  const extraMyceliumCount = isCompactDevice ? 10 : 16;
  for (let i = 0; i < extraMyceliumCount; i++) {
    const anchor = fineRootMids[i % fineRootMids.length] ?? new THREE.Vector3(0, -0.8, 0);
    const ang = Math.atan2(anchor.z, anchor.x) + (Math.random() - 0.5) * 0.55;
    const dist = 2.2 + Math.random() * 2.5;
    const p1 = anchor.clone().lerp(
      new THREE.Vector3(
        Math.cos(ang + 0.22) * dist * 0.65,
        anchor.y - 0.35 - Math.random() * 0.45,
        Math.sin(ang + 0.22) * dist * 0.65
      ),
      0.58
    );
    const p2 = new THREE.Vector3(
      Math.cos(ang) * dist,
      Math.max(-2.9, anchor.y - 0.55 - Math.random() * 0.65),
      Math.sin(ang) * dist
    );
    const curve = new THREE.CatmullRomCurve3([anchor.clone(), p1, p2]);
    myceliumCurves.push(curve);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(16));
    subsoilWorldGroup.add(new THREE.Line(lineGeo, mycLineMat));
  }

  const pulsesPerCurve = isCompactDevice ? 2 : 3;
  const mycCount = myceliumCurves.length * pulsesPerCurve;
  const mycPos = new Float32Array(mycCount * 3);
  const mycGeo = new THREE.BufferGeometry();
  mycGeo.setAttribute('position', new THREE.BufferAttribute(mycPos, 3));
  const mycPtsMat = new THREE.PointsMaterial({
    color: '#f4dea6',
    size: 0.15,
    map: glowTex,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const myceliumPoints = new THREE.Points(mycGeo, mycPtsMat);
  myceliumPoints.frustumCulled = false;
  subsoilWorldGroup.add(myceliumPoints);

  // Hongos estrella de tierra (tipo Geastrum) junto a la base del tronco
  const mushroomsGroup = new THREE.Group();
  const rayGeo = new THREE.ConeGeometry(0.036, 0.21, 5);
  const sacGeo = new THREE.SphereGeometry(0.068, 12, 10);
  sacGeo.scale(1.06, 0.86, 1.06);
  const ostioleGeo = new THREE.ConeGeometry(0.022, 0.04, 7);

  const rayMat = new THREE.MeshStandardMaterial({
    color: '#c9ad85',
    emissive: '#594227',
    emissiveIntensity: 0.34,
    roughness: 0.76,
    metalness: 0.03,
    transparent: true,
    opacity: 1.0,
    depthWrite: true,
  });
  const sacMat = new THREE.MeshStandardMaterial({
    color: '#e5d4b7',
    emissive: '#6e5739',
    emissiveIntensity: 0.38,
    roughness: 0.65,
    metalness: 0.02,
    transparent: true,
    opacity: 1.0,
    depthWrite: true,
  });
  const ostioleMat = new THREE.MeshStandardMaterial({
    color: '#9e815c',
    roughness: 0.8,
    transparent: true,
    opacity: 1.0,
    depthWrite: true,
  });
  const mushroomMaterials = [rayMat, sacMat, ostioleMat];

  const shroomSpecs: { pos: [number, number, number]; scale: number; rays: number }[] = [
    { pos: [-0.95, 0.02, 0.82], scale: 1.15, rays: 7 },
    { pos: [-1.32, 0.02, 0.56], scale: 0.86, rays: 6 },
    { pos: [0.88, 0.02, 0.74], scale: 1.02, rays: 7 },
    { pos: [1.18, 0.02, -0.52], scale: 0.92, rays: 6 },
    { pos: [-0.62, 0.02, -0.94], scale: 0.78, rays: 6 },
    { pos: [0.34, 0.02, 1.12], scale: 0.84, rays: 7 },
  ];

  const shroomLineCoords: number[] = [];
  const shroomPtsPos: number[] = [];
  const shroomPtsCol: number[] = [];
  const shroomPtsSize: number[] = [];
  const shroomPtsPhase: number[] = [];
  const shroomColA = new THREE.Color('#f7e4b6');
  const shroomColB = new THREE.Color('#d8b077');

  const pushShroomPoint = (x: number, y: number, z: number, col: THREE.Color, size: number) => {
    shroomPtsPos.push(x, y, z);
    shroomPtsCol.push(col.r, col.g, col.b);
    shroomPtsSize.push(size);
    shroomPtsPhase.push(Math.random() * Math.PI * 2);
  };

  for (const item of shroomSpecs) {
    const { group: g, rayAngles } = createGeastrumMushroom(
      rayGeo,
      sacGeo,
      ostioleGeo,
      rayMat,
      sacMat,
      ostioleMat,
      item.rays
    );
    const rotY = Math.random() * Math.PI * 2;
    g.position.set(...item.pos);
    g.scale.setScalar(item.scale);
    g.rotation.y = rotY;
    mushroomsGroup.add(g);

    const [mx, my, mz] = item.pos;
    const sc = item.scale;
    const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => {
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      return [
        mx + (lx * cosR + lz * sinR) * sc,
        my + ly * sc,
        mz + (-lx * sinR + lz * cosR) * sc,
      ];
    };

    const ringSegs = 12;
    for (let k = 0; k < ringSegs; k++) {
      const a0 = (k / ringSegs) * Math.PI * 2;
      const a1 = ((k + 1) / ringSegs) * Math.PI * 2;
      const p0 = toWorld(Math.cos(a0) * 0.072, 0.075, Math.sin(a0) * 0.072);
      const p1 = toWorld(Math.cos(a1) * 0.072, 0.075, Math.sin(a1) * 0.072);
      shroomLineCoords.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
    }

    const sacSamples = isCompactDevice ? 7 : 16;
    for (let s = 0; s < sacSamples; s++) {
      const u = Math.random() * Math.PI * 2;
      const v = Math.acos(2 * Math.random() - 1);
      const p = toWorld(
        Math.sin(v) * Math.cos(u) * 0.072,
        0.075 + Math.cos(v) * 0.058,
        Math.sin(v) * Math.sin(u) * 0.072
      );
      pushShroomPoint(p[0], p[1], p[2], shroomColA, 0.55 + Math.random() * 0.35);
    }
    const peak = toWorld(0, 0.165, 0);
    pushShroomPoint(peak[0], peak[1], peak[2], shroomColA, 0.82);

    for (const ang of rayAngles) {
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const basePt = toWorld(cosA * 0.055, 0.048, -sinA * 0.055);
      const midPt = toWorld(cosA * 0.125, 0.034, -sinA * 0.125);
      const tipPt = toWorld(cosA * 0.215, 0.008, -sinA * 0.215);
      const leftEdge = toWorld(cosA * 0.11 - sinA * 0.028, 0.028, -sinA * 0.11 - cosA * 0.028);
      const rightEdge = toWorld(cosA * 0.11 + sinA * 0.028, 0.028, -sinA * 0.11 + cosA * 0.028);

      shroomLineCoords.push(
        basePt[0], basePt[1], basePt[2], midPt[0], midPt[1], midPt[2],
        midPt[0], midPt[1], midPt[2], tipPt[0], tipPt[1], tipPt[2],
        basePt[0], basePt[1], basePt[2], leftEdge[0], leftEdge[1], leftEdge[2],
        leftEdge[0], leftEdge[1], leftEdge[2], tipPt[0], tipPt[1], tipPt[2],
        basePt[0], basePt[1], basePt[2], rightEdge[0], rightEdge[1], rightEdge[2],
        rightEdge[0], rightEdge[1], rightEdge[2], tipPt[0], tipPt[1], tipPt[2]
      );

      const ptsPerRay = isCompactDevice ? 2 : 5;
      for (let r = 0; r < ptsPerRay; r++) {
        const f = (r + 0.5) / ptsPerRay;
        const rx = cosA * (0.055 + f * 0.16);
        const rz = -sinA * (0.055 + f * 0.16);
        const ry = THREE.MathUtils.lerp(0.048, 0.008, f);
        const wp = toWorld(rx, ry, rz);
        pushShroomPoint(wp[0], wp[1], wp[2], shroomColB, 0.5 + Math.random() * 0.32);
      }
    }
  }

  const mushroomLidarLineGeo = new THREE.BufferGeometry();
  mushroomLidarLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(shroomLineCoords, 3));
  const mushroomLidarLineMat = new THREE.LineBasicMaterial({
    color: '#f4dea6',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mushroomLidarLines = new THREE.LineSegments(mushroomLidarLineGeo, mushroomLidarLineMat);
  mushroomLidarLines.visible = false;
  mushroomsGroup.add(mushroomLidarLines);

  const mushroomLidarGeo = new THREE.BufferGeometry();
  mushroomLidarGeo.setAttribute('position', new THREE.Float32BufferAttribute(shroomPtsPos, 3));
  mushroomLidarGeo.setAttribute('color', new THREE.Float32BufferAttribute(shroomPtsCol, 3));
  mushroomLidarGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(shroomPtsSize, 1));
  mushroomLidarGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(shroomPtsPhase, 1));

  const mushroomLidarUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uPulse: { value: 0 },
    uPixelRatio: { value: 1 },
  };

  const mushroomLidarMat = new THREE.ShaderMaterial({
    uniforms: mushroomLidarUniforms,
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vWave;
      uniform float uTime;
      uniform float uPulse;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        float wave = sin(uTime * 2.2 + aPhase) * 0.5 + 0.5;
        vWave = wave;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float distScale = 24.0 / max(1.4, -mvPosition.z);
        gl_PointSize = clamp(aSize * distScale * uPixelRatio * (1.0 + uPulse * 0.48 + wave * 0.22), 1.5, 13.0);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vWave;
      uniform float uOpacity;
      uniform float uPulse;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float alpha = smoothstep(0.5, 0.08, d) * uOpacity * (0.68 + 0.32 * vWave + uPulse * 0.3);
        vec3 col = vColor * (1.08 + vWave * 0.32 + uPulse * 0.42);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  });

  const mushroomLidarPoints = new THREE.Points(mushroomLidarGeo, mushroomLidarMat);
  mushroomLidarPoints.visible = false;
  mushroomsGroup.add(mushroomLidarPoints);

  // Los hongos de las raíces se retiraron del espécimen; el grupo queda fuera de la escena.

  return {
    treeRoot,
    rootsGroup,
    subsoilWorldGroup,
    stageForms,
    reiterationPoint,
    primaryRootMat,
    fineRootMat,
    mycorrhizaMat,
    mycLineMat,
    mushroomMaterials,
    mushroomLidarLines,
    mushroomLidarLineMat,
    mushroomLidarPoints,
    mushroomLidarUniforms,
    rootCurves,
    allRootCurves,
    myceliumCurves,
    myceliumPoints,
    mushroomsGroup,
    rootLidarSamples,
  };
}
