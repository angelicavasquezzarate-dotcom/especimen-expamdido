import { FileText, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_BEING_LEVEL,
  DEFAULT_GEOPHONY_LEVEL,
  MAX_EYE_BEINGS,
  YarumoSoundEngine,
  type AmbientLayerId,
} from './audio/soundEngine';
import { BeingDrawer } from './components/BeingDrawer';
import { BotanicalPlate } from './components/BotanicalPlateFallback';
import { BottomDock } from './components/BottomDock';
import { EditorialModal, type EditorialTab } from './components/EditorialModal';
import { EyeMixer } from './components/EyeMixer';
import {
  Ayuda,
  Glifo,
  ICONO_AMPLIAR,
  ICONO_CASA,
  Icono,
  Inicio,
  Leyenda,
  SECCIONES,
  type Seccion,
} from './components/Navegacion';
import { TuEspecimen } from './components/TuEspecimen';
import { FONDO_COMPONER, esFondoComponer, tieneAudio } from './data/audios';
import {
  SER_MAP,
  VISTAS,
  colorDeSer,
  getEtapaEfectiva,
  type CanalId,
  type CapaVisual,
  type CategoriaKrause,
  type EstadoFiltro,
  type GrupoId,
  type ModoTemporal,
  type MomentoId,
  type Ser,
  type TemporadaId,
  type TextoInvitacion,
  type VistaId,
} from './data/yarumoData';
import { useFocoDialogo } from './hooks/useFocoDialogo';
import { YarumoScene, type ProjectedLabel, type ProjectedLabelPosition } from './scene/YarumoScene';

const INITIAL_CANALES: Record<CanalId, boolean> = {
  madera: true,
  aire: true,
  suelo: true,
  agua: true,
};

function checkWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export default function App() {
  const isTotem = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    const m = (params.get('modo') || '').toLowerCase();
    return m === 'totem' || m === 'tótem';
  }, []);

  const [webglAvailable, setWebglAvailable] = useState<boolean>(() => checkWebGLSupport());

  // Core exploration state
  const [selectedId, setSelectedId] = useState<string>('yarumo');
  const [modo, setModo] = useState<ModoTemporal>('vida');
  const [etapa, setEtapa] = useState<number>(2);
  const [momento, setMomento] = useState<MomentoId>('dia');
  const [temporada, setTemporada] = useState<TemporadaId>('lluvias');
  const [grupo, setGrupo] = useState<'todos' | GrupoId>('todos');
  const [krause, setKrause] = useState<'todas' | CategoriaKrause>('todas');
  const [pasado, setPasado] = useState<boolean>(false);
  const [canales, setCanales] = useState<Record<CanalId, boolean>>(INITIAL_CANALES);
  const [capa, setCapa] = useState<CapaVisual>('lidar');
  const [activeVista, setActiveVista] = useState<VistaId>('completa');
  const [insideAxis, setInsideAxis] = useState<0 | 1>(0);

  // UI & Mode state
  const [showTexts, setShowTexts] = useState<boolean>(true);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);
  const [contemplation, setContemplation] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [eyeActiveIds, setEyeActiveIds] = useState<string[]>([]);
  const [beingLevels, setBeingLevels] = useState<Record<string, number>>({});
  const [layerLevels, setLayerLevels] = useState<Record<AmbientLayerId, number>>({
    wind: DEFAULT_GEOPHONY_LEVEL,
    rain: DEFAULT_GEOPHONY_LEVEL,
    water: DEFAULT_GEOPHONY_LEVEL,
  });
  const [editorialOpen, setEditorialOpen] = useState<boolean>(false);
  const [editorialTab, setEditorialTab] = useState<EditorialTab>('arbol');
  const [toast, setToast] = useState<string>('');
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Totem idle welcome & 3-minute closing modal
  const [totemWelcome, setTotemWelcome] = useState<boolean>(isTotem);
  const [totemClosingOpen, setTotemClosingOpen] = useState<boolean>(false);

  // Secciones: inicio, el árbol, escuchar y componer
  const [seccion, setSeccion] = useState<Seccion>('inicio');
  const [ayuda, setAyuda] = useState<boolean>(false);
  /** Secciones ya visitadas: la guía y las voces del humedal aparecen solo la primera vez. */
  const visitadas = useRef<Record<string, boolean>>({});

  // Reduced motion: false by default, toggled ONLY by the user in the UI (never reads system prefers-reduced-motion)
  // Respeta el ajuste «reducir movimiento» del sistema; el visitante puede cambiarlo después.
  const [reducedMotion, setReducedMotion] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const totemRef = useRef<HTMLDivElement>(null);
  useFocoDialogo(totemRef, totemClosingOpen);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<YarumoScene | null>(null);
  const soundRef = useRef<YarumoSoundEngine | null>(null);
  const labelElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const toastTimerRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const sessionTimerRef = useRef<number | null>(null);
  const contemplationRef = useRef<boolean>(false);
  const eyeActiveIdsRef = useRef<string[]>([]);
  const selectedIdRef = useRef<string>('yarumo');

  contemplationRef.current = contemplation;
  eyeActiveIdsRef.current = eyeActiveIds;
  selectedIdRef.current = selectedId;

  const filtros: EstadoFiltro = useMemo(
    () => ({ modo, etapa, momento, temporada, grupo, krause, pasado, canales }),
    [modo, etapa, momento, temporada, grupo, krause, pasado, canales],
  );
  /** En Componer se ven todos los seres, sin filtros de tiempo ni de tipo. */
  const filtrosEscena: EstadoFiltro = useMemo(
    () =>
      contemplation
        ? {
            modo: 'vida',
            etapa: 2,
            momento,
            temporada,
            grupo: 'todos',
            krause: 'todas',
            pasado: true,
            canales: { madera: true, aire: true, suelo: true, agua: true },
          }
        : filtros,
    [contemplation, filtros, momento, temporada],
  );

  const selectedSer: Ser = SER_MAP[selectedId] ?? SER_MAP.yarumo;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  // Initialize SoundEngine once and sync voice durations
  useEffect(() => {
    const engine = new YarumoSoundEngine();
    engine.setOnVoicePlayed((serId, durationMs) => {
      sceneRef.current?.markBeingSounding(serId, durationMs);
    });
    soundRef.current = engine;
    return () => {
      engine.setOnVoicePlayed(null);
      engine.dispose();
      soundRef.current = null;
    };
  }, []);

  // Track fullscreen changes in totem mode
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const getAudioEnergy = useCallback(() => soundRef.current?.getAudioEnergy() ?? 0, []);

  const handleLabelPositions = useCallback((positions: Map<string, ProjectedLabelPosition>) => {
    const els = labelElsRef.current;
    positions.forEach((pos, id) => {
      const el = els.get(id);
      if (!el) return;
      if (!pos.visible) {
        el.style.display = 'none';
      } else {
        el.style.display = '';
        el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -125%)`;
      }
    });
  }, []);

  const handleDeactivateEyeBeing = useCallback((id: string) => {
    soundRef.current?.deactivateEyeBeing(id);
    setEyeActiveIds((prev) => {
      const next = prev.filter((item) => item !== id);
      if (selectedIdRef.current === id) {
        setSelectedId(next[next.length - 1] ?? '');
      }
      return next;
    });
  }, []);

  const handleSelectSer = useCallback(
    (id: string, triggerSound = true) => {
      // Vista del ojo (modo contemplación): activar/desactivar múltiples seres hasta el límite de 15
      if (contemplationRef.current) {
        if (!id || id === 'yarumo') return;
        const ser = SER_MAP[id];
        if (!ser) return;

        const currentActive = eyeActiveIdsRef.current;
        if (esFondoComponer(id)) {
          setSelectedId(id);
          showToast(`${ser.nombre} suena siempre en Componer. Ajusta su volumen en el panel.`);
          return;
        }
        if (currentActive.includes(id)) {
          handleDeactivateEyeBeing(id);
          return;
        }

        if (!tieneAudio(id)) {
          showToast(
            ser.sonido
              ? `${ser.nombre} · ${ser.sonido}.`
              : `${ser.nombre} no tiene grabación en esta obra.`,
          );
          return;
        }

        if (currentActive.filter((x) => !esFondoComponer(x)).length >= MAX_EYE_BEINGS) {
          showToast('Ya hay 20 voces sonando. Retira una para sumar otra.');
          return;
        }

        const started = soundRef.current?.activateEyeBeing(id, DEFAULT_BEING_LEVEL) ?? true;
        if (!started) {
          showToast('Ya hay 20 voces sonando. Retira una para sumar otra.');
          return;
        }
        setBeingLevels((prev) => ({ ...prev, [id]: DEFAULT_BEING_LEVEL }));
        setEyeActiveIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
        setSelectedId(id);
        setSoundEnabled(true);
        sceneRef.current?.triggerAcousticPulse(colorDeSer(ser), id, 1400);
        return;
      }

      // Vista normal: suena el ser tocado y se detiene el anterior
      if (!id) {
        setSelectedId('');
        setDrawerOpen(false);
        soundRef.current?.stopCurrentNormalBeing();
        return;
      }
      const ser = SER_MAP[id];
      if (!ser) return;
      setSelectedId(id);
      setDrawerOpen(true);
      setAyuda(false);
      if (triggerSound && soundRef.current) {
        soundRef.current.activateBeing(id, true);
        setSoundEnabled(true);
        sceneRef.current?.triggerAcousticPulse(colorDeSer(ser), id, 1400);
      }
    },
    [handleDeactivateEyeBeing, showToast],
  );

  const handleFeelSound = useCallback((ser: Ser) => {
    if (!soundRef.current) return;
    setSelectedId(ser.id);
    soundRef.current.activateBeing(ser.id, true);
    setSoundEnabled(true);
    sceneRef.current?.triggerAcousticPulse(colorDeSer(ser), ser.id, 1400);
  }, []);

  const handleTrunkTap = useCallback(() => {
    if (contemplationRef.current) {
      handleSelectSer('yarumo', true);
      return;
    }
    setSelectedId('yarumo');
    setDrawerOpen(true);
    setAyuda(false);
    if (soundRef.current) {
      soundRef.current.activateBeing('yarumo', true);
      setSoundEnabled(true);
    }
    showToast('La madera hueca vibra con el sonido del humedal');
  }, [handleSelectSer, showToast]);

  const handleToggleContemplation = useCallback(() => {
    setContemplation((prev) => {
      const next = !prev;
      if (next) {
        setFiltersOpen(false);
        setSelectedId('');
        setEyeActiveIds([]);
        setLayerLevels({
          wind: DEFAULT_GEOPHONY_LEVEL,
          rain: DEFAULT_GEOPHONY_LEVEL,
          water: DEFAULT_GEOPHONY_LEVEL,
        });
        soundRef.current?.setLayerLevel('wind', DEFAULT_GEOPHONY_LEVEL);
        soundRef.current?.setLayerLevel('rain', DEFAULT_GEOPHONY_LEVEL);
        soundRef.current?.setLayerLevel('water', DEFAULT_GEOPHONY_LEVEL);
        soundRef.current?.setEyeMode(true);
        setSoundEnabled(true);
        // Fondo que suena siempre en Componer
        const fondo = Object.entries(FONDO_COMPONER);
        fondo.forEach(([id, nivel]) => soundRef.current?.activateEyeBeing(id, nivel));
        setBeingLevels((prev) => ({ ...prev, ...FONDO_COMPONER }));
        setEyeActiveIds(fondo.map(([id]) => id));
      } else {
        soundRef.current?.setEyeMode(false);
        setEyeActiveIds([]);
        if (!selectedIdRef.current) {
          setSelectedId('yarumo');
        }
      }
      return next;
    });
  }, []);

  /** Cambia de sección y deja la escena, el sonido y los paneles como corresponde a cada una. */
  const irA = useCallback(
    (x: Seccion) => {
      if ((x === 'componer') !== contemplationRef.current) handleToggleContemplation();
      setFiltersOpen(false);
      setTotemClosingOpen(false);
      setSeccion(x);
      setEditorialOpen(x === 'arbol');
      if (x === 'arbol') setEditorialTab('arbol');
      const esInicio = x === 'inicio';
      if (esInicio) setCapa('lidar');
      sceneRef.current?.setIdleOrbit(esInicio);
      setActiveVista('completa');
      sceneRef.current?.flyToView('completa');
      if (esInicio || x === 'arbol') {
        soundRef.current?.setEnabled(false);
        setSoundEnabled(false);
      }
      if (x === 'escuchar') {
        setDrawerOpen(false);
        setSelectedId('');
      }
      const conGuia = x === 'escuchar' || x === 'componer';
      // La primera vez que se entra a escuchar o componer se suman las voces del humedal.
      if (conGuia && !visitadas.current.humedal) {
        visitadas.current.humedal = true;
        setPasado(true);
      }
      setAyuda(conGuia && !visitadas.current[x]);
      if (conGuia) visitadas.current[x] = true;
    },
    [handleToggleContemplation],
  );

  const handleToggleSound = useCallback(() => {
    if (!soundRef.current) return;
    const next = !soundEnabled;
    soundRef.current.setEnabled(next);
    setSoundEnabled(next);
    if (next && !contemplationRef.current && selectedId) {
      soundRef.current.activateBeing(selectedId, true);
      const ser = SER_MAP[selectedId];
      if (ser) {
        sceneRef.current?.triggerAcousticPulse(colorDeSer(ser), selectedId, 1400);
      }
    }
  }, [soundEnabled, selectedId]);

  const handleChangeBeingLevel = useCallback((serId: string, level: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(level)));
    setBeingLevels((prev) => ({ ...prev, [serId]: clamped }));
    soundRef.current?.setBeingLevel(serId, clamped);
  }, []);

  const handleChangeLayerLevel = useCallback((layer: AmbientLayerId, level: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(level)));
    setLayerLevels((prev) => ({ ...prev, [layer]: clamped }));
    soundRef.current?.setLayerLevel(layer, clamped);
  }, []);

  const handleSelectSerRef = useRef(handleSelectSer);
  handleSelectSerRef.current = handleSelectSer;
  const handleTrunkTapRef = useRef(handleTrunkTap);
  handleTrunkTapRef.current = handleTrunkTap;

  const handleSelectVista = useCallback((vistaId: VistaId) => {
    setActiveVista(vistaId);
    sceneRef.current?.flyToView(vistaId);
  }, []);

  const handleSelectInsideAxis = useCallback((axis: 0 | 1) => {
    setInsideAxis(axis);
    sceneRef.current?.setInsideTrunkAxis(axis);
  }, []);

  const handleExploreInvitation = useCallback(
    (inv: TextoInvitacion) => {
      setSeccion('escuchar');
      setAyuda(false);
      visitadas.current.escuchar = true;
      setEditorialOpen(false);
      if (inv.modo) setModo(inv.modo);
      if (inv.momento) setMomento(inv.momento);
      if (typeof inv.pasado === 'boolean') setPasado(inv.pasado);
      if (inv.capa) setCapa(inv.capa);
      setActiveVista(inv.vista);
      if (inv.camara) {
        sceneRef.current?.flyToCustom(inv.camara.position, inv.camara.target);
      } else {
        sceneRef.current?.flyToView(inv.vista);
      }
      handleSelectSer(inv.focoSer, true);
    },
    [handleSelectSer],
  );

  const handleResetTotem = useCallback(() => {
    irA('inicio');
    setTotemClosingOpen(false);
    setEditorialOpen(false);
    setFiltersOpen(false);
    setShowTexts(true);
    setSelectedId('yarumo');
    setModo('vida');
    setEtapa(2);
    setMomento('dia');
    setTemporada('lluvias');
    setGrupo('todos');
    setKrause('todas');
    setPasado(false);
    setCanales(INITIAL_CANALES);
    setCapa('lidar');
    setActiveVista('completa');
    sceneRef.current?.flyToView('completa');
    sceneRef.current?.setIdleOrbit(true);
    setTotemWelcome(true);
  }, [irA]);

  const sceneActiveSoundingIds = useMemo(() => {
    if (!contemplation) return [];
    const ids: string[] = [];
    for (const id of eyeActiveIds) {
      if ((beingLevels[id] ?? DEFAULT_BEING_LEVEL) > 0) {
        ids.push(id);
      }
    }
    return ids;
  }, [contemplation, eyeActiveIds, beingLevels]);

  // Mount Three.js YarumoScene
  useEffect(() => {
    if (!webglAvailable || !stageRef.current) return;

    let scene: YarumoScene;
    try {
      scene = new YarumoScene(
        stageRef.current,
        {
          modo,
          etapa,
          momento,
          temporada,
          grupo,
          krause,
          pasado,
          canales,
          selectedId,
          capa,
          reducedMotion,
          soundEnabled,
          eyeMode: contemplation,
          activeSoundingIds: sceneActiveSoundingIds,
        },
        {
          onSelectSer: (id) => handleSelectSerRef.current(id, true),
          onHoverSer: () => {},
          onTrunkTap: () => handleTrunkTapRef.current(),
          onLabelsUpdate: (nextLabels) => setLabels(nextLabels),
          onLabelPositions: handleLabelPositions,
          getAudioEnergy,
          onListenerUpdate: (pos, forward, up) => {
            soundRef.current?.updateListener(pos, forward, up);
          },
          onInsideAxisChange: (axis) => setInsideAxis(axis),
        },
      );
    } catch {
      setWebglAvailable(false);
      return;
    }
    sceneRef.current = scene;
    // La página abre en la portada, con el árbol girando despacio.
    scene.setIdleOrbit(true);

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
    // Mount once for the lifetime of the WebGL canvas; updates are pushed via updateState below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglAvailable]);

  // Sync React state -> YarumoScene & SoundEngine
  useEffect(() => {
    sceneRef.current?.updateState({
      ...filtrosEscena,
      selectedId,
      capa,
      reducedMotion,
      soundEnabled,
      eyeMode: contemplation,
      activeSoundingIds: sceneActiveSoundingIds,
    });
    soundRef.current?.updateContext({
      selectedId,
      modo,
      momento,
      temporada,
      pasado,
      activeVista,
    });
  }, [
    modo,
    etapa,
    momento,
    temporada,
    grupo,
    krause,
    pasado,
    canales,
    selectedId,
    capa,
    reducedMotion,
    soundEnabled,
    contemplation,
    sceneActiveSoundingIds,
    filtrosEscena,
    activeVista,
  ]);

  // Keyboard shortcuts: H (contemplation outside totem) & 1-6 (camera views)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (!isTotem && (e.key === 'h' || e.key === 'H')) {
        irA(contemplationRef.current ? 'escuchar' : 'componer');
        return;
      }
      if (e.key === 'Escape') {
        if (editorialOpen) irA('inicio');
        else if (filtersOpen) setFiltersOpen(false);
        else if (totemClosingOpen) setTotemClosingOpen(false);
        return;
      }
      const vista = VISTAS.find((v) => v.atajo === e.key);
      if (vista) {
        handleSelectVista(vista.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isTotem,
    editorialOpen,
    filtersOpen,
    totemClosingOpen,
    handleSelectVista,
    handleToggleContemplation,
    irA,
  ]);

  // Totem mode timers: 60s idle orbit + welcome overlay, and 3-minute "Busca el yarumo" modal
  useEffect(() => {
    if (!isTotem) return;

    const resetTimers = () => {
      setTotemWelcome(false);
      sceneRef.current?.setIdleOrbit(false);

      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        setTotemWelcome(true);
        sceneRef.current?.setIdleOrbit(true);
      }, 60_000);

      if (sessionTimerRef.current === null) {
        sessionTimerRef.current = window.setTimeout(() => {
          setTotemClosingOpen(true);
          sessionTimerRef.current = null;
        }, 180_000);
      }
    };

    window.addEventListener('pointerdown', resetTimers, { passive: true });
    window.addEventListener('keydown', resetTimers);

    return () => {
      window.removeEventListener('pointerdown', resetTimers);
      window.removeEventListener('keydown', resetTimers);
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      if (sessionTimerRef.current !== null) window.clearTimeout(sessionTimerRef.current);
    };
  }, [isTotem]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const showChrome = seccion === 'escuchar';
  const conHerramientas = showChrome || contemplation;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0f1d17] text-[#edf5ef] select-none">
      {/* 3D Canvas or WebGL Fallback */}
      {webglAvailable ? (
        <div
          ref={stageRef}
          aria-label="Escena tridimensional interactiva del yarumo y su red de escuchas"
          className="absolute inset-0 touch-none"
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-[#0f1d17]">
          <div className="w-48 h-60 mb-4 rounded-xl overflow-hidden border border-white/10">
            <BotanicalPlate alt="Fotografía del yarumo de dos ejes en la Sala Abierta del Parque Explora" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-[#f3faf5]">
            Espécimen expandido del yarumo
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#a8bfb1]">
            Tu navegador no habilitó el contexto 3D WebGL. Puedes recorrer la red de escuchas, los
            sonidos y el retrato botánico desde los paneles de la interfaz.
          </p>
        </div>
      )}

      {/* Projected 2D Node Labels (visible whenever «Con textos» is active, including Pantalla completa) */}
      {webglAvailable && showTexts && conHerramientas && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
          {labels
            // En Componer solo llevan nombre las voces que están sonando (el fondo y las que
            // la persona suma); al quitar una voz, su nombre desaparece.
            .filter(
              (lbl) => !contemplation || esFondoComponer(lbl.id) || eyeActiveIds.includes(lbl.id),
            )
            .map((lbl) => {
              const dimmed = !lbl.active || !lbl.enTiempo || !lbl.inGroup;
              return (
                <button
                  key={lbl.id}
                  ref={(el) => {
                    if (el) labelElsRef.current.set(lbl.id, el);
                    else labelElsRef.current.delete(lbl.id);
                  }}
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  onClick={() => handleSelectSer(lbl.id, true)}
                  style={{
                    left: 0,
                    top: 0,
                    display: lbl.visible ? '' : 'none',
                    transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -125%)`,
                    borderColor: lbl.selected ? lbl.color : 'rgba(218,236,225,0.18)',
                  }}
                  className={`pointer-events-auto absolute whitespace-nowrap rounded-full bg-[#0b1611]/88 border px-2.5 py-0.5 text-[11px] will-change-transform transition-opacity cursor-pointer ${
                    lbl.selected
                      ? 'text-white font-semibold z-20 shadow-md'
                      : lbl.linked
                        ? 'text-[#e5f2ea] opacity-95 hover:text-white'
                        : dimmed
                          ? 'text-[#a3b8ab] opacity-75 hover:opacity-95'
                          : 'text-[#d2e3d9] opacity-85 hover:opacity-100'
                  }`}
                >
                  {SER_MAP[lbl.id] && (
                    <span
                      style={{
                        display: 'inline-flex',
                        verticalAlign: 'middle',
                        marginRight: 5,
                        transform: 'scale(.8)',
                        marginLeft: -3,
                      }}
                    >
                      <Glifo tipo={SER_MAP[lbl.id].tipoSer} />
                    </span>
                  )}
                  <span>{lbl.nombre}</span>
                </button>
              );
            })}
        </div>
      )}

      {/* Lista de los seres para teclado y lector de pantalla: la escena 3D es una imagen que
          esos programas no pueden recorrer. Queda oculta hasta que recibe el foco. */}
      {webglAvailable && seccion !== 'inicio' && labels.length > 0 && (
        <nav className="yc-lista-seres" aria-label="Seres del yarumo">
          <h2>Seres del yarumo</h2>
          <ul>
            {[...labels]
              .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
              .map((lbl) => (
                <li key={lbl.id}>
                  <button
                    type="button"
                    aria-pressed={lbl.selected}
                    onClick={() => handleSelectSer(lbl.id, true)}
                  >
                    {lbl.nombre}
                  </button>
                </li>
              ))}
          </ul>
        </nav>
      )}

      {seccion === 'inicio' && (
        <Inicio
          ir={irA}
          verCreditos={() => {
            irA('arbol');
            setEditorialTab('creditos');
          }}
        />
      )}
      {seccion !== 'inicio' && (
        <header className="yc-cab">
          <div className="yc-marca">
            <h1>Yarumo polifónico</h1>
            <p>Espécimen expandido del yarumo</p>
          </div>
          <nav aria-label="Secciones" className="yc-nav">
            <button type="button" onClick={() => irA('inicio')}>
              <Icono d={ICONO_CASA} />
              <span>Inicio</span>
            </button>
            {SECCIONES.map((d) => (
              <button
                key={d.id}
                type="button"
                className={seccion === d.id ? 'on' : ''}
                aria-current={seccion === d.id ? 'page' : undefined}
                onClick={() => irA(d.id)}
              >
                {d.n}
              </button>
            ))}
          </nav>
          <div className="yc-herr">
            {isTotem && showChrome && (
              <button type="button" onClick={() => setTotemClosingOpen(true)}>
                Busca el yarumo
              </button>
            )}
            {conHerramientas && (
              <button
                type="button"
                aria-pressed={soundEnabled}
                className={soundEnabled ? 'on' : ''}
                onClick={handleToggleSound}
                aria-label={soundEnabled ? 'Apagar el sonido' : 'Encender el sonido'}
              >
                {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span>{soundEnabled ? 'Con sonido' : 'Sin sonido'}</span>
              </button>
            )}
            {conHerramientas && (
              <button
                type="button"
                aria-pressed={showTexts}
                className={showTexts ? 'on' : ''}
                onClick={() => setShowTexts((v) => !v)}
                aria-label={showTexts ? 'Ocultar los nombres' : 'Mostrar los nombres'}
              >
                <FileText className="h-4 w-4" />
                <span>Nombres</span>
              </button>
            )}
            {conHerramientas && (
              <button
                type="button"
                aria-pressed={ayuda}
                className={ayuda ? 'on' : ''}
                onClick={() => setAyuda((v) => !v)}
                aria-label="Cómo funciona"
              >
                <b>?</b>
                <span>Ayuda</span>
              </button>
            )}
            {document.fullscreenEnabled && (
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={
                  isFullscreen ? 'Salir de pantalla completa' : 'Ver en pantalla completa'
                }
                title="Pantalla completa"
              >
                <Icono d={ICONO_AMPLIAR} />
              </button>
            )}
          </div>
        </header>
      )}
      {ayuda && conHerramientas && <Ayuda seccion={seccion} cerrar={() => setAyuda(false)} />}
      {((showChrome && !filtersOpen) || contemplation) && !ayuda && <Leyenda clase={seccion} />}
      {contemplation && !ayuda && (
        <TuEspecimen ids={sceneActiveSoundingIds} filtros={filtrosEscena} />
      )}

      {/* Discreet Left-Edge Sound Mixer (only in Eye / Contemplation View) */}
      {contemplation && (
        <EyeMixer
          activeBeingIds={eyeActiveIds}
          selectedId={selectedId}
          beingLevels={beingLevels}
          onChangeBeingLevel={handleChangeBeingLevel}
          onDeactivateBeing={handleDeactivateEyeBeing}
        />
      )}

      {/* Top-Center Temporary Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[66px] left-1/2 -translate-x-1/2 z-40 rounded-full bg-[#0e1e17]/95 border border-[#52b77a]/45 px-4 py-2 text-xs text-[#e8f8ee] shadow-xl whitespace-nowrap max-w-[92vw] truncate"
        >
          {toast}
        </div>
      )}

      {/* Right-Side Being Drawer (hidden in Pantalla completa or «Sin textos») */}
      {showChrome && showTexts && (
        <BeingDrawer
          ser={selectedSer}
          filtros={filtros}
          open={drawerOpen}
          onToggleOpen={() => setDrawerOpen((o) => !o)}
          getPista={(id) => soundRef.current?.pistaSonando(id) ?? null}
          onSelectSer={(id) => handleSelectSer(id, true)}
          onFeelSound={handleFeelSound}
          getAudioEnergy={getAudioEnergy}
          soundEnabled={soundEnabled}
        />
      )}

      {/* Totem Idle Welcome Banner */}
      {isTotem && totemWelcome && showChrome && (
        <div className="pointer-events-none fixed bottom-[132px] left-1/2 -translate-x-1/2 z-20 w-[min(520px,calc(100vw-2rem))] rounded-2xl bg-[#0c1712]/92 border border-[#52b77a]/40 px-5 py-3.5 text-center shadow-2xl">
          <p className="font-serif text-xl font-semibold text-[#f3faf5]">
            Toca el árbol o cualquier círculo para escuchar
          </p>
          <p className="mt-1 text-xs text-[#a9c1b3]">
            Arrastra con un dedo para recorrer las raíces, el tronco hueco y la copa del yarumo
          </p>
        </div>
      )}

      {/* Inside-Trunk Axis Selector (visible only in «Dentro del tronco» when the trunk has two axes) */}
      {conHerramientas &&
        webglAvailable &&
        activeVista === 'interior' &&
        getEtapaEfectiva(filtros) > 0 && (
          <div
            role="group"
            aria-label="Elegir eje en la reiteración"
            className={`fixed left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 rounded-full bg-[#0c1712]/90 border border-[#d6eadf]/18 p-1 text-xs shadow-xl ${
              showChrome ? 'bottom-[132px]' : 'bottom-5'
            }`}
          >
            <span className="pl-2.5 pr-1 text-[11px] text-[#9eb6a8]">Reiteración</span>
            <button
              type="button"
              aria-pressed={insideAxis === 0}
              onClick={() => handleSelectInsideAxis(0)}
              className={`rounded-full px-2.5 py-1 transition-colors cursor-pointer ${
                insideAxis === 0
                  ? 'bg-[#52b77a] text-[#07150e] font-semibold'
                  : 'text-[#d4e5db] hover:text-white hover:bg-white/8'
              }`}
            >
              Eje A
            </button>
            <button
              type="button"
              aria-pressed={insideAxis === 1}
              onClick={() => handleSelectInsideAxis(1)}
              className={`rounded-full px-2.5 py-1 transition-colors cursor-pointer ${
                insideAxis === 1
                  ? 'bg-[#52b77a] text-[#07150e] font-semibold'
                  : 'text-[#d4e5db] hover:text-white hover:bg-white/8'
              }`}
            >
              Eje B
            </button>
          </div>
        )}

      {/* Bottom Control Dock & Expandable Filters */}
      {showChrome && (
        <BottomDock
          filtros={filtros}
          capa={capa}
          selectedId={selectedId}
          activeVista={activeVista}
          filtersOpen={filtersOpen}
          reducedMotion={reducedMotion}
          onToggleFilters={() => setFiltersOpen((o) => !o)}
          onToggleReducedMotion={() => setReducedMotion((r) => !r)}
          onChangeModo={setModo}
          onChangeEtapa={setEtapa}
          onChangeMomento={setMomento}
          onChangeTemporada={setTemporada}
          onChangeKrause={setKrause}
          onChangeGrupo={setGrupo}
          onToggleCanal={(c) => setCanales((prev) => ({ ...prev, [c]: !prev[c] }))}
          onToggleCapa={() => setCapa((c) => (c === 'organico' ? 'lidar' : 'organico'))}
          onTogglePasado={() => setPasado((p) => !p)}
          onSelectVista={handleSelectVista}
          onSelectSer={(id) => handleSelectSer(id, true)}
        />
      )}

      {/* Centered Editorial Modal */}
      <EditorialModal
        open={editorialOpen}
        tab={editorialTab}
        isTotem={isTotem}
        onChangeTab={setEditorialTab}
        onClose={() => irA('inicio')}
        onIr={irA}
        onExploreInvitation={handleExploreInvitation}
      />

      {/* Totem Closing Modal («Busca el yarumo») */}
      {totemClosingOpen && (
        <div
          ref={totemRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060e0a]/82 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Busca el yarumo"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#0c1712] border border-[#52b77a]/35 p-6 text-[#edf5ef] shadow-2xl space-y-4">
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#52b77a]">
              Yarumo polifónico · Parque Explora
            </div>
            <h2 className="font-serif text-3xl font-semibold text-[#f5fbf7]">Busca el yarumo</h2>
            <p className="text-sm leading-relaxed text-[#d9e8df]">
              Sal a recorrer la Sala Abierta y busca este yarumo real en la jardinera 1. Es el único
              yarumo del parque cuyo tronco se divide en dos ejes desde una antigua poda, sube unos
              8 metros y abre sus hojas grandes de envés plateado hacia el cielo.
            </p>
            <p className="text-sm leading-relaxed text-[#d9e8df]">
              Acércate al tronco, pon la mano sobre la corteza o abraza sus ejes para sentir cómo
              vibra la madera hueca. Quien abraza el árbol también hace parte de este espécimen.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setTotemClosingOpen(false)}
                className="rounded-full bg-[#52b77a] px-4 py-2 text-xs font-semibold text-[#07150e] hover:bg-[#62c68a] transition-colors cursor-pointer"
              >
                Seguir explorando
              </button>
              <button
                type="button"
                onClick={handleResetTotem}
                className="rounded-full bg-white/[0.06] border border-white/15 px-4 py-2 text-xs text-[#e0eee5] hover:bg-white/12 transition-colors cursor-pointer"
              >
                Volver al inicio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
