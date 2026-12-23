import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  FRONT_COVER_SPREAD,
  getBackCoverSpread,
  getMaxContentSpread,
  useBookStore,
} from '../../store/useBookStore';
import type { Book } from '../../types/book';
import { playBookPlaceSound, playPageFlipSound } from '../../utils/audio';
import {
  createBackCoverTexture,
  createCoverTexture,
  createSpineTexture,
  getPageEdgeTexture,
  getRibbonTexture,
  loadImageCorsSafe,
} from '../../utils/textures';
import {
  BookPageDisplay,
  deformTurningPage,
  OPEN_BOOK_DIMS,
} from './BookPageMeshes';

const FLAT_DESK_QUATERNION = (() => {
  const basis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(-1, 0, 0)
  );
  return new THREE.Quaternion().setFromRotationMatrix(basis);
})();
const SHELF_QUATERNION = new THREE.Quaternion();

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}
function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

/**
 * Physical hardcover hinge path: keeps the cover lifted safely above the page block
 * while swinging over the top, settling cleanly beneath the resting side only after
 * clearing vertical so the cover NEVER slices or seeps through pages.
 */
function computeCoverHingeY(absAngle: number, closedY: number, openY: number): number {
  const settle = THREE.MathUtils.smoothstep(absAngle, Math.PI * 0.56, Math.PI * 0.96);
  const arch = Math.sin(Math.min(Math.PI, absAngle)) * 0.022;
  return THREE.MathUtils.lerp(closedY + 0.006, openY, settle) + arch;
}

type AnimState =
  | { kind: 'idle' }
  | { kind: 'opening'; t: number; placed: boolean }
  | { kind: 'closing'; t: number; startedFlight: boolean; startSpread: number }
  | {
      kind: 'page-flip';
      t: number;
      startProgress: number;
      targetProgress: number;
      duration: number;
      direction: 'next' | 'prev';
      cornerBias: number;
      fromSpread: number;
      toSpread: number;
      commit: boolean;
    }
  | {
      kind: 'cover-flip';
      t: number;
      startProgress: number;
      targetProgress: number;
      duration: number;
      transition: 'open-front' | 'close-front' | 'close-back' | 'open-back';
      toSpread: number;
      commit: boolean;
    };

/**
 * Authentic curved woven silk grosgrain ribbon bookmark emerging from the spine headband,
 * resting smoothly inside the binding gutter, draping over the page edge, and ending in a
 * swallowtail V-notched tip on the desk blotter.
 */
function RealisticBookmarkRibbon({
  pageHeight,
  topY,
}: {
  pageHeight: number;
  topY: number;
}) {
  const ribbonTex = useMemo(() => getRibbonTexture(), []);

  const geometry = useMemo(() => {
    const halfW = 0.025;
    const notchDepth = 0.042;
    const spineZ = -pageHeight * 0.5;
    const bottomZ = pageHeight * 0.5;

    // Natural Catmull-Rom drape path along the gutter & over the bottom edge onto the desk
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, topY - 0.08, spineZ - 0.012), // Tucked behind top headband
      new THREE.Vector3(0.0, topY + 0.012, spineZ + 0.025), // Crests headband
      new THREE.Vector3(0.008, topY + 0.004, spineZ + 0.16), // Drops gently into gutter
      new THREE.Vector3(0.012, topY + 0.003, 0.0), // Follows binding crease
      new THREE.Vector3(0.018, topY + 0.006, bottomZ - 0.12), // Slight natural diagonal wave
      new THREE.Vector3(0.032, topY + 0.01, bottomZ + 0.01), // Clears lower paper edge
      new THREE.Vector3(0.052, topY * 0.45, bottomZ + 0.06), // Drapes smoothly downward
      new THREE.Vector3(0.072, 0.01, bottomZ + 0.17), // Lands softly on desk mat
      new THREE.Vector3(0.086, 0.01, bottomZ + 0.28), // Flat resting tail tip
    ]);

    const segs = 40;
    const pts = path.getSpacedPoints(segs);
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = pts[i];
      const nextP = pts[Math.min(segs, i + 1)];
      const prevP = pts[Math.max(0, i - 1)];
      const tangent = new THREE.Vector3().subVectors(nextP, prevP).normalize();

      // Side vector kept mostly horizontal so ribbon lays flat like real silk
      const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tangent);
      if (side.lengthSq() < 0.001) side.set(1, 0, 0);
      side.normalize();

      // Gentle subtle silk ripple in the tail
      const waveOffset = Math.sin(t * Math.PI * 2.2) * 0.002;
      const left = p.clone().addScaledVector(side, -halfW);
      const center = p.clone();
      const right = p.clone().addScaledVector(side, halfW);

      left.y += waveOffset;
      right.y += waveOffset;

      // V-notch swallowtail cut at the final row
      if (i === segs) {
        center.addScaledVector(tangent, -notchDepth);
      }

      positions.push(
        left.x, left.y, left.z,
        center.x, center.y, center.z,
        right.x, right.y, right.z
      );
      uvs.push(
        0, t,
        0.5, i === segs ? t - 0.03 : t,
        1, t
      );
    }

    for (let i = 0; i < segs; i++) {
      const r0 = i * 3;
      const r1 = (i + 1) * 3;
      // Left ribbon half quad
      indices.push(r0, r1, r0 + 1);
      indices.push(r0 + 1, r1, r1 + 1);
      // Right ribbon half quad
      indices.push(r0 + 1, r1 + 1, r0 + 2);
      indices.push(r0 + 2, r1 + 1, r1 + 2);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }, [pageHeight, topY]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial
        map={ribbonTex}
        roughness={0.56}
        metalness={0.14}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

export function AnimatedHeroBook() {
  const books = useBookStore((s) => s.books);
  const activeBookId = useBookStore((s) => s.activeBookId);
  const phase = useBookStore((s) => s.phase);
  const spreadIndex = useBookStore((s) => s.spreadIndex);
  const flipCommand = useBookStore((s) => s.flipCommand);
  const soundEnabled = useBookStore((s) => s.settings.soundEnabled);
  const flipSpeed = useBookStore((s) => s.settings.flipSpeed);
  const reducedMotion = useBookStore((s) => s.settings.reducedMotion);
  const bookmarks = useBookStore((s) => s.bookmarks);

  const setPhase = useBookStore((s) => s.setPhase);
  const setSpreadIndex = useBookStore((s) => s.setSpreadIndex);
  const clearActiveBook = useBookStore((s) => s.clearActiveBook);
  const requestFlip = useBookStore((s) => s.requestFlip);
  const clearFlipCommand = useBookStore((s) => s.clearFlipCommand);

  const book = useMemo<Book | null>(
    () => books.find((b) => b.id === activeBookId) ?? null,
    [books, activeBookId]
  );

  const closedFlightRef = useRef<THREE.Group>(null);
  const openBookRef = useRef<THREE.Group>(null);
  const frontCoverHingeRef = useRef<THREE.Group>(null);
  const backCoverHingeRef = useRef<THREE.Group>(null);
  const leftPageBlockRef = useRef<THREE.Mesh>(null);
  const rightPageBlockRef = useRef<THREE.Mesh>(null);
  const spineStripRef = useRef<THREE.Mesh>(null);
  const pageDisplayGroupRef = useRef<THREE.Group>(null);
  const turningFrontRef = useRef<THREE.Mesh>(null);
  const turningBackRef = useRef<THREE.Mesh>(null);
  const flipShadowRef = useRef<THREE.Mesh>(null);

  const turnGeoRef = useRef<{
    front: THREE.BufferGeometry;
    back: THREE.BufferGeometry;
    basePositions: Float32Array;
  } | null>(null);

  const onGeometriesReady = useCallback(
    (data: {
      front: THREE.BufferGeometry;
      back: THREE.BufferGeometry;
      basePositions: Float32Array;
    }) => {
      turnGeoRef.current = data;
    },
    []
  );

  // Single authoritative animation state machine (ZERO competing GSAP tweens!)
  const animRef = useRef<AnimState>({ kind: 'idle' });
  const lastConsumedCmdRef = useRef<number>(0);

  const [mode, setMode] = useState<'flight' | 'open'>(() =>
    phase === 'reading' ? 'open' : 'flight'
  );
  const [revealOpacity, setRevealOpacity] = useState(() =>
    phase === 'reading' ? 1 : 0
  );
  const [activeCoverFlip, setActiveCoverFlip] = useState<
    'open-front' | 'close-front' | 'close-back' | 'open-back' | null
  >(null);
  const [pageSlots, setPageSlots] = useState({
    staticLeft: 0,
    staticRight: 1,
    turnFront: 1,
    turnBack: 2,
    turningActive: false,
  });
  const [loadedCoverImg, setLoadedCoverImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!book?.coverImageUrl) {
      setLoadedCoverImg(null);
      return;
    }
    loadImageCorsSafe(book.coverImageUrl).then((img) => {
      if (!cancelled) setLoadedCoverImg(img);
    });
    return () => {
      cancelled = true;
    };
  }, [book?.coverImageUrl]);

  const spineTex = useMemo(
    () => (book ? createSpineTexture(book) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [book?.id, book?.spineColor, book?.title, book?.author, book?.textColor, book?.accentColor, book?.thickness, book?.year]
  );
  const coverTex = useMemo(
    () => (book ? createCoverTexture(book, loadedCoverImg) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [book?.id, book?.spineColor, book?.title, book?.author, book?.subtitle, book?.textColor, book?.accentColor, loadedCoverImg]
  );
  const backCoverTex = useMemo(
    () => (book ? createBackCoverTexture(book) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [book?.id, book?.spineColor, book?.textColor, book?.accentColor, book?.subtitle, book?.description, book?.year, book?.isbn]
  );
  const pageEdgeTex = useMemo(() => getPageEdgeTexture(), []);

  useEffect(() => () => spineTex?.dispose(), [spineTex]);
  useEffect(() => () => coverTex?.dispose(), [coverTex]);
  useEffect(() => () => backCoverTex?.dispose(), [backCoverTex]);

  const {
    pageWidth,
    pageHeight,
    coverOverhangX,
    coverOverhangZ,
    boardThickness,
    pageBlockHeight,
    deskY,
    deskZ,
  } = OPEN_BOOK_DIMS;

  const fullCoverW = pageWidth + coverOverhangX;
  const fullCoverH = pageHeight + coverOverhangZ * 2;
  const closedOnDeskHeight = boardThickness * 2 + pageBlockHeight;
  // Extra 0.008 clearance guarantees cover board bottom stays strictly above flattened pages
  const closedCoverHingeY = boardThickness + pageBlockHeight + 0.008 + boardThickness / 2;

  const deskClosedPos = useMemo(
    () => new THREE.Vector3(fullCoverW / 2, deskY + closedOnDeskHeight / 2, deskZ),
    [fullCoverW, deskY, closedOnDeskHeight, deskZ]
  );

  // Sync static page slots when spreadIndex changes while idle (e.g. slider drag!)
  useEffect(() => {
    if (animRef.current.kind === 'idle') {
      setPageSlots({
        staticLeft: spreadIndex,
        staticRight: spreadIndex + 1,
        turnFront: spreadIndex + 1,
        turnBack: spreadIndex + 2,
        turningActive: false,
      });
    }
  }, [spreadIndex]);

  // Enter opening animation (explicitly position closed flight book at shelf slot immediately!)
  useEffect(() => {
    if (!book || phase !== 'opening') return;
    animRef.current = { kind: 'opening', t: 0, placed: false };
    if (closedFlightRef.current) {
      closedFlightRef.current.position.set(...book.slotPosition);
      closedFlightRef.current.quaternion.copy(SHELF_QUATERNION);
      closedFlightRef.current.scale.set(1, 1, 1);
      closedFlightRef.current.visible = true;
    }
    if (openBookRef.current) {
      openBookRef.current.visible = false;
    }
    setMode('flight');
    setRevealOpacity(0);
    setActiveCoverFlip(null);
    setPageSlots({
      staticLeft: 0,
      staticRight: 1,
      turnFront: 1,
      turnBack: 2,
      turningActive: false,
    });
  }, [book, phase]);

  // Enter closing animation (always cleanly interrupts any active flip!)
  useEffect(() => {
    if (!book || phase !== 'closing') return;
    animRef.current = {
      kind: 'closing',
      t: 0,
      startedFlight: spreadIndex === FRONT_COVER_SPREAD,
      startSpread: spreadIndex,
    };
    setPageSlots((prev) => ({ ...prev, turningActive: false }));
    if (spreadIndex === FRONT_COVER_SPREAD) {
      if (closedFlightRef.current) {
        closedFlightRef.current.position.copy(deskClosedPos);
        closedFlightRef.current.quaternion.copy(FLAT_DESK_QUATERNION);
        closedFlightRef.current.scale.set(
          closedOnDeskHeight / book.thickness,
          fullCoverH / book.height,
          fullCoverW / book.depth
        );
        closedFlightRef.current.visible = true;
      }
      if (openBookRef.current) {
        openBookRef.current.visible = false;
      }
      setMode('flight');
      setRevealOpacity(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book, phase]);

  // Consume flip command safely (even rapid clicks never deadlock!)
  useEffect(() => {
    if (!flipCommand || !book || phase !== 'reading') return;
    if (flipCommand.id === lastConsumedCmdRef.current) return;
    lastConsumedCmdRef.current = flipCommand.id;

    // If an animation is already mid-flight, finish it immediately so rapid clicks always respond!
    let baseSpread = spreadIndex;
    const active = animRef.current;
    if (active.kind === 'page-flip' || active.kind === 'cover-flip') {
      baseSpread = active.toSpread;
      setSpreadIndex(baseSpread);
      animRef.current = { kind: 'idle' };
    }

    const { direction, cornerBias } = flipCommand;
    const maxContentSpread = getMaxContentSpread(book.pages.length);
    const backSpread = getBackCoverSpread(book.pages.length);

    const toSpread =
      direction === 'next'
        ? Math.min(backSpread, baseSpread + 2)
        : Math.max(FRONT_COVER_SPREAD, baseSpread - 2);

    if (toSpread === baseSpread) {
      clearFlipCommand(flipCommand.id);
      return;
    }

    playPageFlipSound(direction, !soundEnabled);

    const closingToFront = direction === 'prev' && baseSpread === 0;
    const openingFromFront = direction === 'next' && baseSpread === FRONT_COVER_SPREAD;
    const closingToBack = direction === 'next' && baseSpread === maxContentSpread;
    const openingFromBack = direction === 'prev' && baseSpread === backSpread;

    if (closingToFront || openingFromFront || closingToBack || openingFromBack) {
      const transition = openingFromFront
        ? 'open-front'
        : closingToFront
          ? 'close-front'
          : closingToBack
            ? 'close-back'
            : 'open-back';

      setActiveCoverFlip(transition);
      animRef.current = {
        kind: 'cover-flip',
        t: 0,
        startProgress: 0,
        targetProgress: 1,
        duration: reducedMotion ? 0.14 : Math.max(0.45, flipSpeed * 0.9),
        transition,
        toSpread,
        commit: true,
      };
      setPageSlots({
        staticLeft: openingFromFront ? 0 : baseSpread,
        staticRight: openingFromFront ? 1 : baseSpread + 1,
        turnFront: 1,
        turnBack: 2,
        turningActive: false,
      });
      return;
    }

    // Inner spread silky 3D curved page flip
    const nextSlots =
      direction === 'next'
        ? {
            staticLeft: baseSpread,
            staticRight: baseSpread + 3,
            turnFront: baseSpread + 1,
            turnBack: baseSpread + 2,
            turningActive: true,
          }
        : {
            staticLeft: baseSpread - 2,
            staticRight: baseSpread + 1,
            turnFront: baseSpread - 1,
            turnBack: baseSpread,
            turningActive: true,
          };

    if (turnGeoRef.current) {
      deformTurningPage(
        turnGeoRef.current.front,
        turnGeoRef.current.back,
        turnGeoRef.current.basePositions,
        pageWidth,
        pageHeight,
        direction === 'next' ? 0 : 1,
        direction,
        cornerBias
      );
    }

    setActiveCoverFlip(null);
    setPageSlots(nextSlots);
    animRef.current = {
      kind: 'page-flip',
      t: 0,
      startProgress: 0,
      targetProgress: 1,
      duration: reducedMotion ? 0.12 : Math.max(0.38, flipSpeed),
      direction,
      cornerBias,
      fromSpread: baseSpread,
      toSpread,
      commit: true,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipCommand?.id]);

  // Unified 60fps animation driver
  useFrame((_, delta) => {
    if (!book) return;
    const dt = Math.min(delta, 0.05);
    const anim = animRef.current;

    const closedGrp = closedFlightRef.current;
    const openGrp = openBookRef.current;
    const frontHinge = frontCoverHingeRef.current;
    const backHinge = backCoverHingeRef.current;

    if (!closedGrp || !openGrp || !frontHinge || !backHinge) return;

    const backSpread = getBackCoverSpread(book.pages.length);

    // Helper that updates cover hinges & smoothly flattens page arch so covers NEVER clip or seep!
    const applyCoverFlipPose = (
      transition: 'open-front' | 'close-front' | 'close-back' | 'open-back',
      p: number
    ) => {
      const leftBlock = leftPageBlockRef.current;
      const rightBlock = rightPageBlockRef.current;
      const spine = spineStripRef.current;
      const pageGrp = pageDisplayGroupRef.current;

      if (transition === 'open-front') {
        const angle = p * Math.PI;
        openGrp.position.x = THREE.MathUtils.lerp(-fullCoverW / 2, 0, p);
        frontHinge.rotation.z = angle;
        frontHinge.position.y = computeCoverHingeY(angle, closedCoverHingeY, boardThickness / 2);
        backHinge.rotation.z = 0;
        backHinge.position.y = boardThickness / 2;
        // Flatten right page arch completely under the closed cover, springing up smoothly as it opens!
        if (pageGrp) pageGrp.scale.y = Math.max(0.01, THREE.MathUtils.smoothstep(angle, 0.16, 0.95));
        if (leftBlock) leftBlock.visible = angle > Math.PI * 0.94;
        if (rightBlock) rightBlock.visible = true;
        if (spine) spine.visible = angle > Math.PI * 0.25;
      } else if (transition === 'close-front') {
        const angle = (1 - p) * Math.PI;
        openGrp.position.x = THREE.MathUtils.lerp(0, -fullCoverW / 2, p);
        frontHinge.rotation.z = angle;
        frontHinge.position.y = computeCoverHingeY(angle, closedCoverHingeY, boardThickness / 2);
        backHinge.rotation.z = 0;
        backHinge.position.y = boardThickness / 2;
        if (pageGrp) pageGrp.scale.y = Math.max(0.01, THREE.MathUtils.smoothstep(angle, 0.16, 0.95));
        if (leftBlock) leftBlock.visible = angle > Math.PI * 0.94;
        if (rightBlock) rightBlock.visible = true;
        if (spine) spine.visible = angle > Math.PI * 0.25;
      } else if (transition === 'close-back') {
        const absAngle = p * Math.PI;
        openGrp.position.x = THREE.MathUtils.lerp(0, -fullCoverW / 2, p);
        backHinge.rotation.z = -absAngle;
        backHinge.position.y = computeCoverHingeY(absAngle, closedCoverHingeY, boardThickness / 2);
        frontHinge.rotation.z = Math.PI;
        frontHinge.position.y = boardThickness / 2;
        if (pageGrp) pageGrp.scale.y = Math.max(0.01, THREE.MathUtils.smoothstep(Math.PI - absAngle, 0.16, 0.95));
        if (rightBlock) rightBlock.visible = absAngle < Math.PI * 0.06;
        if (leftBlock) leftBlock.visible = true;
        if (spine) spine.visible = absAngle < Math.PI * 0.75;
      } else {
        const absAngle = (1 - p) * Math.PI;
        openGrp.position.x = THREE.MathUtils.lerp(-fullCoverW / 2, 0, p);
        backHinge.rotation.z = -absAngle;
        backHinge.position.y = computeCoverHingeY(absAngle, closedCoverHingeY, boardThickness / 2);
        frontHinge.rotation.z = Math.PI;
        frontHinge.position.y = boardThickness / 2;
        if (pageGrp) pageGrp.scale.y = Math.max(0.01, THREE.MathUtils.smoothstep(Math.PI - absAngle, 0.16, 0.95));
        if (rightBlock) rightBlock.visible = absAngle < Math.PI * 0.06;
        if (leftBlock) leftBlock.visible = true;
        if (spine) spine.visible = absAngle < Math.PI * 0.75;
      }
    };

    if (anim.kind === 'idle') {
      if (phase === 'reading') {
        // Guarantee closed flight book can NEVER remain visible or stuck inside the table during reading
        closedGrp.visible = false;
        openGrp.visible = true;

        const isFront = spreadIndex === FRONT_COVER_SPREAD;
        const isBack = spreadIndex === backSpread;
        const targetX = isFront || isBack ? -fullCoverW / 2 : 0;
        const lerpF = 1 - Math.exp(-12 * dt);

        openGrp.position.x = THREE.MathUtils.lerp(openGrp.position.x, targetX, lerpF);
        frontHinge.rotation.z = THREE.MathUtils.lerp(
          frontHinge.rotation.z,
          isFront ? 0 : Math.PI,
          lerpF
        );
        frontHinge.position.y = THREE.MathUtils.lerp(
          frontHinge.position.y,
          isFront ? closedCoverHingeY : boardThickness / 2,
          lerpF
        );
        backHinge.rotation.z = THREE.MathUtils.lerp(
          backHinge.rotation.z,
          isBack ? -Math.PI : 0,
          lerpF
        );
        backHinge.position.y = THREE.MathUtils.lerp(
          backHinge.position.y,
          isBack ? closedCoverHingeY : boardThickness / 2,
          lerpF
        );
        if (pageDisplayGroupRef.current) {
          pageDisplayGroupRef.current.scale.y = isFront || isBack ? 0.01 : 1;
        }
        if (leftPageBlockRef.current) {
          leftPageBlockRef.current.visible = !isFront && !isBack && revealOpacity > 0.05;
        }
        if (rightPageBlockRef.current) {
          rightPageBlockRef.current.visible = !isBack;
        }
        if (spineStripRef.current) {
          spineStripRef.current.visible = !isFront && !isBack;
        }
      }
      return;
    }

    if (anim.kind === 'opening') {
      anim.t += dt;
      const startPos = new THREE.Vector3(...book.slotPosition);
      const pullOutPos = startPos.clone().add(new THREE.Vector3(0, 0.06, 0.72));
      const scaleEndX = closedOnDeskHeight / book.thickness;
      const scaleEndY = fullCoverH / book.height;
      const scaleEndZ = fullCoverW / book.depth;

      const tPull = 0.28;
      const tArc = 1.05;
      const tOpen = 1.62;

      if (anim.t < tArc) {
        closedGrp.visible = true;
        openGrp.visible = false;
        if (anim.t <= tPull) {
          const p = easeOutCubic(anim.t / tPull);
          closedGrp.position.lerpVectors(startPos, pullOutPos, p);
          closedGrp.quaternion.copy(SHELF_QUATERNION);
          closedGrp.scale.set(1, 1, 1);
        } else {
          const p = easeInOutCubic((anim.t - tPull) / (tArc - tPull));
          closedGrp.position.lerpVectors(pullOutPos, deskClosedPos, p);
          closedGrp.position.y += Math.sin(p * Math.PI) * 0.36;
          closedGrp.position.z += Math.sin(p * Math.PI) * 0.4;
          closedGrp.quaternion.slerpQuaternions(
            SHELF_QUATERNION,
            FLAT_DESK_QUATERNION,
            THREE.MathUtils.smoothstep(p, 0.05, 0.95)
          );
          closedGrp.scale.set(
            THREE.MathUtils.lerp(1, scaleEndX, p),
            THREE.MathUtils.lerp(1, scaleEndY, p),
            THREE.MathUtils.lerp(1, scaleEndZ, p)
          );
        }
      } else {
        if (!anim.placed) {
          anim.placed = true;
          playBookPlaceSound(!soundEnabled);
          closedGrp.visible = false;
          openGrp.visible = true;
          openGrp.position.set(0, deskY, deskZ);
          backHinge.rotation.z = 0;
          backHinge.position.y = boardThickness / 2;
          setMode('open');
        }
        const p = Math.min(1, easeInOutCubic((anim.t - tArc) / (tOpen - tArc)));
        const angle = p * Math.PI;
        frontHinge.rotation.z = angle;
        frontHinge.position.y = computeCoverHingeY(angle, closedCoverHingeY, boardThickness / 2);
        if (leftPageBlockRef.current) {
          leftPageBlockRef.current.visible = angle > Math.PI * 0.9;
        }
        const fade = THREE.MathUtils.clamp((p - 0.14) / 0.36, 0, 1);
        setRevealOpacity(fade);

        if (anim.t >= tOpen) {
          frontHinge.rotation.z = Math.PI;
          frontHinge.position.y = boardThickness / 2;
          setRevealOpacity(1);
          animRef.current = { kind: 'idle' };
          setPhase('reading');
        }
      }
      return;
    }

    if (anim.kind === 'closing') {
      anim.t += dt;
      const endPos = new THREE.Vector3(...book.slotPosition);
      const pullOutPos = endPos.clone().add(new THREE.Vector3(0, 0.06, 0.72));
      const scaleStartX = closedOnDeskHeight / book.thickness;
      const scaleStartY = fullCoverH / book.height;
      const scaleStartZ = fullCoverW / book.depth;

      const wasFront = anim.startSpread === FRONT_COVER_SPREAD;
      const wasBack = anim.startSpread === backSpread;
      const tClose = wasFront ? 0.0 : 0.45;
      const tArc = tClose + 0.74;
      const tSlide = tArc + 0.28;

      if (!wasFront && anim.t < tClose) {
        const p = easeInOutCubic(anim.t / tClose);
        openGrp.position.x = THREE.MathUtils.lerp(wasBack ? -fullCoverW / 2 : 0, 0, p);
        const angle = (1 - p) * Math.PI;
        frontHinge.rotation.z = angle;
        frontHinge.position.y = computeCoverHingeY(angle, closedCoverHingeY, boardThickness / 2);
        if (leftPageBlockRef.current) {
          leftPageBlockRef.current.visible = angle > Math.PI * 0.92;
        }
        if (wasBack) {
          backHinge.rotation.z = -angle;
          backHinge.position.y = computeCoverHingeY(angle, closedCoverHingeY, boardThickness / 2);
        }
        setRevealOpacity(THREE.MathUtils.clamp(1 - p * 1.45, 0, 1));
      } else {
        if (!anim.startedFlight) {
          anim.startedFlight = true;
          setRevealOpacity(0);
          openGrp.visible = false;
          closedGrp.visible = true;
          closedGrp.position.copy(deskClosedPos);
          closedGrp.quaternion.copy(FLAT_DESK_QUATERNION);
          closedGrp.scale.set(scaleStartX, scaleStartY, scaleStartZ);
          setMode('flight');
        }
        if (anim.t < tArc) {
          const p = easeInOutCubic((anim.t - tClose) / (tArc - tClose));
          closedGrp.position.lerpVectors(deskClosedPos, pullOutPos, p);
          closedGrp.position.y += Math.sin(p * Math.PI) * 0.36;
          closedGrp.position.z += Math.sin(p * Math.PI) * 0.4;
          closedGrp.quaternion.slerpQuaternions(
            FLAT_DESK_QUATERNION,
            SHELF_QUATERNION,
            THREE.MathUtils.smoothstep(p, 0.05, 0.95)
          );
          closedGrp.scale.set(
            THREE.MathUtils.lerp(scaleStartX, 1, p),
            THREE.MathUtils.lerp(scaleStartY, 1, p),
            THREE.MathUtils.lerp(scaleStartZ, 1, p)
          );
        } else {
          const p = Math.min(1, easeInOutCubic((anim.t - tArc) / (tSlide - tArc)));
          closedGrp.position.lerpVectors(pullOutPos, endPos, p);
          closedGrp.quaternion.copy(SHELF_QUATERNION);
          closedGrp.scale.set(1, 1, 1);
          if (anim.t >= tSlide) {
            animRef.current = { kind: 'idle' };
            clearActiveBook();
          }
        }
      }
      return;
    }

    if (anim.kind === 'cover-flip') {
      anim.t += dt;
      const raw = Math.min(1, anim.t / anim.duration);
      const eased = easeInOutCubic(raw);
      const p = THREE.MathUtils.lerp(anim.startProgress, anim.targetProgress, eased);

      applyCoverFlipPose(anim.transition, p);

      if (raw >= 1) {
        const dest = anim.toSpread;
        animRef.current = { kind: 'idle' };
        setActiveCoverFlip(null);
        setSpreadIndex(dest);
        setPageSlots({
          staticLeft: dest,
          staticRight: dest + 1,
          turnFront: dest + 1,
          turnBack: dest + 2,
          turningActive: false,
        });
        if (flipCommand) clearFlipCommand(flipCommand.id);
      }
      return;
    }

    if (anim.kind === 'page-flip') {
      anim.t += dt;
      const raw = Math.min(1, anim.t / anim.duration);
      const eased = easeInOutSine(raw);
      const gestureP = THREE.MathUtils.lerp(anim.startProgress, anim.targetProgress, eased);
      const progress = anim.direction === 'next' ? gestureP : 1 - gestureP;

      if (turnGeoRef.current) {
        deformTurningPage(
          turnGeoRef.current.front,
          turnGeoRef.current.back,
          turnGeoRef.current.basePositions,
          pageWidth,
          pageHeight,
          progress,
          anim.direction,
          anim.cornerBias
        );
      }

      if (flipShadowRef.current) {
        const mat = flipShadowRef.current.material as THREE.MeshBasicMaterial;
        flipShadowRef.current.position.x = THREE.MathUtils.lerp(0.45, -0.45, progress);
        mat.opacity = Math.sin(progress * Math.PI) * 0.45;
      }

      if (raw >= 1) {
        const dest = anim.toSpread;
        animRef.current = { kind: 'idle' };
        setSpreadIndex(dest);
        setPageSlots({
          staticLeft: dest,
          staticRight: dest + 1,
          turnFront: dest + 1,
          turnBack: dest + 2,
          turningActive: false,
        });
        if (flipCommand) clearFlipCommand(flipCommand.id);
      }
    }
  });

  if (
    !book ||
    phase === 'shelf' ||
    phase === 'to-settings' ||
    phase === 'settings' ||
    phase === 'from-settings'
  ) {
    return null;
  }

  const backSpread = getBackCoverSpread(book.pages.length);
  const isAtFrontCover = spreadIndex === FRONT_COVER_SPREAD;
  const isAtBackCover = spreadIndex === backSpread;
  const pagesOpen = !isAtFrontCover && !isAtBackCover;

  const setCursor = (c: string) => {
    if (phase === 'reading') document.body.style.cursor = c;
  };

  const handleLeftHit = (e: ThreeEvent<MouseEvent>) => {
    if (phase !== 'reading') return;
    e.stopPropagation();
    const corner = THREE.MathUtils.clamp((e.point.z - deskZ) / 0.55, -1, 1);
    requestFlip('prev', corner);
  };

  const handleRightHit = (e: ThreeEvent<MouseEvent>) => {
    if (phase !== 'reading') return;
    e.stopPropagation();
    const corner = THREE.MathUtils.clamp((e.point.z - deskZ) / 0.55, -1, 1);
    requestFlip('next', corner);
  };

  const handleCoverHit = (e: ThreeEvent<MouseEvent>) => {
    if (phase !== 'reading') return;
    e.stopPropagation();
    requestFlip(isAtFrontCover ? 'next' : 'prev', 0.25);
  };

  const fBoardT = 0.016;
  const fOverY = 0.022;
  const fOverZ = 0.018;
  const fPageW = Math.max(0.06, book.thickness - fBoardT * 2);
  const fPageH = book.height - fOverY * 2;
  const fPageD = book.depth - fOverZ * 2;

  return (
    <group name="hero-book-system">
      {/* Stage 1: Closed Flight Book — explicitly initialized at shelf slot, never [0, 0, 0]! */}
      <group
        ref={closedFlightRef}
        position={[book.slotPosition[0], book.slotPosition[1], book.slotPosition[2]]}
        visible={mode === 'flight'}
        onClick={(e) => e.stopPropagation()}
      >
        <mesh position={[-book.thickness / 2 + fBoardT / 2, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[fBoardT, book.height, book.depth]} />
          <meshStandardMaterial color={book.spineColor} roughness={0.82} metalness={0.04} />
        </mesh>
        <mesh position={[book.thickness / 2 - fBoardT / 2, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[fBoardT, book.height, book.depth]} />
          <meshStandardMaterial attach="material-0" map={coverTex} roughness={0.74} metalness={0.04} />
          <meshStandardMaterial attach="material-1" color="#f0e8d9" roughness={0.9} />
          <meshStandardMaterial attach="material-2" color={book.spineColor} roughness={0.82} />
          <meshStandardMaterial attach="material-3" color={book.spineColor} roughness={0.82} />
          <meshStandardMaterial attach="material-4" color={book.spineColor} roughness={0.82} />
          <meshStandardMaterial attach="material-5" color={book.spineColor} roughness={0.82} />
        </mesh>
        <mesh position={[0, 0, -fOverZ * 0.45]} castShadow receiveShadow>
          <boxGeometry args={[fPageW, fPageH, fPageD]} />
          <meshStandardMaterial map={pageEdgeTex} color="#f5efe3" roughness={0.94} />
        </mesh>
        <mesh position={[0, 0, book.depth / 2]} castShadow receiveShadow>
          <boxGeometry args={[book.thickness, book.height, 0.018]} />
          <meshStandardMaterial attach="material-0" color={book.spineColor} roughness={0.8} />
          <meshStandardMaterial attach="material-1" color={book.spineColor} roughness={0.8} />
          <meshStandardMaterial attach="material-2" color={book.spineColor} roughness={0.8} />
          <meshStandardMaterial attach="material-3" color={book.spineColor} roughness={0.8} />
          <meshStandardMaterial attach="material-4" map={spineTex} roughness={0.76} metalness={0.05} />
          <meshStandardMaterial attach="material-5" color={book.spineColor} roughness={0.8} />
        </mesh>
      </group>

      {/* Stage 2: Open / Closed Reading Book */}
      <group ref={openBookRef} position={[0, deskY, deskZ]} visible={mode === 'open'}>
        {/* Open spine strip */}
        <mesh
          ref={spineStripRef}
          position={[0, boardThickness * 0.45, 0]}
          visible={pagesOpen}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[0.11, boardThickness * 0.9, fullCoverH]} />
          <meshStandardMaterial color={book.spineColor} roughness={0.78} metalness={0.04} />
        </mesh>

        {/* Right static hardcover board */}
        <mesh position={[fullCoverW / 2, boardThickness / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[fullCoverW, boardThickness, fullCoverH]} />
          <meshStandardMaterial color={book.spineColor} roughness={0.8} metalness={0.04} />
        </mesh>

        {/* Right stacked page block */}
        <mesh
          ref={rightPageBlockRef}
          position={[pageWidth / 2, boardThickness + pageBlockHeight / 2, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[pageWidth, pageBlockHeight, pageHeight]} />
          <meshStandardMaterial map={pageEdgeTex} color="#f5efe3" roughness={0.94} />
        </mesh>

        {/* Left stacked page block */}
        <mesh
          ref={leftPageBlockRef}
          position={[-pageWidth / 2, boardThickness + pageBlockHeight / 2, 0]}
          visible={revealOpacity > 0.05 && pagesOpen}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[pageWidth, pageBlockHeight, pageHeight]} />
          <meshStandardMaterial map={pageEdgeTex} color="#f5efe3" roughness={0.94} />
        </mesh>

        {/* Hinged Back Cover (swings closed over +X when flipped to Back Cover) */}
        <group ref={backCoverHingeRef} position={[0, boardThickness / 2, 0]}>
          <mesh
            position={[-fullCoverW / 2, 0, 0]}
            visible={revealOpacity > 0.05 && !isAtFrontCover}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[fullCoverW, boardThickness, fullCoverH]} />
            <meshStandardMaterial attach="material-0" color={book.spineColor} roughness={0.82} />
            <meshStandardMaterial attach="material-1" color={book.spineColor} roughness={0.82} />
            <meshStandardMaterial attach="material-2" color={book.spineColor} roughness={0.86} />
            <meshStandardMaterial
              attach="material-3"
              map={backCoverTex}
              roughness={0.78}
              metalness={0.04}
            />
            <meshStandardMaterial attach="material-4" color={book.spineColor} roughness={0.82} />
            <meshStandardMaterial attach="material-5" color={book.spineColor} roughness={0.82} />
          </mesh>
        </group>

        {/* Hinged Front Cover (opens 180° to left when reading) */}
        <group ref={frontCoverHingeRef} position={[0, closedCoverHingeY, 0]}>
          <mesh
            position={[fullCoverW / 2, 0, 0]}
            visible={!isAtBackCover}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[fullCoverW, boardThickness, fullCoverH]} />
            <meshStandardMaterial attach="material-0" color={book.spineColor} roughness={0.8} />
            <meshStandardMaterial attach="material-1" color={book.spineColor} roughness={0.8} />
            <meshStandardMaterial
              attach="material-2"
              map={coverTex}
              roughness={0.72}
              metalness={0.04}
            />
            <meshStandardMaterial attach="material-3" color={book.spineColor} roughness={0.86} />
            <meshStandardMaterial attach="material-4" color={book.spineColor} roughness={0.8} />
            <meshStandardMaterial attach="material-5" color={book.spineColor} roughness={0.8} />
          </mesh>
        </group>

        {/* Cached Instant High-DPI Pages + Curved Turning Sheet */}
        <group
          ref={pageDisplayGroupRef}
          position={[0, boardThickness + pageBlockHeight + 0.002, 0]}
        >
          <BookPageDisplay
            book={book}
            visible={pagesOpen || activeCoverFlip !== null}
            leftVisible={
              activeCoverFlip === 'open-front' || activeCoverFlip === 'close-front'
                ? false
                : pagesOpen
            }
            rightVisible={
              activeCoverFlip === 'close-back' || activeCoverFlip === 'open-back'
                ? false
                : pagesOpen || activeCoverFlip === 'open-front' || activeCoverFlip === 'close-front'
            }
            staticLeftIdx={pageSlots.staticLeft}
            staticRightIdx={pageSlots.staticRight}
            turnFrontIdx={pageSlots.turnFront}
            turnBackIdx={pageSlots.turnBack}
            turningActive={pageSlots.turningActive}
            opacity={revealOpacity}
            turningFrontRef={turningFrontRef}
            turningBackRef={turningBackRef}
            flipShadowRef={flipShadowRef}
            onGeometriesReady={onGeometriesReady}
          />
        </group>

        {/* Realistic curved woven silk bookmark ribbon with swallowtail V-notch */}
        {pagesOpen &&
          !activeCoverFlip &&
          bookmarks.some(
            (bm) => bm.bookId === book.id && bm.spreadIndex === spreadIndex
          ) && (
            <RealisticBookmarkRibbon
              pageHeight={pageHeight}
              topY={boardThickness + pageBlockHeight + 0.004}
            />
          )}

        {/* Clean click-to-flip hit planes */}
        {phase === 'reading' && pagesOpen && (
          <>
            <mesh
              position={[-fullCoverW / 2, boardThickness + pageBlockHeight + 0.055, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              onClick={handleLeftHit}
              onPointerOver={(e) => {
                e.stopPropagation();
                setCursor('w-resize');
              }}
              onPointerOut={() => setCursor('auto')}
            >
              <planeGeometry args={[fullCoverW, fullCoverH]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            <mesh
              position={[fullCoverW / 2, boardThickness + pageBlockHeight + 0.055, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              onClick={handleRightHit}
              onPointerOver={(e) => {
                e.stopPropagation();
                setCursor('e-resize');
              }}
              onPointerOut={() => setCursor('auto')}
            >
              <planeGeometry args={[fullCoverW, fullCoverH]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </>
        )}

        {phase === 'reading' && !pagesOpen && (
          <mesh
            position={[fullCoverW / 2, closedCoverHingeY + 0.035, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            onClick={handleCoverHit}
            onPointerOver={(e) => {
              e.stopPropagation();
              setCursor(isAtFrontCover ? 'e-resize' : 'w-resize');
            }}
            onPointerOut={() => setCursor('auto')}
          >
            <planeGeometry args={[fullCoverW, fullCoverH]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}
      </group>
    </group>
  );
}
