import seresRaw from './seres.json';
import relacionesRaw from './relaciones.json';

/**
 * Mostrar u ocultar las inflorescencias (flores) y las infrutescencias (frutos) en la copa.
 * El inventario forestal de 2025 registra al individuo como infértil; pendiente de confirmar en campo.
 */
export const FLORES_Y_FRUTOS = true;

export type ModoTemporal = 'vida' | 'dia' | 'anio';
export type MomentoId = 'amanecer' | 'dia' | 'atardecer' | 'noche';
export type TemporadaId = 'lluvias' | 'secas';
export type GrupoId =
  'centro' | 'dependiente' | 'independiente' | 'transitorio' | 'entorno' | 'posible';
export type CategoriaKrause = 'biofonia' | 'geofonia' | 'antropofonia';
export type CanalId = 'madera' | 'aire' | 'suelo' | 'agua';
export type PuntoYarumo = 'copa' | 'tronco' | 'raiz';
export type VistaId = 'completa' | 'copa' | 'tronco' | 'raices' | 'agua' | 'interior';
export type CapaVisual = 'organico' | 'lidar';
export type TipoDato = 'Registro científico' | 'Dato' | 'Relato' | 'Hipótesis';
export type ZonaArbol = 'tronco' | 'copa' | 'raices' | 'suelo' | 'agua' | 'aire' | 'entorno';
export type LugarArbol = 'dentro' | 'fuera';
export type TipoOnda =
  'air_sphere' | 'trunk_lines' | 'subsoil_roots' | 'bat_echo' | 'wet_flat' | 'city_haze';

export interface Etapa {
  anio: string;
  nombre: string;
  texto: string;
}

export interface Momento {
  id: MomentoId;
  nombre: string;
  hora: string;
  texto: string;
}

export interface Temporada {
  id: TemporadaId;
  nombre: string;
  meses: string;
  texto: string;
}

export interface GrupoInfo {
  n: string;
  t: string;
  oculto?: boolean;
}

export interface KrauseInfo {
  n: string;
  c: string;
  t: string;
}

export interface CanalInfo {
  n: string;
  c: string;
  t: string;
}

/** Estructura editable en src/data/seres.json */
export interface SerJson {
  id: string;
  nombre: string;
  especie: string;
  categoria: CategoriaKrause;
  color?: string;
  categoriaNota?: string;
  grupo: GrupoId;
  zona: ZonaArbol;
  lugar: LugarArbol;
  posicion3d: [number, number, number];
  escala?: number;
  tipoSilueta: string;
  tipoOnda: TipoOnda;
  tipoSonidoSintetizado: string;
  archivoAudio: string;
  momentosActividad: MomentoId[];
  etapasVida: {
    desde: number;
    hasta?: number;
    soloOtroPasado?: boolean;
  };
  dependeLluvias: boolean;
  tipoDato: TipoDato;
  textoFicha: string;
  descripcionSonido?: string;
  icono?: string;
  x?: number;
  y?: number;
  tipoSer: TipoSer;
  momentoTexto?: string;
  climaTexto?: string;
  frase?: string;
  plural?: boolean;
}

/** Tipo visual de cada ser: define su glifo en la leyenda y su dibujo en la escena. */
export type TipoSer = 'aves' | 'ranas' | 'mamiferos' | 'insectos' | 'arbol' | 'agua' | 'humanos';

export interface Ser {
  id: string;
  frase: string;
  plural: boolean;
  tipoSer: TipoSer;
  momentoTexto: string;
  climaTexto: string;
  nombre: string;
  sci: string;
  grupo: GrupoId;
  krause: CategoriaKrause;
  color: string;
  krauseNota?: string;
  zona: ZonaArbol;
  lugar: LugarArbol;
  tipoSilueta: string;
  tipoOnda: TipoOnda;
  tipoSonidoSintetizado: string;
  archivoAudio: string;
  tipoDato: TipoDato;
  icono: string;
  x: number;
  y: number;
  pos3d: [number, number, number];
  escala: number;
  desde?: number;
  hasta?: number;
  pasado?: boolean;
  lluvias?: boolean;
  act: MomentoId[];
  texto: string;
  sonido?: string;
}

export interface Relacion {
  de: string;
  a: string;
  punto?: PuntoYarumo;
  canal: CanalId;
  ultrasonido?: boolean;
  desde?: number;
  hasta?: number;
  pasado?: boolean;
  texto: string;
}

export interface TextoInvitacion {
  t: string;
  p: string;
  /** Qué hacer en la página para vivir esta escucha. */
  pagina?: string;
  vista: VistaId;
  focoSer: string;
  capa?: CapaVisual;
  modo?: ModoTemporal;
  momento?: MomentoId;
  pasado?: boolean;
  camara?: {
    position: [number, number, number];
    target: [number, number, number];
  };
}

export interface BloqueIdentidad {
  titulo: string;
  items: { texto: string; tipo: TipoDato }[];
}

export interface VistaPreset {
  id: VistaId;
  nombre: string;
  atajo: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const MODOS: { id: ModoTemporal; n: string }[] = [
  { id: 'vida', n: 'La vida del árbol' },
  { id: 'dia', n: 'El día' },
  { id: 'anio', n: 'El año' },
];

export const ETAPAS: Etapa[] = [
  {
    anio: 'hacia 2011',
    nombre: 'Brota',
    texto: 'Germina solo, bajo una palma, y crece rápido hacia la luz.',
  },
  {
    anio: 'en su juventud',
    nombre: 'Se reitera',
    texto:
      'Una poda corta su tronco. Desde el corte el árbol sigue creciendo y se divide en dos ejes.',
  },
  {
    anio: '',
    nombre: 'Hoy',
    texto:
      'Tiene unos quince años y es macho. Sus dos ejes miden 8 m. Empieza a sonar Yarumo polifónico.',
  },
  {
    anio: 'hacia 2041',
    nombre: 'Vejez y claro',
    texto:
      'Un yarumo vive unos treinta años. Al caer abre un claro donde despiertan otras semillas.',
  },
];

export const MOMENTOS: Momento[] = [
  {
    id: 'amanecer',
    nombre: 'Amanecer',
    hora: '5:30 a 7:00',
    texto: 'El coro de aves llena la copa.',
  },
  {
    id: 'dia',
    nombre: 'Día',
    hora: '7:00 a 17:30',
    texto: 'Abejas en las flores, hormigas dentro del tallo.',
  },
  {
    id: 'atardecer',
    nombre: 'Atardecer',
    hora: '17:30 a 20:30',
    texto: 'La rana canta en la vegetación, sobre todo después de la lluvia.',
  },
  {
    id: 'noche',
    nombre: 'Noche',
    hora: '20:30 a 5:30',
    texto:
      'Los murciélagos llegan a comer los frutos y se orientan con sonidos que quedan fuera del oído humano.',
  },
];

export const TEMPORADAS: Temporada[] = [
  {
    id: 'lluvias',
    nombre: 'Lluvias',
    meses: 'marzo a mayo y septiembre a noviembre',
    texto: 'Las ranas cantan más y se forman charcos que sirven a los anfibios.',
  },
  {
    id: 'secas',
    nombre: 'Menos lluvias',
    meses: 'diciembre a febrero y junio a agosto',
    texto:
      'El suelo se seca y bajan los cantos de las ranas. El yarumo sigue floreciendo y dejando caer hojarasca.',
  },
];

export const KRAUSE: Record<CategoriaKrause, KrauseInfo> = {
  biofonia: {
    n: 'Biofonía',
    c: '#52b77a',
    t: 'Voces de seres vivos no humanos',
  },
  geofonia: { n: 'Geofonía', c: '#3fa7d6', t: 'Agua, clima y suelo' },
  antropofonia: {
    n: 'Antropofonía',
    c: '#e88b3d',
    t: 'Instrumentos de agua y voz humana',
  },
};

export const GRUPOS: Record<GrupoId, GrupoInfo> = {
  centro: { n: 'Centro', t: 'El yarumo, centro del espécimen' },
  dependiente: {
    n: 'Permanentes dependientes',
    t: 'Viven del árbol o dentro de él',
  },
  independiente: {
    n: 'Permanentes independientes',
    t: 'Vuelven todo el año sin depender de él',
  },
  transitorio: {
    n: 'Transitorios',
    t: 'Pasan en ciertos momentos del día, del año o del clima',
  },
  entorno: {
    n: 'Entorno',
    t: 'El agua de abajo, la lluvia y el viento',
  },
  posible: {
    n: 'Voces del humedal',
    t: 'Las voces que sonarían si el humedal siguiera aquí',
  },
};

export const ZONA_LABELS: Record<ZonaArbol, string> = {
  copa: 'Copa',
  tronco: 'Tronco',
  raices: 'Raíces',
  suelo: 'Suelo',
  agua: 'Agua',
  aire: 'Aire',
  entorno: 'Entorno',
};

export function etiquetaOrigenDato(tipo: TipoDato): string {
  return tipo === 'Dato' ? 'Registro científico' : tipo;
}

export function describirCuandoSuena(s: Ser): string {
  const desde = s.desde ?? 0;
  const hasta = s.hasta ?? 3;
  let frase: string;
  if (desde === 0 && hasta === 3) {
    frase = 'Durante toda la vida del árbol';
  } else if (desde === 1 && hasta === 3) {
    frase = 'Desde que el árbol se reitera hasta su vejez';
  } else if (desde === 2 && hasta === 3) {
    frase = 'Desde hoy hasta la vejez del árbol';
  } else if (desde === 3 && hasta === 3) {
    frase = 'Solo cuando el árbol cae y abre un claro';
  } else if (desde === hasta) {
    frase = `Solo en «${ETAPAS[desde]?.nombre ?? 'esta etapa'}»`;
  } else {
    const inicio = ETAPAS[desde]?.nombre ?? 'su inicio';
    const fin = ETAPAS[hasta]?.nombre ?? 'su vejez';
    frase = `Desde «${inicio}» hasta «${fin}»`;
  }
  if (s.pasado) {
    return `Con «Voces del humedal» (${frase.charAt(0).toLowerCase()}${frase.slice(1)})`;
  }
  return frase;
}

export const CANALES: Record<CanalId, CanalInfo> = {
  madera: {
    n: 'Madera',
    c: '#d89b3c',
    t: 'La vibración que recorre el tronco hueco',
  },
  aire: { n: 'Aire', c: '#54b67f', t: 'Cantos, gritos, lluvia y viento' },
  suelo: {
    n: 'Suelo',
    c: '#b87a52',
    t: 'Lo que tiembla y se mueve bajo tierra',
  },
  agua: {
    n: 'Agua',
    c: '#3fa7d6',
    t: 'El agua que sostiene, despierta y lleva',
  },
};

export const VISTAS: VistaPreset[] = [
  {
    id: 'completa',
    nombre: 'Árbol completo',
    atajo: '1',
    position: [0.6, 4.1, 14.2],
    target: [0, 2.5, 0],
  },
  {
    id: 'copa',
    nombre: 'Copa',
    atajo: '2',
    position: [3.6, 8.2, 7.6],
    target: [0.1, 6.7, 0],
  },
  {
    id: 'tronco',
    nombre: 'Tronco hueco',
    atajo: '3',
    position: [1.35, 1.85, 5.2],
    target: [0.0, 1.35, 0],
  },
  {
    id: 'raices',
    nombre: 'Raíces y suelo',
    atajo: '4',
    position: [-3.2, -1.2, 7.4],
    target: [0, -1.6, 0],
  },
  {
    id: 'agua',
    nombre: 'Agua subterránea',
    atajo: '5',
    position: [1.4, -2.5, 8.4],
    target: [0, -2.8, 0],
  },
  {
    id: 'interior',
    nombre: 'Dentro del tronco',
    atajo: '6',
    position: [0.0, 0.14, 0.0],
    target: [0.0, 2.2, 0.0],
  },
];

export const PUNTOS_YARUMO_3D: Record<PuntoYarumo, [number, number, number]> = {
  copa: [0.0, 7.1, 0.0],
  tronco: [0.0, 0.85, 0.05],
  raiz: [0.0, -0.75, 0.0],
};

function mapSerFromJson(raw: SerJson): Ser {
  return {
    id: raw.id,
    tipoSer: raw.tipoSer,
    frase: raw.frase ?? raw.nombre.toLowerCase(),
    plural: Boolean(raw.plural),
    momentoTexto: raw.momentoTexto ?? 'Todo el día',
    climaTexto: raw.climaTexto ?? '',
    nombre: raw.nombre,
    sci: raw.especie,
    grupo: raw.grupo,
    krause: raw.categoria,
    color: raw.color || KRAUSE[raw.categoria].c,
    krauseNota: raw.categoriaNota,
    zona: raw.zona,
    lugar: raw.lugar,
    tipoSilueta: raw.tipoSilueta || raw.id,
    tipoOnda: raw.tipoOnda || 'air_sphere',
    tipoSonidoSintetizado: raw.tipoSonidoSintetizado || raw.id,
    archivoAudio: raw.archivoAudio ?? '',
    tipoDato: raw.tipoDato || 'Registro científico',
    icono: raw.icono || 'bird',
    x: raw.x ?? 400,
    y: raw.y ?? 400,
    pos3d: raw.posicion3d,
    escala: typeof raw.escala === 'number' ? Math.max(0.7, Math.min(1.4, raw.escala)) : 1.0,
    desde: raw.etapasVida?.desde ?? 0,
    hasta: raw.etapasVida?.hasta ?? 3,
    pasado: Boolean(raw.etapasVida?.soloOtroPasado),
    lluvias: Boolean(raw.dependeLluvias),
    act: raw.momentosActividad ?? ['amanecer', 'dia', 'atardecer', 'noche'],
    texto: raw.textoFicha,
    sonido: raw.descripcionSonido,
  };
}

/** Nombre, posición en la leyenda y color de cada tipo de ser. */
export const TIPOS_SER: Record<TipoSer, { n: string; i: number; c: string }> = {
  aves: { n: 'Aves', i: 0, c: '#c0f53d' },
  ranas: { n: 'Ranas', i: 1, c: '#17e896' },
  mamiferos: { n: 'Mamíferos y reptiles', i: 2, c: '#bf9340' },
  insectos: { n: 'Insectos', i: 3, c: '#c9f1d3' },
  arbol: { n: 'Árbol y suelo', i: 4, c: '#359754' },
  agua: { n: 'Agua, lluvia y viento', i: 5, c: '#4fb2ec' },
  humanos: { n: 'Instrumentos y voz', i: 6, c: '#e88b3d' },
};

/** Glifo SVG de cada tipo de ser (mismo dibujo que las burbujas de la escena). */
export function glifoSer(t: TipoSer): string {
  const { c, i: k } = TIPOS_SER[t];
  let o = `<circle cx="9" cy="9" r="7" fill="${c}" fill-opacity="${k === 4 ? 0.75 : 0.16}" stroke="${c}" stroke-width="1.7" ${k === 3 ? 'stroke-dasharray="2.2 2.2"' : ''}/>`;
  if (k === 1) o += `<circle cx="9" cy="9" r="3.6" fill="none" stroke="${c}" stroke-width="1.5"/>`;
  if (k === 2) o += `<circle cx="9" cy="9" r="3" fill="${c}"/>`;
  if (k === 5) o += `<path d="M4 7.5h10M4 11h10" stroke="${c}" stroke-width="1.3"/>`;
  if (k === 6)
    o += `<circle cx="9" cy="9" r="4.2" fill="none" stroke="${c}" stroke-width="1.3"/><circle cx="9" cy="9" r="1.6" fill="${c}"/>`;
  return `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">${o}</svg>`;
}

export const SERES: Ser[] = (seresRaw as SerJson[]).map(mapSerFromJson);

export const SER_MAP: Record<string, Ser> = Object.fromEntries(SERES.map((s) => [s.id, s]));

export const RELACIONES: Relacion[] = relacionesRaw as Relacion[];

/** Conteos calculados dinámicamente desde seres.json */
export const KRAUSE_COUNTS: Record<CategoriaKrause, number> = {
  biofonia: SERES.filter((s) => s.krause === 'biofonia').length,
  geofonia: SERES.filter((s) => s.krause === 'geofonia').length,
  antropofonia: SERES.filter((s) => s.krause === 'antropofonia').length,
};

export const TEXTOS: TextoInvitacion[] = [
  {
    t: 'Adentro',
    p: 'El tallo del yarumo es hueco. Dentro viven miles de hormigas que lo cuidan y se alimentan de él. Ellas escuchan con las patas, a través de la madera.',
    pagina:
      'Entra a «Dentro del tronco» y toca a las hormigas Azteca. Piensa en lo que ocurre ahí, a unos centímetros de la corteza.',
    vista: 'tronco',
    focoSer: 'hormigas',
    capa: 'lidar',
  },
  {
    t: 'A plena luz',
    p: 'Durante el día el yarumo recibe a las aves que buscan sus frutos y los insectos de su copa. El bichofue, el sirirí y la suelda cantan desde las ramas, y la cigarra andina llena el aire con su zumbido.',
    pagina:
      'Elige «El día» y luego «Día», acércate a la copa y toca al bichofue, al sirirí y a la suelda. Escucha cómo sus cantos se cruzan con el zumbido de la cigarra.',
    vista: 'copa',
    focoSer: 'bichofue',
    modo: 'dia',
    momento: 'dia',
  },
  {
    t: 'La noche',
    p: 'Cuando el parque cierra, el yarumo sigue recibiendo visitas. Los murciélagos llegan a comer sus frutos y se orientan con cantos que quedan fuera del oído humano. A esa hora la rana canta entre las hojas.',
    pagina:
      'Elige «El día» y luego «Noche», acércate a la copa y toca a los murciélagos y a la rana grillo. Escucha el árbol de noche, rodeado de esos sonidos.',
    vista: 'copa',
    focoSer: 'murcielagos',
    modo: 'dia',
    momento: 'noche',
  },
  {
    t: 'Las aguas que alguna vez fluyeron',
    p: 'Este lugar fue parte de un humedal. Hubo lagunas, garzas y ranas donde hoy hay calles y edificios. El sonido que recorre el árbol viene de otro humedal de Antioquia.',
    pagina:
      'Activa «Voces del humedal», acércate al agua subterránea y toca las ranas de charca. Escucha y recuerda un agua que hayas conocido. Esa memoria también forma parte de lo que puede volver.',
    vista: 'agua',
    focoSer: 'agua',
    pasado: true,
  },
];

export const RETRATO: [string, string][] = [
  ['Especie', 'Cecropia peltata L. (Urticaceae)'],
  ['Sexo', 'Macho'],
  ['Edad', 'Unos 15 años'],
  ['Altura', '8 m'],
  ['Ejes', 'Dos, nacidos de una reiteración tras una poda'],
  ['Particularidad', 'Único yarumo de dos ejes del parque, registrados como reiteraciones a y b'],
  ['Origen', 'Árbol nativo'],
  ['Diámetro de los ejes', '19,3 cm y 14,8 cm a la altura del pecho'],
  ['Altura del fuste', '4 m'],
  ['Ubicación', 'Sala Abierta, jardinera 1 · 1.500 m s. n. m.'],
  ['Estado de conservación', 'Preocupación menor (UICN)'],
];

export const BLOQUES_IDENTIDAD: BloqueIdentidad[] = [
  {
    titulo: 'Biografía',
    items: [
      {
        texto: 'En 2012 crecía bajo una palma, en una Sala Abierta con más luz.',
        tipo: 'Relato',
      },
      {
        texto: 'Probablemente germinó solo y alcanzó el dosel en unos tres años.',
        tipo: 'Hipótesis',
      },
      {
        texto: 'Una poda lo hizo reiterarse y hoy son dos árboles en uno.',
        tipo: 'Dato',
      },
    ],
  },
  {
    titulo: 'Huellas humanas',
    items: [
      {
        texto:
          'Los mediadores le hicieron cicatrices para ver salir a las hormigas. Ya no se hacen nuevas.',
        tipo: 'Relato',
      },
      {
        texto:
          'La ronda alrededor del yarumo es el punto de partida de la conversación en la mediación.',
        tipo: 'Relato',
      },
      {
        texto: 'En el territorio hay lugares que llevan su nombre, Yarumal y Yarumito.',
        tipo: 'Dato',
      },
    ],
  },
  {
    titulo: 'Memoria del lugar',
    items: [
      {
        texto:
          'El corredor del Parque Norte, el Jardín Botánico, Explora y las universidades fue un humedal hasta hace unos 40 a 50 años.',
        tipo: 'Relato',
      },
      {
        texto: 'El lago del Parque Norte es la única laguna que sobrevive de ese sistema.',
        tipo: 'Relato',
      },
      {
        texto:
          'La Sala Abierta está bajo el nivel freático y se bombea agua para que no se inunde.',
        tipo: 'Dato',
      },
    ],
  },
  {
    titulo: 'Futuro',
    items: [
      {
        texto: 'Un yarumo vive unos 30 años. Este tiene unos 15 y está a la mitad de su vida.',
        tipo: 'Dato',
      },
      {
        texto: 'Al caer abrirá un claro que dará paso a otras especies.',
        tipo: 'Dato',
      },
      {
        texto: 'La memoria que recuerda el futuro orienta esta capa.',
        tipo: 'Relato',
      },
    ],
  },
];

/** Color propio de cada ser (editable en seres.json), con respaldo en su categoría */
export function colorDeSer(s: Ser): string {
  return s.color || KRAUSE[s.krause].c;
}

export interface EstadoFiltro {
  modo: ModoTemporal;
  etapa: number;
  momento: MomentoId;
  temporada: TemporadaId;
  grupo: 'todos' | GrupoId;
  krause: 'todas' | CategoriaKrause;
  pasado: boolean;
  canales: Record<CanalId, boolean>;
}

export function getEtapaEfectiva(f: Pick<EstadoFiltro, 'modo' | 'etapa'>): number {
  return f.modo === 'vida' ? f.etapa : 2;
}

/** Indica si el ser está presente en la etapa de vida / pasado actual */
export function esSerEnTiempoActual(s: Ser, f: EstadoFiltro): boolean {
  const et = getEtapaEfectiva(f);
  return (!s.pasado || f.pasado) && et >= (s.desde ?? 0) && et <= (s.hasta ?? 3);
}

/** Indica si el ser está visible en la etapa, momento del día, temporada, pasado y filtros actuales */
export function esSerVisible(s: Ser, f: EstadoFiltro): boolean {
  return esSerEnTiempoActual(s, f) && esSerActivo(s, f) && estaEnGrupo(s, f);
}

/** Nota breve cuando un ser pertenece a otra etapa de vida o a «Otro pasado posible» */
export function notaTemporalSer(s: Ser, f: EstadoFiltro): string {
  if (s.pasado && !f.pasado) {
    return 'Con «Voces del humedal»';
  }
  const et = getEtapaEfectiva(f);
  if (et < (s.desde ?? 0)) {
    const nombreEtapa = ETAPAS[s.desde ?? 0]?.nombre;
    if (s.desde === 3) {
      return 'Solo en «Vejez y claro»';
    }
    return nombreEtapa ? `Desde «${nombreEtapa}»` : 'En una etapa posterior';
  }
  if (et > (s.hasta ?? 3)) {
    return 'En etapas anteriores';
  }
  return '';
}

export function esSerActivo(s: Ser, f: EstadoFiltro): boolean {
  if (f.modo === 'dia') {
    return (s.act || []).includes(f.momento);
  }
  if (f.modo === 'anio' && f.temporada === 'secas' && s.lluvias) {
    return false;
  }
  return true;
}

export function estaEnKrause(s: Ser, f: Pick<EstadoFiltro, 'krause'>): boolean {
  return f.krause === 'todas' || s.krause === f.krause;
}

export function estaEnGrupo(s: Ser, f: Pick<EstadoFiltro, 'grupo' | 'krause'>): boolean {
  if (!estaEnKrause(s, f)) return false;
  if (f.grupo === 'todos') return true;
  return s.grupo === f.grupo || (s.id === 'yarumo' && f.krause === 'todas');
}

export function esRelacionVisible(r: Relacion, f: EstadoFiltro): boolean {
  const et = getEtapaEfectiva(f);
  const de = SER_MAP[r.de];
  const a = SER_MAP[r.a];
  if (!de || !a) return false;
  if (!f.canales[r.canal]) return false;
  if (r.pasado && !f.pasado) return false;
  if (et < (r.desde ?? 0) || et > (r.hasta ?? 3)) return false;
  return esSerVisible(de, f) && esSerVisible(a, f);
}

export function describirEstadoSer(s: Ser, f: EstadoFiltro): string {
  const notaTemp = notaTemporalSer(s, f);
  if (notaTemp) {
    return `${notaTemp}. Se muestra atenuado en este momento.`;
  }
  if (!esSerActivo(s, f)) {
    if (f.modo === 'dia') {
      const nombres = s.act
        .map((id) => MOMENTOS.find((m) => m.id === id)?.nombre.toLowerCase() ?? id)
        .join(', ');
      return `En este momento del día no está activo. Se escucha en ${nombres}.`;
    }
    return 'En la temporada de menos lluvias su presencia baja.';
  }
  if (!estaEnGrupo(s, f)) {
    return 'Está fuera de los filtros seleccionados.';
  }
  return '';
}

/**
 * Familia gráfica unificada de línea continua fina (cuadrícula [-6.5, 6.5] centrada en 0,0).
 * Sin rellenos, sombras, degradados ni detalles internos; compartida por ICON_PATHS y silhouettes.ts.
 */
export const MINIMAL_LINE_PATHS: Record<string, string> = {
  // 24 seres de seres.json
  yarumo:
    'M 0 5.8 L 0 1.4 C -1.4 -0.4 -2.2 -1.8 -2.6 -3.2 C -4.6 -3.2 -5.4 -5.2 -2.8 -5.6 C -1.4 -5.8 -0.6 -4.8 0 -5.4 C 0.6 -4.8 1.4 -5.8 2.8 -5.6 C 5.4 -5.2 4.6 -3.2 2.6 -3.2 C 2.2 -1.8 1.4 -0.4 0 1.4',
  hormigas:
    'M -5.6 1.6 C -5.6 -0.2 -3.4 -0.4 -2.4 0.8 C -1.6 -0.2 0.2 -0.4 1.0 0.4 C 1.8 -0.8 3.6 -0.8 3.8 0.4 C 3.6 1.6 1.8 1.6 1.0 0.6 C 0.2 1.4 -1.6 1.2 -2.4 0.8 C -3.4 2.4 -5.6 2.6 -5.6 1.6 M 3.5 -0.2 Q 4.8 -2.2 5.8 -2.0 M 3.7 0.5 Q 4.8 0.8 5.8 2.0',
  hongos:
    'M -4.8 0.2 C -4.4 -4.6 4.4 -4.6 4.8 0.2 C 2.2 0.2 1.0 0.2 0.6 0.2 C 0.4 2.2 0.6 3.8 1.6 4.8 C 2.8 5.4 4.2 5.2 5.2 4.4 M -0.6 0.2 C -0.4 2.2 -0.6 3.8 -1.6 4.8 C -2.8 5.4 -4.2 5.2 -5.2 4.4',
  suelo:
    'M -5.6 1.6 C -4.0 -2.4 -1.8 3.0 0.2 -0.4 C 2.0 -3.4 4.0 -2.4 5.6 -0.6 M -3.6 3.8 Q 0 2.8 3.6 3.8',
  agua: 'M -5.8 -1.6 Q -3.0 -3.6 0 -1.6 T 5.8 -1.6 M -5.8 1.8 Q -3.0 -0.2 0 1.8 T 5.8 1.8',
  lluvia: 'M -3.2 -3.0 L -4.4 0.8 M 0.6 -3.8 L -0.6 0.4 M 4.2 -1.4 L 3.0 2.8',
  viento:
    'M -5.8 -1.4 Q -2.2 -2.8 1.4 -1.4 C 3.4 -0.6 4.8 -1.6 4.4 -3.2 C 4.0 -4.4 2.4 -4.2 2.2 -3.0 M -5.2 2.2 Q -1.2 0.8 2.8 2.2 C 4.6 2.8 5.6 1.8 5.0 0.6',
  bichofue:
    'M 5.8 -2.2 L 2.8 -1.2 C 2.4 1.6 0.6 2.8 -1.4 3.0 L -5.4 5.4 L -2.6 1.2 C -2.8 -1.6 -0.4 -3.6 1.6 -3.6 C 2.6 -3.6 3.0 -2.8 3.0 -2.4 Z',
  azulejo:
    'M -5.4 -1.6 L -2.8 -2.4 C -2.2 -3.8 -0.2 -4.0 1.4 -2.4 C 2.8 -1.0 3.0 0.8 2.4 2.0 L 5.4 4.8 L 1.0 2.8 C -1.4 3.0 -3.2 1.4 -3.0 -0.8 Z',
  siriri:
    'M 5.4 -2.4 L 2.6 -1.6 C 2.4 1.0 0.6 2.4 -1.4 2.6 L -4.8 5.4 L -2.4 1.0 C -4.0 -0.8 -5.4 -3.2 -5.6 -4.8 C -3.4 -3.8 -1.6 -2.2 -0.6 -1.2 C 0.2 -3.2 1.8 -3.6 2.8 -2.8 Z',
  pigua:
    'M 0 -4.2 C 0.8 -4.2 0.8 -2.6 1.0 -2.0 C 3.2 -2.4 5.2 -1.8 6.0 -0.8 L 5.2 0.8 C 3.6 1.2 1.8 1.0 1.0 1.0 L 1.8 5.2 Q 0 5.8 -1.8 5.2 L -1.0 1.0 C -1.8 1.0 -3.6 1.2 -5.2 0.8 L -6.0 -0.8 C -5.2 -1.8 -3.2 -2.4 -1.0 -2.0 C -0.8 -2.6 -0.8 -4.2 0 -4.2 Z',
  murcielagos:
    'M -1.0 -2.0 L -0.6 -3.6 L 0 -2.4 L 0.6 -3.6 L 1.0 -2.0 C 3.0 -3.4 5.0 -2.6 6.0 -1.2 C 4.8 0.4 4.0 1.4 3.4 2.2 C 2.6 1.2 1.8 1.6 1.0 2.4 L 0 3.6 L -1.0 2.4 C -1.8 1.6 -2.6 1.2 -3.4 2.2 C -4.0 1.4 -4.8 0.4 -6.0 -1.2 C -5.0 -2.6 -3.0 -3.4 -1.0 -2.0 Z',
  insectos:
    'M 0 -3.2 C 1.2 -3.2 1.8 -1.8 1.6 0.2 C 1.4 2.4 0.8 4.0 0 4.4 C -0.8 4.0 -1.4 2.4 -1.6 0.2 C -1.8 -1.8 -1.2 -3.2 0 -3.2 M -1.4 -1.0 C -4.6 -3.6 -6.0 -0.6 -4.0 1.0 C -2.8 1.8 -1.8 1.2 -1.4 0.4 M 1.4 -1.0 C 4.6 -3.6 6.0 -0.6 4.0 1.0 C 2.8 1.8 1.8 1.2 1.4 0.4',
  rana: 'M -4.2 3.2 C -5.4 2.4 -5.0 0.4 -3.2 -0.4 C -1.2 -2.6 1.4 -3.4 3.2 -2.2 C 4.6 -1.2 5.4 -0.4 5.2 0.8 C 4.8 2.2 3.2 2.8 1.2 3.2 L -4.2 3.2 M -2.8 3.2 C -4.4 3.2 -4.6 1.4 -2.6 0.8',
  ardilla:
    'M -2.0 4.4 C -5.4 3.4 -5.6 -1.6 -2.6 -3.8 C -0.8 -5.0 0.4 -3.2 -1.0 -1.8 C -2.2 -0.6 -2.0 1.4 -1.0 2.4 C -0.6 0.2 0.8 -1.6 2.2 -2.0 L 2.4 -3.4 L 3.4 -2.2 C 4.8 -1.8 5.4 -0.4 4.4 0.4 C 3.4 0.8 3.0 1.4 3.4 2.6 C 3.6 3.8 2.4 4.6 0.6 4.6 L -2.0 4.4',
  iguana:
    'M 5.6 -1.2 C 4.4 -2.4 2.4 -2.2 0.8 -1.0 C -1.0 0.2 -2.8 0.4 -4.6 1.4 C -5.8 2.2 -5.6 3.8 -3.8 3.4 C -2.0 3.0 -0.6 1.8 1.2 1.4 C 2.8 1.0 4.4 0.4 5.6 -1.2 Z',
  golondrinas:
    'M 0 -3.8 C 0.6 -3.6 0.6 -2.2 0.8 -1.6 C 2.8 -2.2 4.8 -3.2 6.0 -4.4 C 4.6 -1.6 3.0 0.2 0.8 1.0 L 2.2 5.2 L 0 2.6 L -2.2 5.2 L -0.8 1.0 C -3.0 0.2 -4.6 -1.6 -6.0 -4.4 C -4.8 -3.2 -2.8 -2.2 -0.8 -1.6 C -0.6 -2.2 -0.6 -3.6 0 -3.8 Z',
  urania:
    'M 0 -3.2 C 1.8 -5.0 4.8 -5.0 5.6 -2.8 C 6.0 -1.0 4.4 0.4 2.4 0.8 C 4.2 1.6 4.2 3.2 3.4 4.2 L 2.8 5.6 L 1.8 3.6 C 1.0 3.4 0.4 2.6 0 1.8 C -0.4 2.6 -1.0 3.4 -1.8 3.6 L -2.8 5.6 L -3.4 4.2 C -4.2 3.2 -4.2 1.6 -2.4 0.8 C -4.4 0.4 -6.0 -1.0 -5.6 -2.8 C -4.8 -5.0 -1.8 -5.0 0 -3.2 Z',
  zarigueyas:
    'M 5.6 -0.2 L 2.6 -1.8 C 1.0 -2.8 -1.4 -2.6 -2.8 -1.0 C -4.0 0.4 -5.4 1.4 -5.2 3.2 C -5.0 4.6 -3.4 4.8 -3.0 3.6 C -2.8 2.8 -3.6 2.4 -4.0 3.0 M 5.6 -0.2 L 2.8 1.4 C 1.0 2.2 -1.2 2.2 -2.6 1.0',
  otras_aves:
    'M 5.8 -3.4 L 1.4 -1.4 C 1.6 1.0 0.2 2.6 -1.6 3.2 L -4.8 5.2 L -2.8 1.6 C -4.2 -0.6 -5.0 -2.6 -5.0 -4.4 C -2.8 -3.4 -1.2 -1.8 -0.2 -0.8 C 0.2 -2.2 1.0 -2.4 1.6 -1.8',
  aves_agua:
    'M 5.8 -1.4 L 2.0 -2.4 C 1.2 -3.8 -0.8 -3.6 -1.8 -2.0 C -2.6 -0.8 -2.6 0.6 -2.0 1.4 L -4.8 3.2 L -0.6 2.0 C 1.2 1.8 2.2 0.4 2.2 -0.8 Z M -4.8 4.6 Q 0 3.6 4.8 4.6',
  charca:
    'M -3.6 1.8 C -4.8 1.2 -4.4 -0.6 -2.6 -1.2 C -0.8 -3.0 1.4 -3.6 3.0 -2.6 C 4.2 -1.8 4.8 -1.0 4.6 0.0 C 4.2 1.2 2.6 1.6 0.8 1.8 L -3.6 1.8 M -5.4 4.2 Q 0 5.4 5.4 4.2',
  garzas:
    'M 5.6 -3.8 L 2.2 -4.2 C 0.4 -3.6 1.8 -1.4 0.4 -0.2 C -1.4 -0.8 -3.8 0.2 -4.6 1.6 C -3.4 2.8 -1.2 3.0 0.6 2.2 C 1.8 1.6 2.2 0.4 1.6 -0.6 M -1.0 2.6 L -1.2 5.8 M 0.4 2.4 L 1.2 5.8',
  claro:
    'M -4.8 1.0 C -4.4 -3.0 0.6 -3.0 1.0 1.0 M -1.9 1.0 L -1.9 4.2 M 0.8 2.4 C 1.0 -0.4 4.8 -0.4 5.0 2.4 M 2.9 2.4 L 2.9 4.6',
  noise: 'M -5.8 0 C -4.6 -3.6 -3.4 3.6 -2.2 0 C -1.0 -4.8 0.4 4.8 1.6 0 C 2.8 -3.0 4.2 3.0 5.8 0',
};

function makeMinimalIconPath(d: string, colorOrCategory: string): string {
  const color = colorOrCategory.startsWith('#')
    ? colorOrCategory
    : (KRAUSE[colorOrCategory as CategoriaKrause]?.c ?? '#52b77a');
  return `<path fill="none" stroke="${color}" stroke-opacity="0.84" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
}

/** Iconos minimalistas de una sola línea fina, uniforme y en el color propio de cada ser con transparencia leve */
export const ICON_PATHS: Record<string, string> = {
  // Claves genéricas (compatibles con ser.icono)
  tree: makeMinimalIconPath(MINIMAL_LINE_PATHS.yarumo, SER_MAP.yarumo?.color ?? 'biofonia'),
  ant: makeMinimalIconPath(MINIMAL_LINE_PATHS.hormigas, SER_MAP.hormigas?.color ?? 'biofonia'),
  fungus: makeMinimalIconPath(MINIMAL_LINE_PATHS.hongos, SER_MAP.hongos?.color ?? 'biofonia'),
  bug: makeMinimalIconPath(MINIMAL_LINE_PATHS.suelo, SER_MAP.suelo?.color ?? 'biofonia'),
  drop: makeMinimalIconPath(MINIMAL_LINE_PATHS.agua, SER_MAP.agua?.color ?? 'geofonia'),
  rain: makeMinimalIconPath(MINIMAL_LINE_PATHS.lluvia, SER_MAP.lluvia?.color ?? 'geofonia'),
  wind: makeMinimalIconPath(MINIMAL_LINE_PATHS.viento, SER_MAP.viento?.color ?? 'geofonia'),
  bird: makeMinimalIconPath(MINIMAL_LINE_PATHS.bichofue, SER_MAP.bichofue?.color ?? 'biofonia'),
  bat: makeMinimalIconPath(
    MINIMAL_LINE_PATHS.murcielagos,
    SER_MAP.murcielagos?.color ?? 'biofonia',
  ),
  bee: makeMinimalIconPath(MINIMAL_LINE_PATHS.insectos, SER_MAP.insectos?.color ?? 'biofonia'),
  frog: makeMinimalIconPath(MINIMAL_LINE_PATHS.rana, SER_MAP.rana?.color ?? 'biofonia'),
  squirrel: makeMinimalIconPath(MINIMAL_LINE_PATHS.ardilla, SER_MAP.ardilla?.color ?? 'biofonia'),
  lizard: makeMinimalIconPath(MINIMAL_LINE_PATHS.iguana, SER_MAP.iguana?.color ?? 'biofonia'),
  moth: makeMinimalIconPath(MINIMAL_LINE_PATHS.urania, SER_MAP.urania?.color ?? 'biofonia'),
  opossum: makeMinimalIconPath(
    MINIMAL_LINE_PATHS.zarigueyas,
    SER_MAP.zarigueyas?.color ?? 'biofonia',
  ),
  noise: makeMinimalIconPath(MINIMAL_LINE_PATHS.noise, 'antropofonia'),

  // Claves individuales de los 24 seres
  yarumo: makeMinimalIconPath(MINIMAL_LINE_PATHS.yarumo, SER_MAP.yarumo?.color ?? 'biofonia'),
  hormigas: makeMinimalIconPath(MINIMAL_LINE_PATHS.hormigas, SER_MAP.hormigas?.color ?? 'biofonia'),
  hongos: makeMinimalIconPath(MINIMAL_LINE_PATHS.hongos, SER_MAP.hongos?.color ?? 'biofonia'),
  suelo: makeMinimalIconPath(MINIMAL_LINE_PATHS.suelo, SER_MAP.suelo?.color ?? 'biofonia'),
  agua: makeMinimalIconPath(MINIMAL_LINE_PATHS.agua, SER_MAP.agua?.color ?? 'geofonia'),
  lluvia: makeMinimalIconPath(MINIMAL_LINE_PATHS.lluvia, SER_MAP.lluvia?.color ?? 'geofonia'),
  viento: makeMinimalIconPath(MINIMAL_LINE_PATHS.viento, SER_MAP.viento?.color ?? 'geofonia'),
  bichofue: makeMinimalIconPath(MINIMAL_LINE_PATHS.bichofue, SER_MAP.bichofue?.color ?? 'biofonia'),
  azulejo: makeMinimalIconPath(MINIMAL_LINE_PATHS.azulejo, SER_MAP.azulejo?.color ?? 'biofonia'),
  siriri: makeMinimalIconPath(MINIMAL_LINE_PATHS.siriri, SER_MAP.siriri?.color ?? 'biofonia'),
  pigua: makeMinimalIconPath(MINIMAL_LINE_PATHS.pigua, SER_MAP.pigua?.color ?? 'biofonia'),
  murcielagos: makeMinimalIconPath(
    MINIMAL_LINE_PATHS.murcielagos,
    SER_MAP.murcielagos?.color ?? 'biofonia',
  ),
  insectos: makeMinimalIconPath(MINIMAL_LINE_PATHS.insectos, SER_MAP.insectos?.color ?? 'biofonia'),
  rana: makeMinimalIconPath(MINIMAL_LINE_PATHS.rana, SER_MAP.rana?.color ?? 'biofonia'),
  ardilla: makeMinimalIconPath(MINIMAL_LINE_PATHS.ardilla, SER_MAP.ardilla?.color ?? 'biofonia'),
  iguana: makeMinimalIconPath(MINIMAL_LINE_PATHS.iguana, SER_MAP.iguana?.color ?? 'biofonia'),
  golondrinas: makeMinimalIconPath(
    MINIMAL_LINE_PATHS.golondrinas,
    SER_MAP.golondrinas?.color ?? 'biofonia',
  ),
  urania: makeMinimalIconPath(MINIMAL_LINE_PATHS.urania, SER_MAP.urania?.color ?? 'biofonia'),
  zarigueyas: makeMinimalIconPath(
    MINIMAL_LINE_PATHS.zarigueyas,
    SER_MAP.zarigueyas?.color ?? 'biofonia',
  ),
  otras_aves: makeMinimalIconPath(
    MINIMAL_LINE_PATHS.otras_aves,
    SER_MAP.otras_aves?.color ?? 'biofonia',
  ),
  aves_agua: makeMinimalIconPath(
    MINIMAL_LINE_PATHS.aves_agua,
    SER_MAP.aves_agua?.color ?? 'biofonia',
  ),
  charca: makeMinimalIconPath(MINIMAL_LINE_PATHS.charca, SER_MAP.charca?.color ?? 'biofonia'),
  garzas: makeMinimalIconPath(MINIMAL_LINE_PATHS.garzas, SER_MAP.garzas?.color ?? 'biofonia'),
  claro: makeMinimalIconPath(MINIMAL_LINE_PATHS.claro, SER_MAP.claro?.color ?? 'biofonia'),
};

/** «Qué escucha el martín pescador» / «Qué escuchan las ranas de charca». */
export function rotuloQueEscucha(s: Ser): string {
  return `Qué ${s.plural ? 'escuchan' : 'escucha'} ${s.frase}`;
}

/** «Quién escucha al martín pescador» / «Quién escucha a las ranas de charca». */
export function rotuloQuienEscucha(s: Ser): string {
  const f = s.frase.startsWith('el ') ? `al ${s.frase.slice(3)}` : `a ${s.frase}`;
  return `Quién escucha ${f}`;
}

/** «Cuándo canta» para aves, ranas e insectos; «Cuándo suena» para los demás. */
export function rotuloCuando(s: Ser): string {
  return s.tipoSer === 'aves' || s.tipoSer === 'ranas' || s.tipoSer === 'insectos'
    ? 'Cuándo canta'
    : 'Cuándo suena';
}
