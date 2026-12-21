import BANDAS from './bandas.json';

/**
 * Grabaciones de Yarumo polifónico. Son los 46 audios masterizados por Carolina Ortiz
 * (carpeta «1.ENTREGABLES» del Drive del proyecto). Están en public/audios/ tal como fueron
 * entregados: no se recomprimen, recortan ni normalizan.
 *
 * Solo suenan estas grabaciones. Los seres que no aparecen aquí no tienen sonido.
 * Cuando un ser tiene varias pistas, en cada reproducción suena la siguiente.
 */
export interface Pista {
  archivo: string;
  duracionMs: number;
}

export interface AudioSer {
  pistas: Pista[];
  credito: string;
  /** Realce de volumen al reproducir (dB), con un limitador para no saturar. El archivo no cambia. */
  realceDb?: number;
}

const CARO = 'Audio masterizado por Carolina Ortiz';
const MAURICIO =
  'Registro compartido por Mauricio Rivera Correa. Audio masterizado por Carolina Ortiz';

const CLAUDIA = 'Registro compartido por Claudia Medina. Audio masterizado por Carolina Ortiz';

const p = (archivo: string, duracionMs: number): Pista => ({
  archivo: `audios/${archivo}`,
  duracionMs,
});

export const AUDIOS: Record<string, AudioSer> = {
  // Geofonía
  agua: { pistas: [p('agua_borboteo.mp3', 63312)], credito: CARO },
  agua_gorgoteo: { pistas: [p('agua_gorgoteo.mp3', 63360)], credito: CARO },
  agua_goteo: { pistas: [p('agua_goteo.mp3', 63744)], credito: CARO },
  agua_perlado: { pistas: [p('agua_perlado.mp3', 61704)], credito: CARO },
  viento: { pistas: [p('viento.mp3', 63696)], credito: CARO },
  viento_sitar: { pistas: [p('viento_sitar.mp3', 73752)], credito: CARO },
  // La grabación de la lluvia es mucho más suave que las demás: se realza al reproducirla.
  lluvia: { pistas: [p('lluvia_hojas.mp3', 63552)], credito: CARO, realceDb: 12 },

  // Antropofonía
  arpa_agua: { pistas: [p('arpa_agua.mp3', 64176)], credito: CARO },
  kalimba_agua: { pistas: [p('kalimba_agua.mp3', 64176)], credito: CARO },
  violin_agua: { pistas: [p('violin_agua.mp3', 62544)], credito: CARO },
  canto_humano: { pistas: [p('canto_humano.mp3', 41400)], credito: CARO },

  // Insectos
  chinche_agua: { pistas: [p('chinche_agua.mp3', 59211)], credito: CARO },
  hormigas: { pistas: [p('hormiga_azteca.mp3', 49272)], credito: CARO, realceDb: 9 },
  escarabajo: { pistas: [p('escarabajo.mp3', 50952)], credito: CLAUDIA },
  murcielagos: { pistas: [p('murcielago.mp3', 53208)], credito: CARO, realceDb: 7 },
  coro_insectos: {
    pistas: [p('cigarra_1.mp3', 60723), p('cigarra_2.mp3', 64155), p('cigarra_3.mp3', 60195)],
    credito: CARO,
  },

  // Aves
  atrapamoscas: { pistas: [p('atrapamoscas.mp3', 60195)], credito: CARO },
  bichofue: { pistas: [p('bichofue.mp3', 64875)], credito: CARO },
  gavilan: { pistas: [p('gavilan.mp3', 52587)], credito: CARO },
  aves_agua: {
    pistas: [p('martin_pescador.mp3', 6411), p('martin_pescador_2.mp3', 41978)],
    credito: CARO,
  },
  pato_silbon: { pistas: [p('pato_silbon.mp3', 51003)], credito: CARO },
  pellar: { pistas: [p('pellar.mp3', 55179)], credito: CARO },
  polla_agua: { pistas: [p('polla_agua.mp3', 20115)], credito: CARO },
  semillero: { pistas: [p('semillero.mp3', 47259)], credito: CARO },
  siriri: { pistas: [p('siriri.mp3', 46491)], credito: CARO },
  suelda: { pistas: [p('suelda.mp3', 61707)], credito: CARO },
  andarrios: { pistas: [p('andarrios.mp3', 22961)], credito: CARO },
  cucarachero: { pistas: [p('cucarachero.mp3', 31582)], credito: CARO },
  espatulilla: { pistas: [p('espatulilla.mp3', 34925)], credito: CARO },
  guacharaca: { pistas: [p('guacharaca.mp3', 48587)], credito: CARO },
  pisingo: { pistas: [p('pisingo.mp3', 33097)], credito: CARO },
  polla_azul: { pistas: [p('polla_azul.mp3', 26618)], credito: CARO },
  ventriamarillo: { pistas: [p('ventriamarillo.mp3', 26383)], credito: CARO },

  // Ranas
  charca: {
    pistas: [
      p('ranas_charca_1.mp3', 37083),
      p('ranas_charca_2.mp3', 48075),
      p('ranas_charca_3.mp3', 64611),
    ],
    credito: MAURICIO,
  },
  rana_nodriza: {
    pistas: [p('rana_nodriza.mp3', 43971), p('rana_nodriza_2.mp3', 24219)],
    credito: MAURICIO,
  },
  rana_paisa: { pistas: [p('rana_paisa.mp3', 60435)], credito: MAURICIO },
  rana_grillo: { pistas: [p('rana_grillo.mp3', 17304)], credito: MAURICIO },
  hyloscirtus: { pistas: [p('rana_chocolate.mp3', 62067)], credito: MAURICIO },
  savagei: { pistas: [p('rana_cristal_savage.mp3', 62211)], credito: MAURICIO },
  antioquiense: {
    pistas: [p('rana_cristal_antioquia.mp3', 59187)],
    credito: MAURICIO,
  },
};

/**
 * Fondo que suena siempre en Componer, con su volumen inicial (0 a 100).
 * El viento va bajito porque la grabación es fuerte. «agua» es el agua que borbotea.
 */
export const FONDO_COMPONER: Record<string, number> = {
  viento: 8,
  agua: 18,
  coro_insectos: 18,
  chinche_agua: 18,
};

export const esFondoComponer = (id: string): boolean => id in FONDO_COMPONER;

/** Dirección del archivo respetando la carpeta donde se publique la página. */
export function urlAudio(archivo: string): string {
  return `${import.meta.env.BASE_URL}${archivo}`;
}

/** Indica si un ser tiene grabación. */
export function tieneAudio(serId: string): boolean {
  return Boolean(AUDIOS[serId]);
}

export interface Banda {
  bajaHz: number;
  altaHz: number;
  picoHz: number;
}

/** Imagen del espectrograma de una pista (public/espectros/). */
export function espectroDe(archivo: string): string {
  return archivo.replace(/^audios\//, 'espectros/').replace(/\.mp3$/, '.png');
}

/** Banda de frecuencia donde está la mayor parte de la energía de una pista. */
export function bandaDe(archivo: string): Banda | null {
  return (BANDAS as Record<string, Banda>)[archivo] ?? null;
}

/** Banda de un ser: si tiene varias pistas, va de la más grave a la más aguda. */
export function bandaSer(serId: string): Banda | null {
  const bs = (AUDIOS[serId]?.pistas ?? [])
    .map((p) => bandaDe(p.archivo))
    .filter((b): b is Banda => Boolean(b));
  if (!bs.length) return null;
  return {
    bajaHz: Math.min(...bs.map((b) => b.bajaHz)),
    altaHz: Math.max(...bs.map((b) => b.altaHz)),
    picoHz: bs[0].picoHz,
  };
}

/** 2700 → «2,7 kHz»; 280 → «280 Hz». */
export function formatoHz(hz: number): string {
  if (hz < 1000) return `${Math.round(hz / 10) * 10} Hz`;
  return `${(hz / 1000).toFixed(1).replace('.', ',').replace(',0', '')} kHz`;
}

/** «2,4 – 3,6 kHz» */
export function formatoBanda(b: Banda): string {
  if (b.bajaHz >= 1000) {
    const baja = (b.bajaHz / 1000).toFixed(1).replace('.', ',').replace(',0', '');
    return `${baja} – ${formatoHz(b.altaHz)}`;
  }
  return `${formatoHz(b.bajaHz)} – ${formatoHz(b.altaHz)}`;
}
