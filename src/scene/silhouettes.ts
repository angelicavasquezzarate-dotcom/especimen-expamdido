import * as THREE from 'three';
import { MINIMAL_LINE_PATHS } from '../data/yarumoData';

/**
 * Genera siluetas minimalistas de 256×256 en la misma familia gráfica que ICON_PATHS:
 * una sola línea fina y uniforme sobre la misma cuadrícula [-6.5, 6.5], sin rellenos,
 * sombras, degradados ni detalles internos, con extremos y curvas redondeadas.
 * Se dibuja en blanco con leve transparencia para que Three.js la tiña con el color
 * de su categoría (biofonía, geofonía o antropofonía) y se diluya dentro del círculo.
 */
const GRID_SCALE = 14.8;
const UNIFORM_LINE_WIDTH = 0.25; // ~3.7 px uniformes sobre 256×256

function drawSilhouette(ctx: CanvasRenderingContext2D, id: string): void {
  const s = 256;
  const cx = s / 2;
  const cy = s / 2;

  ctx.clearRect(0, 0, s, s);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(GRID_SCALE, GRID_SCALE);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.84)';
  ctx.lineWidth = UNIFORM_LINE_WIDTH;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const d = MINIMAL_LINE_PATHS[id];
  if (d) {
    const path = new Path2D(d);
    ctx.stroke(path);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Dilución radial suave dentro del círculo del ser (sin recorte abrupto ni sombras)
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(cx, cy, 48, cx, cy, 122);
  mask.addColorStop(0, 'rgba(255, 255, 255, 1)');
  mask.addColorStop(0.76, 'rgba(255, 255, 255, 0.94)');
  mask.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, s, s);
  ctx.restore();
}

export function createSilhouetteTexture(id: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  drawSilhouette(ctx, id);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
