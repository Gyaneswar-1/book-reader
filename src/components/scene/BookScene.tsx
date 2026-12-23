import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Component, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useBookStore } from '../../store/useBookStore';
import {
  getDappledSunlightTexture,
  getPlasterWallTexture,
} from '../../utils/textures';
import { AnimatedHeroBook } from './AnimatedHeroBook';
import { Bookshelf } from './Bookshelf';
import { Desk } from './Desk';
import { SHELF_CLOCK_WORLD_POS } from './DigitalShelfClock';
import { NOTICE_BOARD_POS, NoticeBoard } from './NoticeBoard';
import { ShelfBook } from './ShelfBook';

const SHELF_CAM_POS = new THREE.Vector3(0, 1.56, 7.65);
const SHELF_CAM_TARGET = new THREE.Vector3(0, 1.5, 0.0);

const READING_CAM_POS = new THREE.Vector3(0, 2.52, 1.98);
const READING_CAM_TARGET = new THREE.Vector3(0, 0.12, 0.44);

const SETTINGS_CAM_POS = new THREE.Vector3(
  NOTICE_BOARD_POS[0],
  NOTICE_BOARD_POS[1],
  2.86
);
const SETTINGS_CAM_TARGET = new THREE.Vector3(
  NOTICE_BOARD_POS[0],
  NOTICE_BOARD_POS[1],
  NOTICE_BOARD_POS[2]
);

const CLOCK_CAM_TARGET = new THREE.Vector3(
  SHELF_CLOCK_WORLD_POS[0],
  SHELF_CLOCK_WORLD_POS[1] + 0.19,
  SHELF_CLOCK_WORLD_POS[2] + 0.12
);
const CLOCK_CAM_POS = new THREE.Vector3(
  SHELF_CLOCK_WORLD_POS[0],
  SHELF_CLOCK_WORLD_POS[1] + 0.21,
  SHELF_CLOCK_WORLD_POS[2] + 1.58
);

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Subtle sunlit dust motes floating lazily in warm/daylight air */
function SunlitDustMotes({ visible, reducedMotion }: { visible: boolean; reducedMotion: boolean }) {
  const ref = useRef<THREE.Points>(null);

  const geo = useMemo(() => {
    const count = 48;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // Deterministic scatter
      const s = (i * 9301 + 49297) % 233280;
      const r1 = s / 233280;
      const r2 = ((i * 7919 + 104729) % 233280) / 233280;
      const r3 = ((i * 4253 + 31337) % 233280) / 233280;
      pos[i * 3] = (r1 - 0.5) * 6.5;
      pos[i * 3 + 1] = 0.4 + r2 * 3.1;
      pos[i * 3 + 2] = 0.1 + r3 * 2.4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useEffect(() => () => geo.dispose(), [geo]);

  useFrame(({ clock }) => {
    if (!ref.current || reducedMotion || !visible) return;
    const t = clock.getElapsedTime();
    ref.current.position.y = Math.sin(t * 0.25) * 0.08;
    ref.current.position.x = Math.cos(t * 0.18) * 0.05;
  });

  if (!visible) return null;

  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial
        color="#fff6df"
        size={0.022}
        transparent
        opacity={0.38}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

function StudioEnvironmentWall({ mood }: { mood: 'daylight' | 'warm' | 'bright' | 'evening' }) {
  const plasterTex = useMemo(() => getPlasterWallTexture(), []);
  const dappledTex = useMemo(() => getDappledSunlightTexture(), []);

  const wallTint =
    mood === 'evening'
      ? '#2b241f'
      : mood === 'warm'
        ? '#f2e6d5'
        : mood === 'bright'
          ? '#fbfaf8'
          : '#f6f1ea';

  const trimColor =
    mood === 'evening' ? '#1f1915' : mood === 'warm' ? '#d8cab7' : '#e4ddd2';

  return (
    <group>
      {/* Limewash plaster back wall */}
      <mesh position={[1.2, 2.3, -0.36]} receiveShadow>
        <planeGeometry args={[32, 16]} />
        <meshStandardMaterial
          map={plasterTex}
          color={wallTint}
          roughness={0.96}
          metalness={0}
        />
      </mesh>

      {/* Soft diagonal dappled window sunlight & foliage shadow */}
      {mood !== 'evening' && (
        <mesh position={[-1.4, 2.25, -0.348]}>
          <planeGeometry args={[8.5, 6.2]} />
          <meshBasicMaterial
            map={dappledTex}
            transparent
            opacity={mood === 'warm' ? 0.9 : 0.62}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Subtle architectural baseboard wainscoting molding */}
      <mesh position={[1.2, -0.04, -0.335]} receiveShadow>
        <boxGeometry args={[28, 0.24, 0.04]} />
        <meshStandardMaterial color={trimColor} roughness={0.82} />
      </mesh>
    </group>
  );
}

function CameraRig() {
  const { camera, size } = useThree();
  const phase = useBookStore((s) => s.phase);
  const setPhase = useBookStore((s) => s.setPhase);
  const reducedMotion = useBookStore((s) => s.settings.reducedMotion);
  const readingZoom = useBookStore((s) => s.readingZoom);

  const aspect = size.width / Math.max(1, size.height);
  const pull = aspect < 1.25 ? Math.min(6.2, (1.25 - aspect) * 5.2) : 0;

  const lookRef = useRef(SHELF_CAM_TARGET.clone());
  const startPosRef = useRef(SHELF_CAM_POS.clone());
  const startLookRef = useRef(SHELF_CAM_TARGET.clone());
  const endPosRef = useRef(SHELF_CAM_POS.clone());
  const endLookRef = useRef(SHELF_CAM_TARGET.clone());
  const desiredZoomPosRef = useRef(READING_CAM_POS.clone());
  const tRef = useRef(1);
  const durationRef = useRef(0.8);
  const lastPhaseRef = useRef(phase);

  useEffect(() => {
    camera.position.set(SHELF_CAM_POS.x, SHELF_CAM_POS.y, SHELF_CAM_POS.z + pull);
    camera.lookAt(SHELF_CAM_TARGET);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (lastPhaseRef.current === phase) return;
    lastPhaseRef.current = phase;

    startPosRef.current.copy(camera.position);
    startLookRef.current.copy(lookRef.current);
    tRef.current = 0;

    const scale = reducedMotion ? 0.2 : 1;

    if (phase === 'opening' || phase === 'reading') {
      const base = new THREE.Vector3(
        READING_CAM_POS.x,
        READING_CAM_POS.y + pull * 0.45,
        READING_CAM_POS.z + pull * 0.65
      );
      const offset = base.clone().sub(READING_CAM_TARGET).divideScalar(readingZoom);
      endPosRef.current.copy(READING_CAM_TARGET).add(offset);
      endLookRef.current.copy(READING_CAM_TARGET);
      durationRef.current = Math.max(0.05, 1.08 * scale);
    } else if (phase === 'to-settings' || phase === 'settings') {
      endPosRef.current.set(
        SETTINGS_CAM_POS.x,
        SETTINGS_CAM_POS.y,
        SETTINGS_CAM_POS.z + pull * 0.65
      );
      endLookRef.current.copy(SETTINGS_CAM_TARGET);
      durationRef.current = phase === 'to-settings' ? Math.max(0.05, 0.82 * scale) : 0.01;
    } else if (phase === 'to-clock' || phase === 'clock') {
      endPosRef.current.set(
        CLOCK_CAM_POS.x,
        CLOCK_CAM_POS.y,
        CLOCK_CAM_POS.z + pull * 0.18
      );
      endLookRef.current.copy(CLOCK_CAM_TARGET);
      durationRef.current = phase === 'to-clock' ? Math.max(0.05, 0.72 * scale) : 0.01;
    } else {
      endPosRef.current.set(SHELF_CAM_POS.x, SHELF_CAM_POS.y, SHELF_CAM_POS.z + pull);
      endLookRef.current.copy(SHELF_CAM_TARGET);
      durationRef.current = Math.max(
        0.05,
        (phase === 'from-settings' || phase === 'from-clock' ? 0.74 : 1.0) * scale
      );
    }
  }, [phase, camera, pull, reducedMotion, readingZoom]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (tRef.current < 1) {
      tRef.current = Math.min(1, tRef.current + dt / Math.max(0.05, durationRef.current));
      const p = easeInOutCubic(tRef.current);

      camera.position.lerpVectors(startPosRef.current, endPosRef.current, p);
      lookRef.current.lerpVectors(startLookRef.current, endLookRef.current, p);
      camera.lookAt(lookRef.current);

      if (tRef.current >= 1) {
        if (phase === 'to-settings') {
          setPhase('settings');
        } else if (phase === 'from-settings' || phase === 'from-clock') {
          setPhase('shelf');
        } else if (phase === 'to-clock') {
          setPhase('clock');
        }
      }
      return;
    }

    // Live silky zoom toward the open book when readingZoom changes
    if (phase === 'reading') {
      const base = desiredZoomPosRef.current.set(
        READING_CAM_POS.x,
        READING_CAM_POS.y + pull * 0.45,
        READING_CAM_POS.z + pull * 0.65
      );
      base.sub(READING_CAM_TARGET).divideScalar(readingZoom).add(READING_CAM_TARGET);
      camera.position.lerp(base, 1 - Math.exp(-8 * dt));
      lookRef.current.lerp(READING_CAM_TARGET, 1 - Math.exp(-8 * dt));
      camera.lookAt(lookRef.current);
    }
  });

  return null;
}

class SceneErrorBoundary extends Component<
  { children: ReactNode; onFallback2D: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-neutral-50 p-8 text-center">
          <div className="max-w-md space-y-4">
            <h2 className="font-display-serif text-2xl text-neutral-900">
              WebGL preview unavailable
            </h2>
            <p className="text-sm text-neutral-500">
              Hardware acceleration seems disabled or unsupported on this device. You can still enjoy your entire bookshelf in 2D Reader mode.
            </p>
            <button
              type="button"
              onClick={this.props.onFallback2D}
              className="cursor-pointer rounded-full bg-neutral-900 px-5 py-2.5 text-xs font-medium text-white transition hover:bg-neutral-800"
            >
              Switch to 2D Reader Mode
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function BookScene() {
  const books = useBookStore((s) => s.books);
  const activeBay = useBookStore((s) => s.activeBay);
  const activeBookId = useBookStore((s) => s.activeBookId);
  const phase = useBookStore((s) => s.phase);
  const lightingMood = useBookStore((s) => s.settings.lightingMood);
  const reducedMotion = useBookStore((s) => s.settings.reducedMotion);
  const closeBook = useBookStore((s) => s.closeBook);
  const closeSettings = useBookStore((s) => s.closeSettings);
  const closeClock = useBookStore((s) => s.closeClock);
  const setViewMode = useBookStore((s) => s.setViewMode);
  const readingZoom = useBookStore((s) => s.readingZoom);
  const setReadingZoom = useBookStore((s) => s.setReadingZoom);
  const requestFlip = useBookStore((s) => s.requestFlip);
  const selectMode = useBookStore((s) => s.selectMode);

  const [isMobile, setIsMobile] = useState(
    () =>
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768)
  );
  useEffect(() => {
    const check = () =>
      setIsMobile(window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const touchStartRef = useRef<{ x: number; y: number; pinchDist: number | null; startZoom: number }>({
    x: 0,
    y: 0,
    pinchDist: null,
    startZoom: 1,
  });

  const lighting =
    lightingMood === 'evening'
      ? {
          bg: '#1c1815',
          fog: '#1c1815',
          ambient: 0.28,
          hemiSky: '#3b332c',
          hemiGround: '#1a1510',
          hemiInt: 0.26,
          keyInt: 0.52,
          keyColor: '#ffd49b',
          rimInt: 0.22,
          envInt: 0.08,
        }
      : lightingMood === 'warm'
        ? {
            bg: '#efe3d1',
            fog: '#efe3d1',
            ambient: 0.52,
            hemiSky: '#fff5e6',
            hemiGround: '#d8c0a0',
            hemiInt: 0.38,
            keyInt: 1.24,
            keyColor: '#ffdfb0',
            rimInt: 0.24,
            envInt: 0.14,
          }
        : lightingMood === 'bright'
          ? {
              bg: '#f9f8f6',
              fog: '#f9f8f6',
              ambient: 0.7,
              hemiSky: '#ffffff',
              hemiGround: '#e4e8ec',
              hemiInt: 0.4,
              keyInt: 1.36,
              keyColor: '#fffdf8',
              rimInt: 0.38,
              envInt: 0.2,
            }
          : {
              bg: '#f4efe7',
              fog: '#f4efe7',
              ambient: 0.58,
              hemiSky: '#fffcf7',
              hemiGround: '#dfd2be',
              hemiInt: 0.36,
              keyInt: 1.22,
              keyColor: '#fff4e1',
              rimInt: 0.28,
              envInt: 0.16,
            };

  const handleOutsideClick = () => {
    if (phase === 'reading') {
      closeBook();
    } else if (phase === 'settings' || phase === 'to-settings') {
      closeSettings();
    } else if (phase === 'clock' || phase === 'to-clock') {
      closeClock();
    }
  };

  const visibleShelfBooks = books.filter(
    (b) => (b.bayIndex ?? 0) === activeBay || b.id === activeBookId
  );

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (phase !== 'reading' || selectMode) return;
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    setReadingZoom(readingZoom + delta);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (phase !== 'reading' || selectMode) return;
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      touchStartRef.current = {
        x: 0,
        y: 0,
        pinchDist: Math.hypot(dx, dy),
        startZoom: readingZoom,
      };
    } else if (e.touches.length === 1) {
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        pinchDist: null,
        startZoom: readingZoom,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (phase !== 'reading' || selectMode) return;
    if (e.touches.length === 2 && touchStartRef.current.pinchDist) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const scale = dist / Math.max(10, touchStartRef.current.pinchDist);
      setReadingZoom(touchStartRef.current.startZoom * scale);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (phase !== 'reading' || selectMode || touchStartRef.current.pinchDist !== null) {
      touchStartRef.current.pinchDist = null;
      return;
    }
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      requestFlip(dx < 0 ? 'next' : 'prev');
    }
  };

  return (
    <SceneErrorBoundary onFallback2D={() => setViewMode('2d')}>
      <div
        className="relative h-full w-full touch-none transition-colors duration-500"
        style={{ backgroundColor: lighting.bg }}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <Canvas
          shadows
          dpr={isMobile ? [1, 1.5] : [1, 2]}
          camera={{ fov: 36, near: 0.1, far: 50, position: [0, 1.56, 7.65] }}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: lightingMood === 'evening' ? 0.9 : 0.95,
            powerPreference: 'high-performance',
          }}
          onPointerMissed={handleOutsideClick}
        >
          <color attach="background" args={[lighting.bg]} />
          <fog attach="fog" args={[lighting.fog, 14, 30]} />

          <Environment resolution={128} frames={1} environmentIntensity={lighting.envInt}>
            <Lightformer
              form="rect"
              intensity={1.7}
              position={[-4, 5, 4]}
              scale={[8, 6, 1]}
              color="#fff8ea"
              target={[0, 1, 0]}
            />
            <Lightformer
              form="rect"
              intensity={1.1}
              position={[5, 3, 3]}
              scale={[7, 5, 1]}
              color="#eef3fa"
              target={[0, 1, 0]}
            />
          </Environment>

          <ambientLight intensity={lighting.ambient} color="#fffbf2" />
          <hemisphereLight
            args={[lighting.hemiSky, lighting.hemiGround, lighting.hemiInt]}
          />

          <directionalLight
            position={[-2.2, 5.4, 6.0]}
            intensity={lighting.keyInt}
            color={lighting.keyColor}
            castShadow
            shadow-mapSize={isMobile ? [1024, 1024] : [2048, 2048]}
            shadow-radius={4}
            shadow-camera-left={-6}
            shadow-camera-right={6.5}
            shadow-camera-top={5}
            shadow-camera-bottom={-3}
            shadow-camera-near={1}
            shadow-camera-far={18}
            shadow-bias={-0.0004}
            shadow-normalBias={0.025}
          />

          <directionalLight
            position={[4.2, 3.8, 3.6]}
            intensity={lighting.rimInt}
            color={lightingMood === 'evening' ? '#7b92b2' : '#f1f5fa'}
          />

          {/* Soft cozy overhead reading light in Evening Study mode */}
          {lightingMood === 'evening' && (
            <pointLight
              position={[-1.0, 2.8, 1.4]}
              intensity={6.8}
              distance={9.5}
              decay={1.7}
              color="#ffcf8c"
            />
          )}

          <group onClick={handleOutsideClick}>
            <StudioEnvironmentWall mood={lightingMood} />
          </group>

          <CameraRig />

          <Bookshelf />
          <group onClick={handleOutsideClick}>
            <Desk />
          </group>

          <NoticeBoard />

          <SunlitDustMotes
            visible={lightingMood === 'daylight' || lightingMood === 'warm'}
            reducedMotion={reducedMotion}
          />

          <ContactShadows
            position={[0, 0.001, 0.56]}
            frames={1}
            opacity={lightingMood === 'evening' ? 0.52 : 0.3}
            scale={7.6}
            blur={2.2}
            far={2.0}
            resolution={256}
            color="#35281a"
          />

          {visibleShelfBooks.map((book) => (
            <ShelfBook key={book.id} book={book} />
          ))}

          <AnimatedHeroBook />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
