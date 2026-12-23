import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useBookStore } from '../../store/useBookStore';
import {
  getCorkTexture,
  getLightOakTexture,
  getNoteCardTexture,
} from '../../utils/textures';

export const NOTICE_BOARD_POS: [number, number, number] = [4.26, 2.02, -0.30];
export const NOTICE_BOARD_SIZE = {
  width: 1.98,
  height: 1.72,
  frameThick: 0.068,
  frameDepth: 0.055,
};

function PushPin({
  position,
  color = '#b24b37',
}: {
  position: [number, number, number];
  color?: string;
}) {
  return (
    <group position={position} rotation={[Math.PI / 2, 0, 0]}>
      {/* Metal needle base */}
      <mesh position={[0, -0.012, 0]}>
        <cylinderGeometry args={[0.005, 0.005, 0.025, 8]} />
        <meshStandardMaterial color="#a8a29e" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Pin collar */}
      <mesh position={[0, 0.008, 0]}>
        <cylinderGeometry args={[0.028, 0.02, 0.014, 14]} />
        <meshStandardMaterial color={color} roughness={0.34} metalness={0.08} />
      </mesh>
      {/* Pin glossy head */}
      <mesh position={[0, 0.024, 0]}>
        <sphereGeometry args={[0.026, 14, 14]} />
        <meshStandardMaterial color={color} roughness={0.26} metalness={0.12} />
      </mesh>
    </group>
  );
}

/**
 * Matching light-oak cork Notice Board peeking cleanly into the right edge of the shelf view.
 * Clicking it smoothly pans the camera to face the board directly for pinned settings.
 */
export function NoticeBoard() {
  const groupRef = useRef<THREE.Group>(null);
  const phase = useBookStore((s) => s.phase);
  const hoveredBoard = useBookStore((s) => s.hoveredBoard);
  const setHoveredBoard = useBookStore((s) => s.setHoveredBoard);
  const openSettings = useBookStore((s) => s.openSettings);

  const corkTex = useMemo(() => getCorkTexture(), []);
  const oakTex = useMemo(() => {
    const tex = getLightOakTexture().clone();
    tex.needsUpdate = true;
    tex.repeat.set(1, 1);
    return tex;
  }, []);

  const { cardMoodTex, cardTypeTex, cardPaperTex, cardNotesTex } = useMemo(
    () => ({
      cardMoodTex: getNoteCardTexture(
        'mood',
        '#faf6ee',
        'Reading Mood',
        ['Daylight · Warm Linen', 'Evening Lamp Study'],
        '#b04d39'
      ),
      cardTypeTex: getNoteCardTexture(
        'type',
        '#e6ede1',
        'Typography',
        ['Garamond · Editorial', 'Inter · Clean Sans'],
        '#536b56'
      ),
      cardPaperTex: getNoteCardTexture(
        'paper',
        '#f6eedc',
        'Paper Tone',
        ['Ivory · Sepia · Slate', 'Warm Cotton Stock'],
        '#4a6379'
      ),
      cardNotesTex: getNoteCardTexture(
        'notes',
        '#f7efe8',
        'Atelier Shelf',
        ['Click board to edit', 'Pinned preferences'],
        '#8c6244'
      ),
    }),
    []
  );

  const { width, height, frameThick, frameDepth } = NOTICE_BOARD_SIZE;

  // Peek gently inward on hover while in shelf view
  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (!grp) return;
    const dt = Math.min(delta, 0.05);
    const shouldPeek = hoveredBoard && phase === 'shelf';
    const targetX = NOTICE_BOARD_POS[0] + (shouldPeek ? -0.18 : 0);
    const targetZ = NOTICE_BOARD_POS[2] + (shouldPeek ? 0.05 : 0);
    grp.position.x = THREE.MathUtils.lerp(grp.position.x, targetX, 1 - Math.exp(-10 * dt));
    grp.position.z = THREE.MathUtils.lerp(grp.position.z, targetZ, 1 - Math.exp(-10 * dt));
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (phase === 'shelf') {
      document.body.style.cursor = 'auto';
      openSettings();
    }
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (phase !== 'shelf') return;
    setHoveredBoard(true);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    if (hoveredBoard) {
      setHoveredBoard(false);
      document.body.style.cursor = 'auto';
    }
  };

  return (
    <group
      ref={groupRef}
      name="settings-notice-board"
      position={NOTICE_BOARD_POS}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {/* Cork surface */}
      <mesh position={[0, 0, 0.01]} receiveShadow castShadow>
        <boxGeometry args={[width - frameThick * 2, height - frameThick * 2, 0.025]} />
        <meshStandardMaterial map={corkTex} roughness={0.94} metalness={0} />
      </mesh>

      {/* Matching light oak frame (4 rails) */}
      <mesh position={[0, height / 2 - frameThick / 2, frameDepth / 2]} castShadow receiveShadow>
        <boxGeometry args={[width, frameThick, frameDepth]} />
        <meshStandardMaterial map={oakTex} roughness={0.76} />
      </mesh>
      <mesh position={[0, -height / 2 + frameThick / 2, frameDepth / 2]} castShadow receiveShadow>
        <boxGeometry args={[width, frameThick, frameDepth]} />
        <meshStandardMaterial map={oakTex} roughness={0.76} />
      </mesh>
      <mesh position={[-width / 2 + frameThick / 2, 0, frameDepth / 2]} castShadow receiveShadow>
        <boxGeometry args={[frameThick, height - frameThick * 2, frameDepth]} />
        <meshStandardMaterial map={oakTex} roughness={0.76} />
      </mesh>
      <mesh position={[width / 2 - frameThick / 2, 0, frameDepth / 2]} castShadow receiveShadow>
        <boxGeometry args={[frameThick, height - frameThick * 2, frameDepth]} />
        <meshStandardMaterial map={oakTex} roughness={0.76} />
      </mesh>

      {/* Brushed brass corner brackets on oak frame */}
      {[
        [-width / 2 + frameThick * 0.55, height / 2 - frameThick * 0.55],
        [width / 2 - frameThick * 0.55, height / 2 - frameThick * 0.55],
        [-width / 2 + frameThick * 0.55, -height / 2 + frameThick * 0.55],
        [width / 2 - frameThick * 0.55, -height / 2 + frameThick * 0.55],
      ].map(([cx, cy], i) => (
        <mesh key={i} position={[cx, cy, frameDepth + 0.002]}>
          <boxGeometry args={[0.044, 0.044, 0.006]} />
          <meshStandardMaterial color="#bfa068" metalness={0.86} roughness={0.28} />
        </mesh>
      ))}

      {/* Decorative pinned paper cards peeking visibly into the shelf edge */}
      <group visible={phase !== 'settings'}>
        {/* Top-left cream editorial note (clearly visible peeking from right side!) */}
        <group position={[-0.44, 0.36, 0.028]} rotation={[0, 0, 0.045]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.74, 0.5, 0.006]} />
            <meshStandardMaterial map={cardMoodTex} roughness={0.94} />
          </mesh>
          <PushPin position={[0, 0.19, 0.008]} color="#b04d39" />
          {/* Translucent washi tape corner strip */}
          <mesh position={[-0.27, 0.2, 0.006]} rotation={[0, 0, 0.65]}>
            <planeGeometry args={[0.16, 0.045]} />
            <meshStandardMaterial color="#e9dec7" transparent opacity={0.78} roughness={0.95} />
          </mesh>
        </group>

        {/* Bottom-left sage sticky note peeking visibly too */}
        <group position={[-0.42, -0.34, 0.028]} rotation={[0, 0, -0.055]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.66, 0.44, 0.006]} />
            <meshStandardMaterial map={cardTypeTex} roughness={0.94} />
          </mesh>
          <PushPin position={[0, 0.16, 0.008]} color="#c9963a" />
        </group>

        {/* Right-side warm ochre & ivory notes visible during camera pan */}
        <group position={[0.42, 0.24, 0.028]} rotation={[0, 0, -0.04]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.68, 0.48, 0.006]} />
            <meshStandardMaterial map={cardPaperTex} roughness={0.94} />
          </mesh>
          <PushPin position={[0, 0.18, 0.008]} color="#4a6379" />
        </group>

        <group position={[0.38, -0.38, 0.028]} rotation={[0, 0, 0.05]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.64, 0.42, 0.006]} />
            <meshStandardMaterial map={cardNotesTex} roughness={0.94} />
          </mesh>
          <PushPin position={[0, 0.15, 0.008]} color="#536b56" />
        </group>
      </group>
    </group>
  );
}
