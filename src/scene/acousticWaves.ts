import * as THREE from 'three';
import {
  samplePrebakedAxis,
  type StageTreeForm,
  type TrunkStageMorph,
} from './yarumoTreeModel';

export type WaveKind =
  | 'air_sphere'
  | 'trunk_lines'
  | 'subsoil_roots'
  | 'bat_echo'
  | 'wet_flat'
  | 'city_haze';

const WAVE_KINDS: readonly WaveKind[] = [
  'air_sphere',
  'trunk_lines',
  'subsoil_roots',
  'bat_echo',
  'wet_flat',
  'city_haze',
];

const WAVE_KIND_BY_SER: Record<string, WaveKind> = {
  // 1. Ondas esféricas en el aire (aves, insectos de la copa, lluvia y viento)
  bichofue: 'air_sphere',
  azulejo: 'air_sphere',
  siriri: 'air_sphere',
  pigua: 'air_sphere',
  golondrinas: 'air_sphere',
  otras_aves: 'air_sphere',
  garzas: 'air_sphere',
  insectos: 'air_sphere',
  urania: 'air_sphere',
  lluvia: 'air_sphere',
  viento: 'air_sphere',
  // 2. Líneas pequeñas que suben pegadas al tronco por dentro (hormigas, madera, ardilla, iguana, zarigüeyas)
  hormigas: 'trunk_lines',
  yarumo: 'trunk_lines',
  ardilla: 'trunk_lines',
  iguana: 'trunk_lines',
  zarigueyas: 'trunk_lines',
  // 3. Ondas que se expanden por el subsuelo siguiendo las raíces
  escarabajos: 'subsoil_roots',
  suelo: 'subsoil_roots',
  agua: 'subsoil_roots',
  // 4. Pulso que sale y rebota en las hojas (ultrasonido de murciélagos)
  murcielagos: 'bat_echo',
  // 5. Ondas planas sobre el suelo húmedo o el agua (ranas y aves de agua)
  rana: 'wet_flat',
  charca: 'wet_flat',
  aves_agua: 'wet_flat',
  // 6. Onda difusa y gris que llega desde lejos (ciudad)
  ciudad: 'city_haze',
};

export function getWaveKind(serId: string): WaveKind {
  return WAVE_KIND_BY_SER[serId] ?? 'air_sphere';
}

interface SphereWaveShell {
  mesh: THREE.Mesh;
  uniforms: {
    uColor: { value: THREE.Color };
    uOpacity: { value: number };
  };
  phaseOffset: number;
}

interface BatEchoPulse {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phaseOffset: number;
}

interface WetFlatRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phaseOffset: number;
}

interface CityHazeSheet {
  mesh: THREE.Mesh;
  uniforms: {
    uOpacity: { value: number };
    uColor: { value: THREE.Color };
  };
  phaseOffset: number;
}

export interface VoiceWaveSource {
  id: string;
  pos: THREE.Vector3;
  colorHex: string;
  level: number;
}

/**
 * Six distinct, restrained 3D acoustic wave visualizations driven proportionally
 * by live audio energy without amplification, plus pooled 3D concentric spherical
 * voice waves with a luminous Fresnel rim that launch every sounding event.
 * Always renders behind silhouettes and never freezes when deselected.
 */
export class AcousticWaveSystem {
  private group = new THREE.Group();
  private rootCurves: THREE.CatmullRomCurve3[];
  private stageForms: [StageTreeForm, StageTreeForm, StageTreeForm, StageTreeForm];
  private isCompactDevice: boolean;

  // 0. Pooled 3D concentric spherical voice waves (1 draw call via InstancedMesh)
  private voiceMesh!: THREE.InstancedMesh;
  private voiceMaxSlots = 84;
  private voiceCursor = 0;
  private voiceActive!: Uint8Array;
  private voiceBeingIds: string[] = [];
  private voicePosX!: Float32Array;
  private voicePosY!: Float32Array;
  private voicePosZ!: Float32Array;
  private voiceLife!: Float32Array;
  private voiceMax!: Float32Array;
  private voiceAmp!: Float32Array;
  private voiceScaleMult!: Float32Array;
  private voiceAlphaMult!: Float32Array;
  private voiceColorAttr!: THREE.InstancedBufferAttribute;
  private voiceOpacityAttr!: THREE.InstancedBufferAttribute;
  private voiceProgressAttr!: THREE.InstancedBufferAttribute;
  private emitAcc = new Map<string, number>();
  private activeSourceIds = new Set<string>();
  private latestWaveRadiusByBeing = new Map<string, number>();
  private latestWaveLifeByBeing = new Map<string, number>();
  private lastEmitTimeByBeing = new Map<string, number>();
  private voiceClock = 0;
  private tmpMat4 = new THREE.Matrix4();
  private tmpQuat = new THREE.Quaternion();
  private tmpScale = new THREE.Vector3();
  private tmpVoicePos = new THREE.Vector3();

  // 1. Air spherical wave
  private airShells: SphereWaveShell[] = [];

  // 2. Hollow trunk inner climbing lines
  private trunkLines!: THREE.LineSegments;
  private trunkLineMat!: THREE.LineBasicMaterial;
  private trunkLineCount = 34;
  private trunkBaseOffsets: Float32Array;
  private trunkAngles: Float32Array;
  private trunkAxisChoice: Uint8Array;
  private trunkTransparencyMix = 0;

  // 3. Subterranean root-following wave pulses + thin underground ring
  private rootWavePoints!: THREE.Points;
  private rootWaveMat!: THREE.PointsMaterial;
  private rootWavePerCurve = 2;
  private rootWaveCount = 0;
  private rootWaveRings: WetFlatRing[] = [];

  // 4. Bat ultrasonic echo pulse
  private batPulses: BatEchoPulse[] = [];
  private batCanopyHitMesh!: THREE.Mesh;
  private batCanopyHitMat!: THREE.MeshBasicMaterial;
  private batTarget = new THREE.Vector3(1.38, 7.35, -0.42);

  // 5. Flat horizontal wet-soil / water rings
  private wetRings: WetFlatRing[] = [];

  // 6. Distant diffuse gray city wave veil
  private citySheets: CityHazeSheet[] = [];

  // Smooth per-wave blend weights [0..1]
  private weights: Record<WaveKind, number> = {
    air_sphere: 0,
    trunk_lines: 0,
    subsoil_roots: 0,
    bat_echo: 0,
    wet_flat: 0,
    city_haze: 0,
  };
  private lastBeingId = '';
  private wasSounding = false;
  private waveLocalTime = 0;
  private lastPos = new THREE.Vector3();
  private lastAmp = 0;

  private tmpColor = new THREE.Color();
  private tmpColor2 = new THREE.Color();
  private tmpVec = new THREE.Vector3();
  private tmpVec2 = new THREE.Vector3();
  private tmpVec3 = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    treeRoot: THREE.Group,
    rootCurves: THREE.CatmullRomCurve3[],
    glowTex: THREE.CanvasTexture,
    stageForms: [StageTreeForm, StageTreeForm, StageTreeForm, StageTreeForm],
    isCompactDevice = false
  ) {
    this.rootCurves = rootCurves;
    this.stageForms = stageForms;
    this.isCompactDevice = isCompactDevice;
    this.voiceMaxSlots = isCompactDevice ? 54 : 96;
    this.trunkBaseOffsets = new Float32Array(this.trunkLineCount);
    this.trunkAngles = new Float32Array(this.trunkLineCount);
    this.trunkAxisChoice = new Uint8Array(this.trunkLineCount);

    scene.add(this.group);

    this.buildVoiceWaveShells();
    this.buildAirSpheres();
    this.buildTrunkInnerLines(treeRoot);
    this.buildSubsoilRootWaves(glowTex);
    this.buildBatEcho();
    this.buildWetFlatRipples();
    this.buildCityHazeWaves();
  }

  private buildVoiceWaveShells(): void {
    const n = this.voiceMaxSlots;
    this.voiceActive = new Uint8Array(n);
    this.voiceBeingIds = new Array<string>(n).fill('');
    this.voicePosX = new Float32Array(n);
    this.voicePosY = new Float32Array(n);
    this.voicePosZ = new Float32Array(n);
    this.voiceLife = new Float32Array(n);
    this.voiceMax = new Float32Array(n);
    this.voiceAmp = new Float32Array(n);
    this.voiceScaleMult = new Float32Array(n);
    this.voiceAlphaMult = new Float32Array(n);

    const wSeg = this.isCompactDevice ? 16 : 22;
    const hSeg = this.isCompactDevice ? 12 : 16;
    const geo = new THREE.SphereGeometry(1, wSeg, hSeg);

    const colors = new Float32Array(n * 3);
    const opacities = new Float32Array(n);
    const progresses = new Float32Array(n);

    this.voiceColorAttr = new THREE.InstancedBufferAttribute(colors, 3);
    this.voiceOpacityAttr = new THREE.InstancedBufferAttribute(opacities, 1);
    this.voiceProgressAttr = new THREE.InstancedBufferAttribute(progresses, 1);
    this.voiceColorAttr.setUsage(THREE.DynamicDrawUsage);
    this.voiceOpacityAttr.setUsage(THREE.DynamicDrawUsage);
    this.voiceProgressAttr.setUsage(THREE.DynamicDrawUsage);

    geo.setAttribute('aWaveColor', this.voiceColorAttr);
    geo.setAttribute('aWaveOpacity', this.voiceOpacityAttr);
    geo.setAttribute('aWaveProgress', this.voiceProgressAttr);

    const mat = new THREE.ShaderMaterial({
      vertexShader: `
        attribute vec3 aWaveColor;
        attribute float aWaveOpacity;
        attribute float aWaveProgress;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        varying vec3 vColor;
        varying float vOpacity;
        varying float vProgress;
        void main() {
          vColor = aWaveColor;
          vOpacity = aWaveOpacity;
          vProgress = aWaveProgress;
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        varying vec3 vColor;
        varying float vOpacity;
        varying float vProgress;
        void main() {
          if (vOpacity <= 0.002) discard;
          float ndotv = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
          float rimBase = 1.0 - clamp(ndotv, 0.0, 1.0);
          // Capas esféricas concéntricas finas y translúcidas en el color del ser
          float rimSharp = pow(rimBase, 5.2);
          float rimMid = pow(rimBase, 2.5) * 0.28;
          float innerGlow = pow(rimBase, 1.25) * 0.045;
          float energy = (rimSharp * 1.12 + rimMid + innerGlow) * vOpacity;
          vec3 luminousCol = mix(vColor, vec3(1.0), rimSharp * (0.34 - vProgress * 0.14));
          gl_FragColor = vec4(luminousCol, energy);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    this.voiceMesh = new THREE.InstancedMesh(geo, mat, n);
    this.voiceMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.voiceMesh.frustumCulled = false;
    this.voiceMesh.renderOrder = 2;
    this.voiceMesh.visible = false;

    this.tmpScale.set(0, 0, 0);
    this.tmpVoicePos.set(0, 0, 0);
    this.tmpMat4.compose(this.tmpVoicePos, this.tmpQuat, this.tmpScale);
    for (let i = 0; i < n; i++) {
      this.voiceMesh.setMatrixAt(i, this.tmpMat4);
    }
    this.voiceMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.voiceMesh);
  }

  private allocateVoiceShell(
    beingId: string,
    pos: THREE.Vector3,
    col: THREE.Color,
    amp: number,
    scaleMult: number,
    alphaMult: number
  ): void {
    const idx = this.voiceCursor;
    this.voiceCursor = (this.voiceCursor + 1) % this.voiceMaxSlots;

    this.voiceActive[idx] = 1;
    this.voiceBeingIds[idx] = beingId;
    this.voicePosX[idx] = pos.x;
    this.voicePosY[idx] = pos.y;
    this.voicePosZ[idx] = pos.z;
    this.voiceLife[idx] = 0;
    this.voiceMax[idx] = 2.4;
    this.voiceAmp[idx] = amp;
    this.voiceScaleMult[idx] = scaleMult;
    this.voiceAlphaMult[idx] = alphaMult;

    const cArr = this.voiceColorAttr.array as Float32Array;
    cArr[idx * 3] = col.r;
    cArr[idx * 3 + 1] = col.g;
    cArr[idx * 3 + 2] = col.b;
  }

  /**
   * Emits a 3D concentric spherical voice wave (outer wavefront + inner concentric layer)
   * matching the reference lifetime (2.4 s), growth (0.25 -> 2.65) and level-driven opacity.
   */
  public emitVoiceWave(beingId: string, pos: THREE.Vector3, colorHex: string, level: number): void {
    const lv = THREE.MathUtils.clamp(level, 0.02, 1.0);
    const amp = Math.min(1, 0.14 + lv * 1.32);
    this.tmpColor.set(colorHex);
    // Capa esférica exterior fina y translúcida
    this.allocateVoiceShell(beingId, pos, this.tmpColor, amp, 1.0, 0.62);
    // Capa esférica concéntrica interior
    this.allocateVoiceShell(beingId, pos, this.tmpColor, amp, 0.74, 0.36);
    this.lastEmitTimeByBeing.set(beingId, this.voiceClock);
  }

  /**
   * Updates all active 3D voice wave shells and emits new concentric spheres for
   * every sounding being at a cadence driven by audio level: dt * (0.36 + lv * 3.5).
   */
  public updateVoiceWaves(dt: number, sources: readonly VoiceWaveSource[], count: number): void {
    this.voiceClock += dt;
    this.activeSourceIds.clear();

    for (let i = 0; i < count; i++) {
      const src = sources[i];
      const lv = Math.max(0, src.level);
      this.activeSourceIds.add(src.id);

      const prevAcc = this.emitAcc.get(src.id);
      if (prevAcc === undefined) {
        // Impulso inicial proporcional al nivel de sonido
        this.emitAcc.set(src.id, 0);
        const lastEmit = this.lastEmitTimeByBeing.get(src.id) ?? -10;
        if (this.voiceClock - lastEmit > 0.08 && lv >= 0.02) {
          this.emitVoiceWave(src.id, src.pos, src.colorHex, lv);
        }
        continue;
      }

      if (lv < 0.02) continue;
      const nextAcc = prevAcc + dt * (0.36 + lv * 3.5);
      if (nextAcc >= 1) {
        this.emitAcc.set(src.id, 0);
        this.emitVoiceWave(src.id, src.pos, src.colorHex, lv);
      } else {
        this.emitAcc.set(src.id, nextAcc);
      }
    }

    // Clear accumulators for beings that stopped sounding so their next voice launches immediately
    for (const id of this.emitAcc.keys()) {
      if (!this.activeSourceIds.has(id)) {
        this.emitAcc.delete(id);
      }
    }

    this.latestWaveRadiusByBeing.clear();
    this.latestWaveLifeByBeing.clear();

    const opArr = this.voiceOpacityAttr.array as Float32Array;
    const progArr = this.voiceProgressAttr.array as Float32Array;
    let anyActive = false;

    for (let i = 0; i < this.voiceMaxSlots; i++) {
      if (this.voiceActive[i] === 0) {
        if (opArr[i] !== 0) {
          opArr[i] = 0;
          this.tmpScale.set(0, 0, 0);
          this.tmpVoicePos.set(0, 0, 0);
          this.tmpMat4.compose(this.tmpVoicePos, this.tmpQuat, this.tmpScale);
          this.voiceMesh.setMatrixAt(i, this.tmpMat4);
        }
        continue;
      }

      this.voiceLife[i] += dt;
      const k = this.voiceLife[i] / this.voiceMax[i];
      if (k >= 1) {
        this.voiceActive[i] = 0;
        opArr[i] = 0;
        progArr[i] = 1;
        this.tmpScale.set(0, 0, 0);
        this.tmpVoicePos.set(0, 0, 0);
        this.tmpMat4.compose(this.tmpVoicePos, this.tmpQuat, this.tmpScale);
        this.voiceMesh.setMatrixAt(i, this.tmpMat4);
        continue;
      }

      anyActive = true;
      const baseRadius = 0.25 + k * 2.4;
      const radius = baseRadius * this.voiceScaleMult[i];
      // Smooth quick attack in first 0.06 so shell never pops abruptly, then reference (1 - k) * 0.9 decay
      const attack = k < 0.06 ? k / 0.06 : 1.0;
      opArr[i] = this.voiceAmp[i] * (1 - k) * 0.9 * this.voiceAlphaMult[i] * attack;
      progArr[i] = k;

      this.tmpVoicePos.set(this.voicePosX[i], this.voicePosY[i], this.voicePosZ[i]);
      this.tmpScale.set(radius, radius, radius);
      this.tmpMat4.compose(this.tmpVoicePos, this.tmpQuat, this.tmpScale);
      this.voiceMesh.setMatrixAt(i, this.tmpMat4);

      // Track the youngest outer wavefront per being so traveling particles spawn right on its front
      if (this.voiceScaleMult[i] >= 0.95 && k < 0.72) {
        const bId = this.voiceBeingIds[i];
        const bestLife = this.latestWaveLifeByBeing.get(bId);
        if (bestLife === undefined || this.voiceLife[i] < bestLife) {
          this.latestWaveLifeByBeing.set(bId, this.voiceLife[i]);
          this.latestWaveRadiusByBeing.set(bId, baseRadius);
        }
      }
    }

    this.voiceMesh.visible = anyActive;
    if (anyActive) {
      this.voiceMesh.instanceMatrix.needsUpdate = true;
      this.voiceColorAttr.needsUpdate = true;
      this.voiceOpacityAttr.needsUpdate = true;
      this.voiceProgressAttr.needsUpdate = true;
    }
  }

  /**
   * Returns the live outer wavefront radius of the most recent active spherical
   * voice wave emitted by `beingId` (or 0 if no wavefront is currently expanding).
   */
  public getWaveFrontRadius(beingId: string): number {
    return this.latestWaveRadiusByBeing.get(beingId) ?? 0;
  }

  private buildAirSpheres(): void {
    const geo = new THREE.SphereGeometry(1, 28, 18);
    const uniforms = {
      uColor: { value: new THREE.Color('#52b77a') },
      uOpacity: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        uniform vec3 uColor;
        uniform float uOpacity;
        void main() {
          float fresnel = pow(1.0 - abs(dot(vNormalDir, vViewDir)), 4.2);
          float alpha = fresnel * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this.airShells.push({ mesh, uniforms, phaseOffset: 0 });
  }

  private buildTrunkInnerLines(treeRoot: THREE.Group): void {
    const positions = new Float32Array(this.trunkLineCount * 6);
    for (let i = 0; i < this.trunkLineCount; i++) {
      this.trunkBaseOffsets[i] = i / this.trunkLineCount + Math.random() * 0.04;
      this.trunkAngles[i] = Math.random() * Math.PI * 2;
      // Proporción ~4:3 entre el eje más grueso (0) y el más delgado (1)
      this.trunkAxisChoice[i] = i % 7 < 4 ? 0 : 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.trunkLineMat = new THREE.LineBasicMaterial({
      color: '#52b77a',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.trunkLines = new THREE.LineSegments(geo, this.trunkLineMat);
    this.trunkLines.visible = false;
    this.trunkLines.renderOrder = 1;
    treeRoot.add(this.trunkLines);
  }

  private buildSubsoilRootWaves(glowTex: THREE.CanvasTexture): void {
    this.rootWaveCount = Math.max(1, this.rootCurves.length) * this.rootWavePerCurve;
    const positions = new Float32Array(this.rootWaveCount * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rootWaveMat = new THREE.PointsMaterial({
      color: '#3fa7d6',
      size: 0.14,
      map: glowTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.rootWavePoints = new THREE.Points(geo, this.rootWaveMat);
    this.rootWavePoints.visible = false;
    this.rootWavePoints.frustumCulled = false;
    this.rootWavePoints.renderOrder = 1;
    this.group.add(this.rootWavePoints);

    const ringGeo = new THREE.RingGeometry(0.965, 1.0, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: '#3fa7d6',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this.rootWaveRings.push({ mesh, mat, phaseOffset: 0 });
  }

  private buildBatEcho(): void {
    const arcGeo = new THREE.RingGeometry(0.47, 0.505, 42, 1, -Math.PI * 0.28, Math.PI * 0.56);
    const mat = new THREE.MeshBasicMaterial({
      color: '#52b77a',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(arcGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this.batPulses.push({ mesh, mat, phaseOffset: 0 });

    const hitGeo = new THREE.RingGeometry(0.32, 0.35, 36);
    this.batCanopyHitMat = new THREE.MeshBasicMaterial({
      color: '#9ce6ba',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.batCanopyHitMesh = new THREE.Mesh(hitGeo, this.batCanopyHitMat);
    this.batCanopyHitMesh.position.copy(this.batTarget);
    this.batCanopyHitMesh.visible = false;
    this.batCanopyHitMesh.renderOrder = 1;
    this.group.add(this.batCanopyHitMesh);
  }

  private buildWetFlatRipples(): void {
    const geo = new THREE.RingGeometry(0.972, 1.0, 56);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#52b77a',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 1;
      this.group.add(mesh);
      this.wetRings.push({ mesh, mat, phaseOffset: i * 0.5 });
    }
  }

  private buildCityHazeWaves(): void {
    const geo = new THREE.PlaneGeometry(6.8, 5.2);
    const uniforms = {
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color('#9ea7aa') },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uOpacity;
        uniform vec3 uColor;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float radial = exp(-dot(p * vec2(1.2, 1.1), p * vec2(1.2, 1.1)) * 2.8);
          float band = smoothstep(1.0, 0.25, abs(p.x)) * smoothstep(1.0, 0.2, abs(p.y));
          float alpha = radial * band * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.y = -Math.PI * 0.42;
    mesh.visible = false;
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this.citySheets.push({ mesh, uniforms, phaseOffset: 0 });
  }

  /** Returns [0..1] indicating subtle bark translucency to reveal inner trunk lines */
  public getTrunkTransparencyFactor(): number {
    return this.trunkTransparencyMix;
  }

  private hideAllWaves(): void {
    for (const s of this.airShells) {
      s.mesh.visible = false;
      s.uniforms.uOpacity.value = 0;
    }
    this.trunkLines.visible = false;
    this.trunkLineMat.opacity = 0;
    this.trunkTransparencyMix = 0;
    this.rootWavePoints.visible = false;
    this.rootWaveMat.opacity = 0;
    for (const r of this.rootWaveRings) {
      r.mesh.visible = false;
      r.mat.opacity = 0;
    }
    for (const p of this.batPulses) {
      p.mesh.visible = false;
      p.mat.opacity = 0;
    }
    this.batCanopyHitMesh.visible = false;
    this.batCanopyHitMat.opacity = 0;
    for (const r of this.wetRings) {
      r.mesh.visible = false;
      r.mat.opacity = 0;
    }
    for (const sheet of this.citySheets) {
      sheet.mesh.visible = false;
      sheet.uniforms.uOpacity.value = 0;
    }
  }

  /** Smooth bell-shaped fade curve: 0 at start, gentle peak around u=0.38, smooth vanish at 1 */
  private smoothEnvelope(u: number): number {
    const fadeIn = THREE.MathUtils.smoothstep(u, 0.0, 0.24);
    const fadeOut = 1.0 - THREE.MathUtils.smoothstep(u, 0.35, 1.0);
    return fadeIn * fadeOut;
  }

  public update(
    dt: number,
    elapsed: number,
    activeBeingId: string,
    activePos: THREE.Vector3,
    krauseHex: string,
    energy: number,
    isSounding: boolean,
    waterY: number,
    stageMorph: TrunkStageMorph,
    explicitKind?: WaveKind,
    beingFade = 1.0
  ): void {
    const hasBeing = activeBeingId.length > 0;
    const effSounding = hasBeing && isSounding && beingFade > 0.025;
    const activeKind: WaveKind | null = effSounding
      ? explicitKind ?? getWaveKind(activeBeingId)
      : null;

    if (hasBeing) {
      this.tmpColor.set(krauseHex);
      this.lastPos.copy(activePos);
    }

    // Al seleccionar un ser o iniciar sonido, la onda arranca desde u = 0 con impulso esférico 3D
    if (effSounding && (!this.wasSounding || activeBeingId !== this.lastBeingId)) {
      this.waveLocalTime = 0;
      this.lastBeingId = activeBeingId;
      const lastEmit = this.lastEmitTimeByBeing.get(activeBeingId) ?? -10;
      if (this.voiceClock - lastEmit > 0.08) {
        this.emitVoiceWave(activeBeingId, activePos, krauseHex, Math.max(0.12, energy));
      }
    }
    if (!hasBeing) {
      this.lastBeingId = '';
    }
    this.wasSounding = effSounding;
    // Siempre avanza el reloj local de ondas para que ninguna onda se congele durante su desaparición
    this.waveLocalTime += dt;
    const wt = this.waveLocalTime;

    let anyWeight = false;
    for (let i = 0; i < WAVE_KINDS.length; i++) {
      const k = WAVE_KINDS[i];
      if (activeKind === k) {
        this.weights[k] = Math.min(1, this.weights[k] + dt / 0.1);
      } else {
        // Desvanecimiento rápido (~0.14 s) cuando no hay ser seleccionado o cesa el sonido
        const decayed = Math.max(0, this.weights[k] - dt / 0.14);
        this.weights[k] = decayed < 0.01 ? 0 : decayed;
      }
      if (this.weights[k] > 0) anyWeight = true;
    }

    const rawAmp = THREE.MathUtils.clamp(energy, 0, 1);
    const targetAmp = effSounding
      ? Math.max(0.22, Math.pow(rawAmp, 1.15)) * THREE.MathUtils.clamp(beingFade, 0, 1)
      : 0;
    this.lastAmp = THREE.MathUtils.damp(this.lastAmp, targetAmp, effSounding ? 12 : 16, dt);
    if (!effSounding && this.lastAmp < 0.015) {
      this.lastAmp = 0;
    }
    const amp = this.lastAmp;

    if (!anyWeight || amp < 0.015) {
      for (let i = 0; i < WAVE_KINDS.length; i++) this.weights[WAVE_KINDS[i]] = 0;
      this.lastAmp = 0;
      this.hideAllWaves();
      return;
    }

    const originPos = hasBeing ? activePos : this.lastPos;

    // Distance from the active being to the nearest active trunk axis (O(1) pre-baked lookup)
    const activeForm = this.stageForms[stageMorph.activeStage] ?? this.stageForms[2];
    const clampedTreeY = THREE.MathUtils.clamp(originPos.y, -2.6, activeForm.height);
    let distToTree: number;
    if (clampedTreeY > 0.1 && activeForm.axes.length > 0) {
      const uApprox = THREE.MathUtils.clamp(clampedTreeY / Math.max(1.2, activeForm.height), 0, 1);
      samplePrebakedAxis(activeForm.axes[0], uApprox, this.tmpVec);
      distToTree = originPos.distanceTo(this.tmpVec);
      if (activeForm.axes.length > 1) {
        samplePrebakedAxis(activeForm.axes[1], uApprox, this.tmpVec2);
        distToTree = Math.min(distToTree, originPos.distanceTo(this.tmpVec2));
      }
    } else {
      this.tmpVec.set(0, clampedTreeY, 0);
      distToTree = originPos.distanceTo(this.tmpVec);
    }
    const maxAllowedRadius = Math.max(0.45, Math.min(distToTree * 0.86, 1.95));

    // 1. Air spherical wave
    const airW = this.weights.air_sphere;
    for (const s of this.airShells) {
      if (airW < 0.01 || amp < 0.01) {
        s.mesh.visible = false;
        continue;
      }
      const cycle = (wt * 0.185 + s.phaseOffset) % 1;
      if (cycle >= 0.62) {
        s.mesh.visible = false;
        continue;
      }
      const u = cycle / 0.62;
      const eased = 1 - Math.pow(1 - u, 1.6);
      const radius = 0.28 + eased * Math.max(0.22, maxAllowedRadius - 0.28);
      s.mesh.visible = true;
      s.mesh.position.copy(originPos);
      s.mesh.scale.setScalar(radius);
      s.uniforms.uColor.value.copy(this.tmpColor);
      s.uniforms.uOpacity.value = this.smoothEnvelope(u) * 0.34 * amp * airW;
    }

    // 2. Trunk inner climbing lines
    const trunkW = this.weights.trunk_lines;
    this.trunkTransparencyMix = trunkW * Math.min(1, amp * 1.25);
    if (trunkW < 0.01 || amp < 0.01) {
      this.trunkLines.visible = false;
    } else {
      this.trunkLines.visible = true;
      this.trunkLines.rotation.z = stageMorph.tiltZ;
      this.trunkLineMat.color.copy(this.tmpColor);
      this.trunkLineMat.opacity = Math.min(0.38, 0.36 * amp * trunkW);

      const posAttr = this.trunkLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const speed = 0.065;
      const segLen = 0.16 + amp * 0.08;
      const axes = activeForm.axes;
      const segU = segLen / Math.max(1.2, activeForm.height);

      for (let i = 0; i < this.trunkLineCount; i++) {
        const u0 = (this.trunkBaseOffsets[i] + elapsed * speed) % 1;
        const u1 = Math.min(0.995, u0 + segU);
        const axis = axes.length > 1 ? axes[this.trunkAxisChoice[i]] : axes[0];

        const r0 = samplePrebakedAxis(axis, u0, this.tmpVec3) * 0.6;
        const ang0 = this.trunkAngles[i] + this.tmpVec3.y * 0.72;
        arr[i * 6] = this.tmpVec3.x + Math.cos(ang0) * r0;
        arr[i * 6 + 1] = this.tmpVec3.y;
        arr[i * 6 + 2] = this.tmpVec3.z + Math.sin(ang0) * r0;

        const r1 = samplePrebakedAxis(axis, u1, this.tmpVec3) * 0.6;
        const ang1 = this.trunkAngles[i] + this.tmpVec3.y * 0.72;
        arr[i * 6 + 3] = this.tmpVec3.x + Math.cos(ang1) * r1;
        arr[i * 6 + 4] = this.tmpVec3.y;
        arr[i * 6 + 5] = this.tmpVec3.z + Math.sin(ang1) * r1;
      }
      posAttr.needsUpdate = true;
    }

    // 3. Subsoil root-following waves
    const rootW = this.weights.subsoil_roots;
    if (rootW < 0.01 || amp < 0.01) {
      this.rootWavePoints.visible = false;
      for (const r of this.rootWaveRings) r.mesh.visible = false;
    } else {
      this.rootWavePoints.visible = true;
      this.rootWaveMat.color.copy(this.tmpColor);
      this.rootWaveMat.size = 0.12 + amp * 0.08;
      this.rootWaveMat.opacity = Math.min(0.42, 0.4 * amp * rootW);

      const pAttr = this.rootWavePoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pAttr.array as Float32Array;
      let idx = 0;
      const speed = 0.11;
      for (let c = 0; c < this.rootCurves.length; c++) {
        const curve = this.rootCurves[c];
        for (let k = 0; k < this.rootWavePerCurve; k++) {
          const u = (elapsed * speed + k / this.rootWavePerCurve + c * 0.11) % 1;
          curve.getPoint(u, this.tmpVec);
          arr[idx * 3] = this.tmpVec.x;
          arr[idx * 3 + 1] = this.tmpVec.y;
          arr[idx * 3 + 2] = this.tmpVec.z;
          idx++;
        }
      }
      pAttr.needsUpdate = true;

      for (const r of this.rootWaveRings) {
        const cycle = (wt * 0.172 + r.phaseOffset) % 1;
        if (cycle >= 0.62) {
          r.mesh.visible = false;
          continue;
        }
        const u = cycle / 0.62;
        const eased = 1 - Math.pow(1 - u, 1.5);
        r.mesh.visible = true;
        r.mesh.position.set(0, -0.6 - eased * 1.4, 0);
        r.mesh.scale.setScalar(0.32 + eased * Math.max(0.3, maxAllowedRadius - 0.32));
        r.mat.color.copy(this.tmpColor);
        r.mat.opacity = this.smoothEnvelope(u) * 0.24 * amp * rootW;
      }
    }

    // 4. Bat ultrasonic echo
    const batW = this.weights.bat_echo;
    if (batW < 0.01 || amp < 0.01) {
      for (const p of this.batPulses) p.mesh.visible = false;
      this.batCanopyHitMesh.visible = false;
    } else {
      let maxBounceGlow = 0;
      const batDist = originPos.distanceTo(this.batTarget);
      const maxArcScale = Math.min(1.15, Math.max(0.45, batDist * 0.34));
      for (const p of this.batPulses) {
        const cycle = (wt * 0.215 + p.phaseOffset) % 1;
        if (cycle >= 0.64) {
          p.mesh.visible = false;
          continue;
        }
        p.mesh.visible = true;
        const isReturning = cycle >= 0.32;
        const u = isReturning ? (cycle - 0.32) / 0.32 : cycle / 0.32;
        if (!isReturning) {
          p.mesh.position.lerpVectors(originPos, this.batTarget, u);
          p.mesh.lookAt(this.batTarget);
          p.mesh.scale.setScalar(0.32 + u * maxArcScale * 0.72);
          p.mat.color.copy(this.tmpColor);
          p.mat.opacity = this.smoothEnvelope(u) * 0.36 * amp * batW;
        } else {
          p.mesh.position.lerpVectors(this.batTarget, originPos, u);
          p.mesh.lookAt(originPos);
          p.mesh.scale.setScalar(0.38 + u * maxArcScale * 0.88);
          this.tmpColor2.set('#d4ffe6');
          p.mat.color.copy(this.tmpColor).lerp(this.tmpColor2, 0.4);
          p.mat.opacity = (1 - u) * 0.28 * amp * batW;
        }
        const nearHit = 1 - Math.min(1, Math.abs(cycle - 0.32) * 14);
        if (nearHit > maxBounceGlow) maxBounceGlow = nearHit;
      }

      this.batCanopyHitMesh.visible = maxBounceGlow > 0.02;
      this.batCanopyHitMesh.position.copy(this.batTarget);
      this.batCanopyHitMesh.lookAt(originPos);
      this.batCanopyHitMesh.scale.setScalar(0.55 + (1 - maxBounceGlow) * 0.75);
      this.tmpColor2.set('#ffffff');
      this.batCanopyHitMat.color.copy(this.tmpColor).lerp(this.tmpColor2, 0.3);
      this.batCanopyHitMat.opacity = maxBounceGlow * 0.26 * amp * batW;
    }

    // 5. Flat horizontal ripples on moist ground / water
    const wetW = this.weights.wet_flat;
    const wetY = Math.max(0.03, waterY + 0.05);
    for (const r of this.wetRings) {
      if (wetW < 0.01 || amp < 0.01) {
        r.mesh.visible = false;
        continue;
      }
      const cycle = (wt * 0.16 + r.phaseOffset) % 1;
      if (cycle >= 0.54) {
        r.mesh.visible = false;
        continue;
      }
      const u = cycle / 0.54;
      const eased = 1 - Math.pow(1 - u, 1.5);
      r.mesh.visible = true;
      r.mesh.position.set(originPos.x, wetY, originPos.z);
      r.mesh.scale.setScalar(0.24 + eased * Math.max(0.24, maxAllowedRadius - 0.24));
      r.mat.color.copy(this.tmpColor);
      r.mat.opacity = this.smoothEnvelope(u) * 0.3 * amp * wetW;
    }

    // 6. Distant diffuse gray city wave veil
    const cityW = this.weights.city_haze;
    for (const sheet of this.citySheets) {
      if (cityW < 0.01 || amp < 0.01) {
        sheet.mesh.visible = false;
        continue;
      }
      const cycle = (wt * 0.138 + sheet.phaseOffset) % 1;
      if (cycle >= 0.68) {
        sheet.mesh.visible = false;
        continue;
      }
      const u = cycle / 0.68;
      sheet.mesh.visible = true;
      const x = THREE.MathUtils.lerp(9.6, 3.2, u);
      const z = THREE.MathUtils.lerp(-3.0, -0.9, u);
      sheet.mesh.position.set(x, 3.3, z);
      const sc = 0.72 + u * 0.32;
      sheet.mesh.scale.set(sc, sc, 1);
      sheet.uniforms.uOpacity.value = this.smoothEnvelope(u) * 0.18 * amp * cityW;
    }
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) if (m) m.dispose();
      }
    });
    this.trunkLines.geometry.dispose();
    this.trunkLineMat.dispose();
  }
}
