import { useState } from 'react';
import fotoYarumoUrl from '../assets/foto-yarumo-explora.webp';

interface BotanicalPlateProps {
  alt: string;
  className?: string;
}

/**
 * Muestra la fotografía vertical del yarumo de dos ejes en la Sala Abierta del
 * Parque Explora (integrada en el bundle y en el HTML descargable), con respaldo
 * en una lámina botánica SVG si fallara la carga.
 */
export function BotanicalPlate({ alt, className = '' }: BotanicalPlateProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src={fotoYarumoUrl}
        alt={alt}
        onError={() => setImgFailed(true)}
        className={`block w-full h-auto object-contain ${className}`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 360 440"
      role="img"
      aria-label={alt}
      className={`w-full h-full ${className}`}
    >
      <defs>
        <radialGradient id="plateGlow" cx="50%" cy="42%" r="54%">
          <stop offset="0%" stopColor="#264234" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#0d1a14" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="barkGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6a6256" />
          <stop offset="50%" stopColor="#8d8476" />
          <stop offset="100%" stopColor="#5c5449" />
        </linearGradient>
        <linearGradient id="waterSub" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3fa7d6" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#3fa7d6" stopOpacity="0.28" />
        </linearGradient>
      </defs>

      <rect width="360" height="440" fill="#101f19" rx="10" />
      <rect width="360" height="440" fill="url(#plateGlow)" rx="10" />

      {/* Subsoil water band */}
      <rect x="16" y="346" width="328" height="78" fill="url(#waterSub)" rx="6" />
      <line x1="24" y1="316" x2="336" y2="316" stroke="#7c8f82" strokeOpacity="0.35" strokeDasharray="4 4" />

      {/* Roots */}
      <g fill="none" stroke="#8f7256" strokeLinecap="round">
        <path d="M180 314 C168 338, 132 356, 94 378" strokeWidth="4.5" />
        <path d="M180 314 C194 338, 232 358, 272 376" strokeWidth="4" />
        <path d="M178 316 C174 352, 168 380, 174 410" strokeWidth="4.2" />
        <path d="M182 316 C202 344, 212 376, 224 402" strokeWidth="3" />
        <path d="M176 316 C152 348, 144 374, 134 398" strokeWidth="2.8" />
      </g>
      {/* Mycelium hints */}
      <g fill="none" stroke="#e9d29c" strokeOpacity="0.42" strokeWidth="1.2" strokeDasharray="2 3">
        <path d="M94 378 Q128 394 174 410 Q218 396 272 376" />
        <path d="M134 398 Q180 384 224 402" />
      </g>

      {/* Common basal trunk & oblique pruning scar */}
      <path d="M168 318 L171 278 Q180 272 189 278 L192 318 Z" fill="url(#barkGrad)" />
      <ellipse cx="180" cy="276" rx="11" ry="4" fill="#c9b48a" stroke="#5d5244" strokeWidth="1.2" />

      {/* Axis A (19.3 cm DAP, left thicker axis) */}
      <path
        d="M175 278 C156 232, 138 176, 140 112"
        fill="none"
        stroke="url(#barkGrad)"
        strokeWidth="12"
        strokeLinecap="round"
      />
      {/* Axis B (14.8 cm DAP, right slender axis) */}
      <path
        d="M185 278 C206 232, 222 178, 218 118"
        fill="none"
        stroke="url(#barkGrad)"
        strokeWidth="9.2"
        strokeLinecap="round"
      />

      {/* Internodal rings characteristic of Cecropia */}
      <g stroke="#2c261f" strokeOpacity="0.55" strokeWidth="1.2">
        <line x1="152" y1="242" x2="164" y2="238" />
        <line x1="142" y1="204" x2="154" y2="201" />
        <line x1="136" y1="164" x2="148" y2="163" />
        <line x1="196" y1="240" x2="206" y2="244" />
        <line x1="208" y1="202" x2="218" y2="205" />
        <line x1="213" y1="162" x2="223" y2="164" />
      </g>

      {/* Secondary candelabra branches */}
      <g fill="none" stroke="#7d7669" strokeLinecap="round" strokeWidth="4.2">
        <path d="M140 132 Q108 112 86 92" />
        <path d="M140 118 Q132 86 122 68" />
        <path d="M142 128 Q164 106 172 82" />
        <path d="M218 134 Q252 114 274 96" />
        <path d="M218 122 Q226 88 238 72" />
        <path d="M216 130 Q196 106 190 84" />
      </g>

      {/* Stylized 9-lobed Cecropia palmate leaves */}
      {[
        [86, 90, 26],
        [122, 66, 28],
        [168, 76, 25],
        [202, 78, 25],
        [242, 70, 26],
        [274, 94, 24],
        [136, 108, 22],
        [222, 110, 22],
      ].map(([cx, cy, r], idx) => (
        <g key={idx} transform={`translate(${cx},${cy})`}>
          {Array.from({ length: 9 }).map((_, l) => {
            const ang = (l / 9) * Math.PI * 2;
            const x2 = Math.cos(ang) * r;
            const y2 = Math.sin(ang) * r;
            return (
              <g key={l}>
                <ellipse
                  cx={x2 * 0.58}
                  cy={y2 * 0.58}
                  rx={r * 0.44}
                  ry={r * 0.16}
                  transform={`rotate(${(ang * 180) / Math.PI} ${x2 * 0.58} ${y2 * 0.58})`}
                  fill={idx % 2 === 0 ? '#699f73' : '#85ba8d'}
                  fillOpacity="0.88"
                />
                <line
                  x1="0"
                  y1="0"
                  x2={x2 * 0.86}
                  y2={y2 * 0.86}
                  stroke="#d5ead8"
                  strokeOpacity="0.55"
                  strokeWidth="0.9"
                />
              </g>
            );
          })}
          <circle r="2.2" fill="#e1f0df" />
        </g>
      ))}

      {/* Subtle botanical annotations */}
      <g fill="#a6beb0" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
        <text x="20" y="34">Cecropia peltata L. · 8 m</text>
        <text x="20" y="274" fill="#d8b982">Corte de poda → 2 ejes</text>
        <text x="20" y="310">Nivel del suelo</text>
        <text x="20" y="370" fill="#6ec2e6">Nivel freático · humedal</text>
      </g>
    </svg>
  );
}
