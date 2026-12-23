import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useBookStore } from '../../store/useBookStore';
import type { Book } from '../../types/book';
import { getCachedPageTexture } from '../../utils/textures';

export const OPEN_BOOK_DIMS = {
  pageWidth: 0.94,
  pageHeight: 1.26,
  coverOverhangX: 0.046,
  coverOverhangZ: 0.046,
  boardThickness: 0.024,
  pageBlockHeight: 0.046,
  deskZ: 0.54,
  deskY: 0.008, // Rests flush ON TOP of the woven desk mat (top surface = 0.006)
};

/**
 * Generates an arched open-book page geometry anchored at spine (x = 0).
 */
export function buildStaticPageGeometry(
  width: number,
  height: number,
  side: 'left' | 'right'
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 24, 1);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const rawX = pos.getX(i);
    const t =
      side === 'right'
        ? (rawX + width / 2) / width
        : (width / 2 - rawX) / width;
    const x = side === 'right' ? rawX + width / 2 : rawX - width / 2;
    const archY = Math.sin(Math.min(1, t) * Math.PI * 0.84) * 0.032;
    pos.setX(i, x);
    pos.setY(i, archY);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Balanced 28×8 subdivision dual-sided turning sheet for smooth 60fps cylindrical curl.
 */
export function buildTurningPageGeometries(width: number, height: number) {
  const front = new THREE.PlaneGeometry(width, height, 28, 8);
  front.rotateX(-Math.PI / 2);
  front.translate(width / 2, 0, 0);

  const back = front.clone();
  const uv = back.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, 1 - uv.getX(i));
  }
  uv.needsUpdate = true;

  const basePositions = Float32Array.from(
    (front.attributes.position as THREE.BufferAttribute).array
  );
  return { front, back, basePositions };
}

export function createFlipShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, 'rgba(20,16,12,0)');
  grad.addColorStop(0.32, 'rgba(20,16,12,0.28)');
  grad.addColorStop(0.68, 'rgba(20,16,12,0.14)');
  grad.addColorStop(1, 'rgba(20,16,12,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 16);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Smooth cylindrical curl deformation anchored at the spine (x = 0).
 * progress: 0 = flat on RIGHT stack, 1 = flat on LEFT stack.
 */
export function deformTurningPage(
  frontGeo: THREE.BufferGeometry,
  backGeo: THREE.BufferGeometry,
  basePositions: Float32Array,
  pageWidth: number,
  pageHeight: number,
  progress: number,
  direction: 'next' | 'prev',
  cornerBias = 0.2
) {
  const fPos = frontGeo.attributes.position as THREE.BufferAttribute;
  const bPos = backGeo.attributes.position as THREE.BufferAttribute;

  const p = Math.max(0, Math.min(1, progress));
  const bell = Math.sin(p * Math.PI);
  const baseAngle = p * Math.PI;
  const dirSign = direction === 'next' ? 1 : -1;

  // Smooth progressive lag from spine -> outer edge
  const bendStrength = 0.56 * bell;
  const twistStrength = 0.16 * bell * cornerBias;

  for (let i = 0; i < fPos.count; i++) {
    const bx = basePositions[i * 3];
    const bz = basePositions[i * 3 + 2];
    const t = Math.max(0, Math.min(1, bx / pageWidth));
    const v = bz / (pageHeight * 0.5);

    const lag = Math.pow(t, 1.4) * bendStrength * dirSign;
    const twist = t * v * twistStrength;
    const angle = Math.max(0, Math.min(Math.PI, baseAngle - lag + twist));

    const restDome = Math.sin(t * Math.PI * 0.84) * 0.032 * (1 - bell * 0.5);
    const curlLift = Math.sin(t * Math.PI) * bell * 0.105;
    const r = bx * (1 - Math.sin(t * Math.PI * 0.5) * 0.03 * bell);

    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const nOff = restDome + curlLift;
    const liftY = 0.006 + bell * 0.012 + Math.sin(t * Math.PI) * bell * 0.016;

    const x = r * c - nOff * s;
    const y = r * s + nOff * c + liftY;

    fPos.setXYZ(i, x, y, bz);
    bPos.setXYZ(i, x - s * 0.0018, y + c * 0.0018, bz);
  }

  fPos.needsUpdate = true;
  bPos.needsUpdate = true;
  frontGeo.computeVertexNormals();
  backGeo.computeVertexNormals();
}

interface BookPageDisplayProps {
  book: Book;
  visible: boolean;
  leftVisible?: boolean;
  rightVisible?: boolean;
  staticLeftIdx: number;
  staticRightIdx: number;
  turnFrontIdx: number;
  turnBackIdx: number;
  turningActive: boolean;
  opacity: number;
  turningFrontRef: React.RefObject<THREE.Mesh | null>;
  turningBackRef: React.RefObject<THREE.Mesh | null>;
  flipShadowRef: React.RefObject<THREE.Mesh | null>;
  onGeometriesReady: (data: {
    front: THREE.BufferGeometry;
    back: THREE.BufferGeometry;
    basePositions: Float32Array;
  }) => void;
}

export function BookPageDisplay({
  book,
  visible,
  leftVisible = true,
  rightVisible = true,
  staticLeftIdx,
  staticRightIdx,
  turnFrontIdx,
  turnBackIdx,
  turningActive,
  opacity,
  turningFrontRef,
  turningBackRef,
  flipShadowRef,
  onGeometriesReady,
}: BookPageDisplayProps) {
  const { pageWidth, pageHeight } = OPEN_BOOK_DIMS;
  const paperTone = useBookStore((s) => s.settings.paperTone);
  const fontScale = useBookStore((s) => s.settings.fontScale);
  const fontFamily = useBookStore((s) => s.settings.fontFamily);
  const fontsReady = useBookStore((s) => s.fontsReady);
  const highlights = useBookStore((s) => s.highlights);
  const totalPages = book.pages.length;

  const leftGeo = useMemo(
    () => buildStaticPageGeometry(pageWidth, pageHeight, 'left'),
    [pageWidth, pageHeight]
  );
  const rightGeo = useMemo(
    () => buildStaticPageGeometry(pageWidth, pageHeight, 'right'),
    [pageWidth, pageHeight]
  );
  const turning = useMemo(
    () => buildTurningPageGeometries(pageWidth, pageHeight),
    [pageWidth, pageHeight]
  );
  const flipShadowTex = useMemo(() => createFlipShadowTexture(), []);

  useEffect(() => {
    onGeometriesReady(turning);
  }, [turning, onGeometriesReady]);

  useEffect(() => {
    return () => {
      leftGeo.dispose();
      rightGeo.dispose();
      turning.front.dispose();
      turning.back.dispose();
      flipShadowTex.dispose();
    };
  }, [leftGeo, rightGeo, turning, flipShadowTex]);

  const texOpts = useMemo(
    () => ({ paperTone, fontScale, fontFamily, fontsReady, highlights }),
    [paperTone, fontScale, fontFamily, fontsReady, highlights]
  );

  const getPage = (idx: number) =>
    idx >= 0 && idx < totalPages ? book.pages[idx] : null;

  // Instant cached GPU textures — zero hitch on click!
  const staticLeftTex = getCachedPageTexture(book, getPage(staticLeftIdx), 'left', totalPages, texOpts);
  const staticRightTex = getCachedPageTexture(book, getPage(staticRightIdx), 'right', totalPages, texOpts);
  const turnFrontTex = getCachedPageTexture(book, getPage(turnFrontIdx), 'right', totalPages, texOpts);
  const turnBackTex = getCachedPageTexture(book, getPage(turnBackIdx), 'left', totalPages, texOpts);

  // Pre-warm neighboring spreads in background so the next flip is always 0ms instantaneous
  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (let offset = -4; offset <= 4; offset += 1) {
        const idx = staticLeftIdx + offset;
        if (idx >= 0 && idx < totalPages) {
          getCachedPageTexture(book, book.pages[idx], idx % 2 === 0 ? 'left' : 'right', totalPages, texOpts);
        }
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [book, staticLeftIdx, totalPages, texOpts]);

  const useTransparent = opacity < 0.995;

  return (
    <group visible={visible && opacity > 0.01}>
      <mesh geometry={leftGeo} position={[0, 0.002, 0]} visible={leftVisible} receiveShadow>
        <meshStandardMaterial
          map={staticLeftTex}
          roughness={0.96}
          metalness={0}
          transparent={useTransparent}
          opacity={opacity}
        />
      </mesh>

      <mesh geometry={rightGeo} position={[0, 0.002, 0]} visible={rightVisible} receiveShadow>
        <meshStandardMaterial
          map={staticRightTex}
          roughness={0.96}
          metalness={0}
          transparent={useTransparent}
          opacity={opacity}
        />
      </mesh>

      <mesh
        ref={flipShadowRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0.25, 0.038, 0]}
        visible={turningActive}
      >
        <planeGeometry args={[pageWidth * 0.65, pageHeight]} />
        <meshBasicMaterial
          map={flipShadowTex}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>

      <mesh
        ref={turningFrontRef}
        geometry={turning.front}
        position={[0, 0.004, 0]}
        visible={turningActive}
        frustumCulled={false}
      >
        <meshStandardMaterial
          map={turnFrontTex}
          roughness={0.94}
          metalness={0}
          side={THREE.FrontSide}
        />
      </mesh>

      <mesh
        ref={turningBackRef}
        geometry={turning.back}
        position={[0, 0.004, 0]}
        visible={turningActive}
        frustumCulled={false}
      >
        <meshStandardMaterial
          map={turnBackTex}
          roughness={0.94}
          metalness={0}
          side={THREE.BackSide}
        />
      </mesh>
    </group>
  );
}
