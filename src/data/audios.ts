/**
 * Grabaciones reales de cada ser. Los archivos están en public/audios/ y se publican
 * tal como fueron entregados: los masterizados por Carolina Ortiz no se recomprimen,
 * recortan ni normalizan.
 *
 * - masterizado: suena directo, sin efectos, y en Escuchar silencia el ambiente de fondo.
 * - continuo: grabación de ambiente que se encadena sin pausas.
 * - alterna: id de otra grabación que se turna con esta en cada reproducción.
 * - bucleInicio / bucleFin: tramo en segundos que se repite como fondo (agua).
 * Los seres que no aparecen aquí usan sonido sintetizado.
 */
export interface AudioSer {
  archivo: string;
  duracionMs: number;
  credito: string;
  masterizado?: boolean;
  continuo?: boolean;
  alterna?: string;
  bucleInicio?: number;
  bucleFin?: number;
}

export const AUDIOS: Record<string, AudioSer> = {
  atrapamoscas: {
    archivo: 'audios/atrapamoscas.mp3',
    duracionMs: 60195,
    credito: 'Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  bichofue: {
    archivo: 'audios/bichofue.mp3',
    duracionMs: 64875,
    credito: 'Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  charca: {
    archivo: 'audios/ranas_charca_1.mp3',
    duracionMs: 37083,
    credito: 'Registro compartido por Mauricio Rivera Correa. Audio masterizado por Carolina Ortiz',
    masterizado: true,
    alterna: 'charca2',
  },
  garrapatero: {
    archivo: 'audios/garrapatero_campo.mp3',
    duracionMs: 3250,
    credito: 'Grabación de campo, humedal de Rionegro',
  },
  pato_silbon: {
    archivo: 'audios/pato_silbon.mp3',
    duracionMs: 51003,
    credito: 'Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  pellar: {
    archivo: 'audios/pellar.mp3',
    duracionMs: 55179,
    credito: 'Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  rana_nodriza: {
    archivo: 'audios/rana_nodriza.mp3',
    duracionMs: 43971,
    credito: 'Registro compartido por Mauricio Rivera Correa. Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  semillero: {
    archivo: 'audios/semillero.mp3',
    duracionMs: 47259,
    credito: 'Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  siriri: {
    archivo: 'audios/siriri.mp3',
    duracionMs: 46491,
    credito: 'Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  suelda: {
    archivo: 'audios/suelda.mp3',
    duracionMs: 61707,
    credito: 'Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  agua: {
    archivo: 'audios/agua_campo.mp3',
    duracionMs: 9100,
    credito: 'Grabación con hidrófono, lago del Jardín Botánico',
    continuo: true,
    bucleInicio: 0.25,
    bucleFin: 8.75,
  },
  coro_insectos: {
    archivo: 'audios/coro_insectos_campo.mp3',
    duracionMs: 10000,
    credito: 'Grabación de campo, Jardín Botánico',
    continuo: true,
  },
  aves_agua: {
    archivo: 'audios/martin_pescador.mp3',
    duracionMs: 6411,
    credito: 'Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  rana_paisa: {
    archivo: 'audios/rana_paisa.mp3',
    duracionMs: 60435,
    credito: 'Registro compartido por Mauricio Rivera Correa. Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  charca2: {
    archivo: 'audios/ranas_charca_2.mp3',
    duracionMs: 48075,
    credito: 'Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  hyloscirtus: {
    archivo: 'audios/rana_chocolate.mp3',
    duracionMs: 62067,
    credito: 'Registro compartido por Mauricio Rivera Correa. Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  savagei: {
    archivo: 'audios/rana_cristal_savage.mp3',
    duracionMs: 62211,
    credito: 'Registro compartido por Mauricio Rivera Correa. Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  antioquiense: {
    archivo: 'audios/rana_cristal_antioquia.mp3',
    duracionMs: 59187,
    credito: 'Registro compartido por Mauricio Rivera Correa. Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  polla_azul: {
    archivo: 'audios/polla_azul.mp3',
    duracionMs: 14763,
    credito: 'Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
  gavilan: {
    archivo: 'audios/gavilan.mp3',
    duracionMs: 52587,
    credito: 'Audio masterizado por Carolina Ortiz',
    masterizado: true,
  },
};

/** Dirección del archivo respetando la carpeta donde se publique la página. */
export function urlAudio(a: AudioSer): string {
  return `${import.meta.env.BASE_URL}${a.archivo}`;
}
