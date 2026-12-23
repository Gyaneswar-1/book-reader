import { RoundedBox } from '@react-three/drei';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useBookStore } from '../../store/useBookStore';
import type { VinylTrackMeta } from '../../types/book';
import {
  getVinylAudioLevel,
  playPinClickSound,
  playRecordSwapSound,
  VINYL_TRACKS,
} from '../../utils/audio';
import {
  getDeskMatTexture,
  getLightOakBumpTexture,
  getLightOakTexture,
  getStrobeRimTexture,
  getTurntablePlateTexture,
  getVinylRecordTexture,
  getVinylSleeveTexture,
  getVuMeterTexture,
  getWalnutWoodTexture,
} from '../../utils/textures';

/** Single interactive 12-inch vinyl LP sleeve displayed in the staggered gallery rack */
function VinylSleeve({
  track,
  position,
  rotationZ,
  active,
  onSelect,
}: {
  track: VinylTrackMeta;
  position: [number, number, number];
  rotationZ: number;
  active: boolean;
  onSelect: () => void;
}) {
  const grpRef = useRef<THREE.Group>(null);
  const discRef = useRef<THREE.Mesh>(null);
  const hoveredSleeveId = useBookStore((s) => s.hoveredSleeveId);
  const setHoveredSleeveId = useBookStore((s) => s.setHoveredSleeveId);
  const isHovered = hoveredSleeveId === track.id;

  const sleeveTex = useMemo(
    () =>
      getVinylSleeveTexture(
        track.id,
        track.labelColor,
        track.accentColor,
        track.title,
        track.genre
      ),
    [track]
  );

  const discTex = useMemo(
    () =>
      getVinylRecordTexture(
        track.id,
        track.labelColor,
        track.accentColor,
        track.title
      ),
    [track]
  );

  useFrame((_, delta) => {
    const g = grpRef.current;
    const d = discRef.current;
    const dt = Math.min(delta, 0.05);
    const k = 1 - Math.exp(-11 * dt);

    if (g) {
      const liftY = isHovered ? 0.16 : active ? 0.08 : 0;
      const slideZ = isHovered ? 0.085 : active ? 0.03 : 0;
      const targetRotZ = isHovered ? 0 : rotationZ;
      g.position.y = THREE.MathUtils.lerp(g.position.y, position[1] + liftY, k);
      g.position.z = THREE.MathUtils.lerp(g.position.z, position[2] + slideZ, k);
      g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, targetRotZ, k);
    }

    if (d) {
      // Slide the real grooved vinyl LP + colored center label smoothly out on hover
      const targetX = isHovered ? 0.28 : active ? 0.14 : 0;
      const targetY = isHovered ? 0.22 : active ? 0.06 : 0;
      const targetZ = isHovered ? 0.002 : 0;
      d.position.x = THREE.MathUtils.lerp(d.position.x, targetX, k);
      d.position.y = THREE.MathUtils.lerp(d.position.y, targetY, k);
      d.position.z = THREE.MathUtils.lerp(d.position.z, targetZ, k);
      if (isHovered) {
        d.rotation.y += dt * 0.65;
      }
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect();
  };

  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHoveredSleeveId(track.id);
    document.body.style.cursor = 'pointer';
  };

  const handleOut = () => {
    if (useBookStore.getState().hoveredSleeveId === track.id) {
      setHoveredSleeveId(null);
      document.body.style.cursor = 'auto';
    }
  };

  return (
    <group
      ref={grpRef}
      position={position}
      rotation={[-0.1, 0, rotationZ]}
      onClick={handleClick}
      onPointerOver={handleOver}
      onPointerOut={handleOut}
    >
      {/* Heavyweight matte-cardboard 12-inch LP jacket */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.76, 0.76, 0.022]} />
        <meshStandardMaterial attach="material-0" color={track.labelColor} roughness={0.84} />
        <meshStandardMaterial attach="material-1" color={track.labelColor} roughness={0.84} />
        <meshStandardMaterial attach="material-2" color={track.accentColor} roughness={0.9} />
        <meshStandardMaterial attach="material-3" color={track.labelColor} roughness={0.88} />
        <meshStandardMaterial attach="material-4" map={sleeveTex} roughness={0.76} />
        <meshStandardMaterial attach="material-5" color={track.labelColor} roughness={0.84} />
      </mesh>
      {/* Inner cream paper jacket lip peeking slightly out of the top edge */}
      <mesh position={[0, 0.376, 0]}>
        <boxGeometry args={[0.735, 0.012, 0.01]} />
        <meshStandardMaterial color="#efe8da" roughness={0.94} />
      </mesh>
      {/* Textured 12-inch vinyl LP record that smoothly slides out on hover with its center label */}
      <mesh ref={discRef} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.345, 0.345, 0.009, 48]} />
        <meshStandardMaterial attach="material-0" color="#1a1a1d" roughness={0.3} metalness={0.34} />
        <meshStandardMaterial attach="material-1" map={discTex} roughness={0.22} metalness={0.28} />
        <meshStandardMaterial attach="material-2" map={discTex} roughness={0.28} metalness={0.24} />
      </mesh>
    </group>
  );
}

/**
 * Elevated walnut & brushed-brass gallery record rack positioned directly BEHIND
 * the turntable so all colorful LP sleeves rise visibly above the plinth.
 * Sleeves are gently staggered horizontally & vertically so every jacket can be spotted & clicked.
 */
function VinylCrate({
  position,
  rotation,
  onSelectTrack,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  onSelectTrack: (id: VinylTrackMeta['id']) => void;
}) {
  const vinylTrack = useBookStore((s) => s.vinylTrack);
  const walnutTex = useMemo(() => getWalnutWoodTexture(), []);

  return (
    <group name="vinyl-crate" position={position} rotation={rotation}>
      {/* Tapered brass riser legs elevating the rack cleanly behind the turntable */}
      {[
        [-0.62, 0.115, -0.14],
        [0.62, 0.115, -0.14],
        [-0.62, 0.115, 0.14],
        [0.62, 0.115, 0.14],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} castShadow receiveShadow>
          <cylinderGeometry args={[0.022, 0.016, 0.23, 14]} />
          <meshStandardMaterial color="#c4a062" metalness={0.86} roughness={0.26} />
        </mesh>
      ))}

      {/* Solid walnut base tray */}
      <RoundedBox args={[1.42, 0.048, 0.44]} radius={0.008} position={[0, 0.248, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={walnutTex} roughness={0.54} />
      </RoundedBox>
      {/* Chamfered walnut side cheeks */}
      <RoundedBox args={[0.036, 0.3, 0.42]} radius={0.006} position={[-0.692, 0.39, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={walnutTex} roughness={0.54} />
      </RoundedBox>
      <RoundedBox args={[0.036, 0.3, 0.42]} radius={0.006} position={[0.692, 0.39, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={walnutTex} roughness={0.54} />
      </RoundedBox>
      {/* Brushed brass retaining rail with turned end finials */}
      <mesh position={[0, 0.365, 0.215]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 1.38, 14]} />
        <meshStandardMaterial color="#c9a566" metalness={0.88} roughness={0.24} />
      </mesh>
      <mesh position={[-0.695, 0.365, 0.215]}>
        <sphereGeometry args={[0.02, 12, 12]} />
        <meshStandardMaterial color="#c9a566" metalness={0.9} roughness={0.22} />
      </mesh>
      <mesh position={[0.695, 0.365, 0.215]}>
        <sphereGeometry args={[0.02, 12, 12]} />
        <meshStandardMaterial color="#c9a566" metalness={0.9} roughness={0.22} />
      </mesh>
      {/* Tall rear walnut backstop */}
      <RoundedBox args={[1.36, 0.48, 0.028]} radius={0.005} position={[0, 0.48, -0.205]} castShadow receiveShadow>
        <meshStandardMaterial map={walnutTex} roughness={0.56} />
      </RoundedBox>

      {/* Fanned / staggered interactive vinyl sleeves so multiple jackets peek clearly */}
      {VINYL_TRACKS.map((track, idx) => {
        const count = VINYL_TRACKS.length;
        const norm = (idx / (count - 1)) - 0.5; // -0.5 .. +0.5
        const isActive = vinylTrack === track.id;
        // Front sleeves sit slightly lower-left, rear sleeves peek higher-right (fits all 12 discs cleanly!)
        const frac = count > 1 ? idx / (count - 1) : 0;
        const x = -0.28 + frac * 0.56;
        const y = 0.66 + frac * 0.14;
        const z = 0.16 - frac * 0.31;
        const rotZ = -norm * 0.075;
        return (
          <VinylSleeve
            key={track.id}
            track={track}
            position={[x, y, z]}
            rotationZ={rotZ}
            active={isActive}
            onSelect={() => onSelectTrack(track.id)}
          />
        );
      })}
    </group>
  );
}

function VinylTurntable({
  position,
  rotation,
  swapPulseRef,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  swapPulseRef: React.MutableRefObject<number>;
}) {
  const platterRef = useRef<THREE.Group>(null);
  const discRef = useRef<THREE.Mesh>(null);
  const armRef = useRef<THREE.Group>(null);

  const vinylPlaying = useBookStore((s) => s.vinylPlaying);
  const vinylTrack = useBookStore((s) => s.vinylTrack);
  const hoveredVinyl = useBookStore((s) => s.hoveredVinyl);
  const reducedMotion = useBookStore((s) => s.settings.reducedMotion);
  const toggleVinyl = useBookStore((s) => s.toggleVinyl);
  const setHoveredVinyl = useBookStore((s) => s.setHoveredVinyl);

  const activeTrackMeta =
    VINYL_TRACKS.find((t) => t.id === vinylTrack) ?? VINYL_TRACKS[0];

  const walnutTex = useMemo(() => getWalnutWoodTexture(), []);
  const plateTex = useMemo(() => getTurntablePlateTexture(), []);
  const strobeTex = useMemo(() => getStrobeRimTexture(), []);
  const vinylTex = useMemo(
    () =>
      getVinylRecordTexture(
        activeTrackMeta.id,
        activeTrackMeta.labelColor,
        activeTrackMeta.accentColor,
        activeTrackMeta.title
      ),
    [activeTrackMeta]
  );

  // Authentic curved S-shaped brushed-aluminum tonearm tube geometry
  const sArmGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.006, 0.0),
      new THREE.Vector3(0.016, 0.007, 0.16),
      new THREE.Vector3(-0.026, 0.005, 0.34),
      new THREE.Vector3(-0.012, -0.002, 0.53),
    ]);
    return new THREE.TubeGeometry(curve, 28, 0.0095, 12, false);
  }, []);

  // Twin braided RCA audio cables exiting neatly behind plinth toward back wall
  const rcaCableGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.28, 0.08, -0.53),
      new THREE.Vector3(-0.26, 0.04, -0.68),
      new THREE.Vector3(-0.18, 0.012, -0.84),
      new THREE.Vector3(-0.05, 0.012, -1.04),
    ]);
    return new THREE.TubeGeometry(curve, 18, 0.009, 8, false);
  }, []);

  useEffect(
    () => () => {
      sArmGeo.dispose();
      rcaCableGeo.dispose();
    },
    [sArmGeo, rcaCableGeo]
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (swapPulseRef.current > 0) {
      swapPulseRef.current = Math.max(0, swapPulseRef.current - dt * 2.4);
    }
    if (discRef.current) {
      discRef.current.position.y = 0.025 + Math.sin(swapPulseRef.current * Math.PI) * 0.24;
    }

    if (platterRef.current && vinylPlaying && !reducedMotion) {
      platterRef.current.rotation.y -= dt * 1.42;
    }
    if (armRef.current) {
      const targetRotY = vinylPlaying && swapPulseRef.current < 0.25 ? -0.34 : 0.09;
      const targetRotX = vinylPlaying && swapPulseRef.current < 0.25 ? 0.032 : -0.02;
      armRef.current.rotation.y = THREE.MathUtils.lerp(
        armRef.current.rotation.y,
        targetRotY,
        1 - Math.exp(-6.5 * dt)
      );
      armRef.current.rotation.x = THREE.MathUtils.lerp(
        armRef.current.rotation.x,
        targetRotX,
        1 - Math.exp(-7 * dt)
      );
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    toggleVinyl();
  };

  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHoveredVinyl(true);
    document.body.style.cursor = 'pointer';
  };

  const handleOut = () => {
    if (hoveredVinyl) {
      setHoveredVinyl(false);
      document.body.style.cursor = 'auto';
    }
  };

  const feetPositions: Array<[number, number, number]> = [
    [-0.6, 0.024, -0.44],
    [0.6, 0.024, -0.44],
    [-0.6, 0.024, 0.44],
    [0.6, 0.024, 0.44],
  ];

  const deckScrews: Array<[number, number]> = [
    [-0.64, -0.45],
    [0.64, -0.45],
    [-0.64, 0.45],
    [0.64, 0.45],
  ];

  return (
    <group
      name="vinyl-turntable"
      position={position}
      rotation={rotation}
      onClick={handleClick}
      onPointerOver={handleOver}
      onPointerOut={handleOut}
    >
      {/* Machined brass isolation feet with knurled collars & rubber damping rings */}
      {feetPositions.map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.056, 0.068, 0.032, 24]} />
            <meshStandardMaterial color="#b9975f" metalness={0.88} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.018, 0]}>
            <cylinderGeometry args={[0.062, 0.062, 0.01, 24]} />
            <meshStandardMaterial color="#2b2c30" metalness={0.75} roughness={0.34} />
          </mesh>
          <mesh position={[0, -0.02, 0]}>
            <cylinderGeometry args={[0.064, 0.064, 0.012, 24]} />
            <meshStandardMaterial color="#1f1f22" roughness={0.94} />
          </mesh>
        </group>
      ))}

      {/* Solid oiled American walnut plinth */}
      <RoundedBox
        args={[1.48, 0.162, 1.08]}
        radius={0.018}
        smoothness={4}
        position={[0, 0.125, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={walnutTex} roughness={0.5} metalness={0.06} />
      </RoundedBox>

      {/* Recessed lower brushed-brass reveal trim strip */}
      <mesh position={[0, 0.088, 0.542]}>
        <boxGeometry args={[1.38, 0.012, 0.008]} />
        <meshStandardMaterial color="#c4a062" metalness={0.88} roughness={0.24} />
      </mesh>
      {/* Canvas-textured ATELIER AUDIO brass front nameplate */}
      <mesh position={[-0.44, 0.146, 0.543]}>
        <boxGeometry args={[0.26, 0.048, 0.006]} />
        <meshStandardMaterial attach="material-0" color="#b69154" metalness={0.88} roughness={0.26} />
        <meshStandardMaterial attach="material-1" color="#b69154" metalness={0.88} roughness={0.26} />
        <meshStandardMaterial attach="material-2" color="#b69154" metalness={0.88} roughness={0.26} />
        <meshStandardMaterial attach="material-3" color="#b69154" metalness={0.88} roughness={0.26} />
        <meshStandardMaterial attach="material-4" map={plateTex} metalness={0.72} roughness={0.28} />
        <meshStandardMaterial attach="material-5" color="#b69154" metalness={0.88} roughness={0.26} />
      </mesh>

      {/* Brushed dark anodized aluminum top deck plate */}
      <RoundedBox
        args={[1.38, 0.02, 0.99]}
        radius={0.008}
        smoothness={3}
        position={[0, 0.208, 0]}
        receiveShadow
      >
        <meshStandardMaterial color="#2a2b2f" roughness={0.34} metalness={0.76} />
      </RoundedBox>

      {/* 4 machined corner hex deck screws */}
      {deckScrews.map(([sx, sz], i) => (
        <mesh key={i} position={[sx, 0.219, sz]}>
          <cylinderGeometry args={[0.013, 0.013, 0.006, 6]} />
          <meshStandardMaterial color="#c4a062" metalness={0.9} roughness={0.22} />
        </mesh>
      ))}

      {/* Rotating brushed-aluminum strobe platter & micro-grooved 12-inch vinyl LP */}
      <group ref={platterRef} position={[-0.14, 0.226, 0.01]}>
        {/* Aluminum platter body with real strobe-dot side texture */}
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.438, 0.448, 0.04, 64]} />
          <meshStandardMaterial attach="material-0" map={strobeTex} metalness={0.82} roughness={0.28} />
          <meshStandardMaterial attach="material-1" color="#212226" roughness={0.88} metalness={0.08} />
          <meshStandardMaterial attach="material-2" color="#b9bcc1" metalness={0.86} roughness={0.26} />
        </mesh>
        {/* Inner beveled machined aluminum rim (flat in XZ plane) */}
        <mesh position={[0, 0.021, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.422, 0.006, 8, 64]} />
          <meshStandardMaterial color="#d4d6da" metalness={0.9} roughness={0.2} />
        </mesh>

        {/* Removable / swappable vinyl LP record */}
        <mesh ref={discRef} position={[0, 0.025, 0]} receiveShadow>
          <cylinderGeometry args={[0.415, 0.415, 0.012, 64]} />
          <meshStandardMaterial attach="material-0" color="#18181b" roughness={0.28} metalness={0.34} />
          <meshStandardMaterial attach="material-1" map={vinylTex} roughness={0.2} metalness={0.3} />
          <meshStandardMaterial attach="material-2" color="#151517" roughness={0.42} />
        </mesh>

        {/* Knurled machined brass record stabilizer weight / puck */}
        <mesh position={[0, 0.048, 0]} castShadow>
          <cylinderGeometry args={[0.044, 0.056, 0.036, 28]} />
          <meshStandardMaterial color="#c4a062" metalness={0.92} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.068, 0]}>
          <cylinderGeometry args={[0.034, 0.042, 0.01, 24]} />
          <meshStandardMaterial color="#2a2b2f" metalness={0.76} roughness={0.34} />
        </mesh>
        {/* Center chrome spindle pin */}
        <mesh position={[0, 0.082, 0]}>
          <cylinderGeometry args={[0.009, 0.009, 0.032, 14]} />
          <meshStandardMaterial color="#eef0f2" metalness={0.96} roughness={0.1} />
        </mesh>
      </group>

      {/* Dual-axis tonearm gimbal pedestal & articulated S-shaped brushed-aluminum arm */}
      <group position={[0.46, 0.22, -0.28]}>
        {/* Pedestal mounting ring with vertical height scale collar */}
        <mesh castShadow>
          <cylinderGeometry args={[0.1, 0.118, 0.048, 28]} />
          <meshStandardMaterial color="#38393e" metalness={0.78} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.025, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.098, 0.005, 8, 28]} />
          <meshStandardMaterial color="#c4a062" metalness={0.88} roughness={0.24} />
        </mesh>
        {/* Anti-skate miniature knurled dial */}
        <mesh position={[0.115, 0.016, 0.06]}>
          <cylinderGeometry args={[0.024, 0.024, 0.024, 18]} />
          <meshStandardMaterial color="#c4a062" metalness={0.88} roughness={0.26} />
        </mesh>
        {/* Cueing lift lever arm */}
        <mesh position={[-0.085, 0.028, 0.11]} rotation={[0.3, 0, -0.4]}>
          <boxGeometry args={[0.014, 0.056, 0.012]} />
          <meshStandardMaterial color="#cfd2d7" metalness={0.9} roughness={0.22} />
        </mesh>

        {/* Pivoting tonearm assembly */}
        <group ref={armRef} position={[0, 0.076, 0]}>
          {/* Gimbal ring housing */}
          <mesh castShadow>
            <cylinderGeometry args={[0.054, 0.054, 0.066, 24]} />
            <meshStandardMaterial color="#cfd2d7" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Pivot top bearing cap */}
          <mesh position={[0, 0.036, 0]}>
            <cylinderGeometry args={[0.026, 0.028, 0.01, 16]} />
            <meshStandardMaterial color="#2a2b2f" metalness={0.74} roughness={0.32} />
          </mesh>
          {/* Calibrated rear counterweight + gold dial band */}
          <mesh position={[0, 0, -0.122]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.04, 0.076, 24]} />
            <meshStandardMaterial color="#73767d" metalness={0.86} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0, -0.092]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.041, 0.041, 0.01, 24]} />
            <meshStandardMaterial color="#c4a062" metalness={0.9} roughness={0.22} />
          </mesh>
          {/* S-shaped brushed-aluminum tube arm */}
          <mesh geometry={sArmGeo} castShadow>
            <meshStandardMaterial color="#dfe2e6" metalness={0.94} roughness={0.16} />
          </mesh>
          {/* Angled cartridge headshell + finger lift lever + gold cartridge */}
          <group position={[-0.016, -0.004, 0.55]} rotation={[0, -0.26, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.048, 0.022, 0.102]} />
              <meshStandardMaterial color="#202124" roughness={0.34} metalness={0.58} />
            </mesh>
            {/* Tiny metallic finger lift tab */}
            <mesh position={[0.036, 0.004, 0.022]} rotation={[0, 0.4, 0.25]}>
              <boxGeometry args={[0.03, 0.005, 0.012]} />
              <meshStandardMaterial color="#d8dbe0" metalness={0.92} roughness={0.18} />
            </mesh>
            {/* Gold cartridge body & diamond stylus tip */}
            <mesh position={[0, -0.018, 0.025]}>
              <boxGeometry args={[0.028, 0.016, 0.04]} />
              <meshStandardMaterial color="#d4ab62" metalness={0.92} roughness={0.22} />
            </mesh>
            <mesh position={[0, -0.028, 0.038]}>
              <coneGeometry args={[0.004, 0.014, 8]} />
              <meshStandardMaterial color="#e8eaed" metalness={0.96} roughness={0.12} />
            </mesh>
          </group>
        </group>

        {/* Arm rest cradle */}
        <mesh position={[0.042, 0.034, 0.24]}>
          <boxGeometry args={[0.026, 0.072, 0.028]} />
          <meshStandardMaterial color="#38393e" roughness={0.44} metalness={0.58} />
        </mesh>
      </group>

      {/* Recessed vertical pitch tempo fader slider */}
      <group position={[0.58, 0.219, 0.12]}>
        <mesh>
          <boxGeometry args={[0.056, 0.006, 0.28]} />
          <meshStandardMaterial color="#1d1e21" roughness={0.5} metalness={0.65} />
        </mesh>
        <mesh position={[0, 0.01, -0.02]} castShadow>
          <boxGeometry args={[0.042, 0.016, 0.038]} />
          <meshStandardMaterial color="#cfd2d7" metalness={0.9} roughness={0.22} />
        </mesh>
      </group>

      {/* Knurled brass rotary speed / power dial with tiny white indicator */}
      <group position={[0.42, 0.232, 0.36]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.05, 0.056, 0.036, 28]} />
          <meshStandardMaterial color="#c4a062" metalness={0.9} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.019, -0.026]}>
          <boxGeometry args={[0.006, 0.004, 0.026]} />
          <meshStandardMaterial color="#231c12" roughness={0.5} />
        </mesh>
      </group>

      {/* Tactile 33/45 RPM selector start/stop button */}
      <mesh position={[0.42, 0.222, 0.2]}>
        <boxGeometry args={[0.082, 0.022, 0.052]} />
        <meshStandardMaterial
          color={hoveredVinyl ? '#e2c07d' : '#c8cacf'}
          metalness={0.86}
          roughness={0.24}
        />
      </mesh>

      {/* Warm amber strobe prism tower aimed at platter strobe dots */}
      <group position={[0.28, 0.228, 0.37]}>
        <mesh>
          <cylinderGeometry args={[0.018, 0.022, 0.03, 16]} />
          <meshStandardMaterial color="#36373c" metalness={0.82} roughness={0.3} />
        </mesh>
        <mesh position={[-0.006, 0.016, -0.006]}>
          <sphereGeometry args={[0.012, 12, 12]} />
          <meshStandardMaterial
            color={vinylPlaying ? '#ffc26e' : '#4a4640'}
            emissive={vinylPlaying ? '#ff9830' : '#000000'}
            emissiveIntensity={vinylPlaying ? 3.1 : 0}
            roughness={0.2}
          />
        </mesh>
      </group>
      {vinylPlaying && (
        <pointLight
          position={[0.22, 0.3, 0.32]}
          intensity={0.85}
          distance={1.8}
          decay={2}
          color="#ffb866"
        />
      )}

      {/* Braided rear RCA audio cable gently exiting toward wall */}
      <mesh geometry={rcaCableGeo}>
        <meshStandardMaterial color="#262523" roughness={0.86} metalness={0.12} />
      </mesh>
    </group>
  );
}

/** Vintage illuminated walnut & brass analog VU meter reacting live to turntable audio */
function AnalogVuMeter({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  const needleRef = useRef<THREE.Group>(null);
  const smoothedRef = useRef(0);
  const vinylPlaying = useBookStore((s) => s.vinylPlaying);

  const walnutTex = useMemo(() => getWalnutWoodTexture(), []);
  const meterTex = useMemo(() => getVuMeterTexture(), []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const rawLevel = getVinylAudioLevel(vinylPlaying, clock.getElapsedTime());
    smoothedRef.current = THREE.MathUtils.lerp(
      smoothedRef.current,
      rawLevel,
      1 - Math.exp(-10 * dt)
    );
    if (needleRef.current) {
      // Sweep needle smoothly from left (-0.68 rad) to right (+0.62 rad)
      needleRef.current.rotation.z = THREE.MathUtils.lerp(0.66, -0.62, smoothedRef.current);
    }
  });

  return (
    <group name="analog-vu-meter" position={position} rotation={rotation}>
      {/* Tiny brass isolation feet */}
      {[
        [-0.14, 0.012, -0.09],
        [0.14, 0.012, -0.09],
        [-0.14, 0.012, 0.09],
        [0.14, 0.012, 0.09],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]}>
          <cylinderGeometry args={[0.02, 0.022, 0.024, 14]} />
          <meshStandardMaterial color="#b9965d" metalness={0.86} roughness={0.28} />
        </mesh>
      ))}
      {/* Walnut housing */}
      <RoundedBox args={[0.38, 0.25, 0.24]} radius={0.016} position={[0, 0.148, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={walnutTex} roughness={0.5} />
      </RoundedBox>
      {/* Brushed brass front bezel */}
      <mesh position={[0, 0.156, 0.121]}>
        <boxGeometry args={[0.32, 0.185, 0.008]} />
        <meshStandardMaterial color="#c4a062" metalness={0.88} roughness={0.24} />
      </mesh>
      {/* Backlit VU scale face */}
      <mesh position={[0, 0.156, 0.126]}>
        <planeGeometry args={[0.285, 0.152]} />
        <meshStandardMaterial
          map={meterTex}
          emissive={vinylPlaying ? '#ffcf7d' : '#000000'}
          emissiveMap={meterTex}
          emissiveIntensity={vinylPlaying ? 0.65 : 0}
          roughness={0.35}
        />
      </mesh>
      {/* Swinging dark metallic indicator needle */}
      <group ref={needleRef} position={[0, 0.088, 0.13]} rotation={[0, 0, 0.66]}>
        <mesh position={[0, 0.068, 0]}>
          <boxGeometry args={[0.004, 0.136, 0.003]} />
          <meshStandardMaterial color="#211811" roughness={0.4} metalness={0.3} />
        </mesh>
      </group>
      {/* Tiny needle pivot cap */}
      <mesh position={[0, 0.09, 0.131]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.014, 0.014, 0.006, 12]} />
        <meshStandardMaterial color="#2c251e" metalness={0.75} roughness={0.3} />
      </mesh>
      {/* Subtle warm status LED */}
      <mesh position={[0.13, 0.062, 0.124]}>
        <sphereGeometry args={[0.008, 10, 10]} />
        <meshStandardMaterial
          color={vinylPlaying ? '#ffbe66' : '#3a342c'}
          emissive={vinylPlaying ? '#ff9d38' : '#000000'}
          emissiveIntensity={vinylPlaying ? 2.4 : 0}
        />
      </mesh>
    </group>
  );
}

/** Parabolic flying LP vinyl record animation from clicked sleeve onto turntable spindle */
function FlyingVinylDisc({
  trackId,
  flightKey,
}: {
  trackId: VinylTrackMeta['id'] | null;
  flightKey: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const progressRef = useRef(1);
  const lastKeyRef = useRef(0);

  const track = VINYL_TRACKS.find((t) => t.id === trackId) ?? VINYL_TRACKS[0];
  const discTex = useMemo(
    () =>
      getVinylRecordTexture(track.id, track.labelColor, track.accentColor, track.title),
    [track]
  );

  useFrame((_, delta) => {
    const m = meshRef.current;
    if (!m) return;
    if (flightKey !== lastKeyRef.current && flightKey > 0) {
      lastKeyRef.current = flightKey;
      progressRef.current = 0;
    }
    if (progressRef.current >= 1) {
      m.visible = false;
      return;
    }
    const dt = Math.min(delta, 0.05);
    progressRef.current = Math.min(1, progressRef.current + dt * 1.9);
    const t = progressRef.current;
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    // Start in the elevated record rack behind the turntable, land squarely on platter spindle
    const x = THREE.MathUtils.lerp(2.44, 2.16, ease);
    const z = THREE.MathUtils.lerp(-0.02, 1.05, ease);
    const y = THREE.MathUtils.lerp(0.84, 0.27, ease) + Math.sin(t * Math.PI) * 0.42;

    m.visible = true;
    m.position.set(x, y, z);
    // Rotate smoothly from upright sleeve orientation to flat horizontal platter orientation
    m.rotation.set(THREE.MathUtils.lerp(Math.PI / 2 - 0.1, 0, ease), t * Math.PI * 1.5, 0);
  });

  return (
    <mesh ref={meshRef} visible={false} castShadow>
      <cylinderGeometry args={[0.405, 0.405, 0.011, 48]} />
      <meshStandardMaterial attach="material-0" color="#18181b" roughness={0.28} metalness={0.34} />
      <meshStandardMaterial attach="material-1" map={discTex} roughness={0.22} metalness={0.28} />
      <meshStandardMaterial attach="material-2" map={discTex} roughness={0.28} metalness={0.24} />
    </mesh>
  );
}

/** Detailed mid-century matte-brass architectural desk lamp (click to switch on/off) */
function BrassDeskLamp({ isEvening, lightingMood }: { isEvening: boolean; lightingMood: string }) {
  const lampOn = useBookStore((s) => s.lampOn);
  const toggleLamp = useBookStore((s) => s.toggleLamp);
  const soundEnabled = useBookStore((s) => s.settings.soundEnabled);
  const [hovered, setHovered] = useState(false);

  const cordGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, 0.014, -0.14),
      new THREE.Vector3(-0.32, 0.008, -0.34),
      new THREE.Vector3(-0.46, 0.008, -0.62),
      new THREE.Vector3(-0.56, 0.008, -0.92),
    ]);
    return new THREE.TubeGeometry(curve, 18, 0.0085, 8, false);
  }, []);

  useEffect(() => () => cordGeo.dispose(), [cordGeo]);

  const activeBulbIntensity = !lampOn
    ? 0
    : isEvening
      ? 3.6
      : lightingMood === 'warm'
        ? 1.5
        : 0.45;
  const activeLightIntensity = !lampOn
    ? 0
    : isEvening
      ? 8.4
      : lightingMood === 'warm'
        ? 3.1
        : 0.9;

  return (
    <group
      name="desk-lamp"
      position={[-2.52, 0, 0.56]}
      rotation={[0, 0.36, 0]}
      scale={[0.92, 0.92, 0.92]}
      onClick={(e) => {
        e.stopPropagation();
        playPinClickSound(soundEnabled);
        toggleLamp();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Braided dark-linen cord leading toward rear edge */}
      <mesh geometry={cordGeo}>
        <meshStandardMaterial color="#2d2926" roughness={0.92} />
      </mesh>

      {/* Dark rubber felt base pad */}
      <mesh position={[0, 0.005, 0]} receiveShadow>
        <cylinderGeometry args={[0.246, 0.248, 0.01, 32]} />
        <meshStandardMaterial color="#201e1c" roughness={0.96} />
      </mesh>
      {/* Weighted stepped cast-brass base */}
      <mesh position={[0, 0.026, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.21, 0.24, 0.042, 36]} />
        <meshStandardMaterial color="#b9965d" metalness={0.84} roughness={0.26} />
      </mesh>
      <mesh position={[0, 0.056, 0]} castShadow>
        <cylinderGeometry args={[0.135, 0.175, 0.02, 32]} />
        <meshStandardMaterial color="#c4a168" metalness={0.86} roughness={0.24} />
      </mesh>
      {/* Knurled rotary dimmer knob & tactile brass toggle switch */}
      <mesh position={[0.1, 0.072, 0.075]}>
        <cylinderGeometry args={[0.022, 0.025, 0.022, 16]} />
        <meshStandardMaterial
          color={hovered ? '#e2c07d' : '#c9a76a'}
          metalness={0.88}
          roughness={0.24}
        />
      </mesh>
      <mesh position={[-0.08, 0.07, 0.09]} rotation={[lampOn ? -0.3 : 0.3, 0, 0]}>
        <cylinderGeometry args={[0.01, 0.012, 0.028, 12]} />
        <meshStandardMaterial color="#2a2926" roughness={0.42} metalness={0.4} />
      </mesh>

      {/* Twin-strut articulated lower arm with subtle tension spring rod */}
      <mesh position={[-0.04, 0.5, 0.022]} rotation={[0, 0, 0.14]} castShadow>
        <cylinderGeometry args={[0.013, 0.015, 0.94, 14]} />
        <meshStandardMaterial color="#b9965d" metalness={0.84} roughness={0.26} />
      </mesh>
      <mesh position={[-0.04, 0.5, -0.022]} rotation={[0, 0, 0.14]} castShadow>
        <cylinderGeometry args={[0.013, 0.015, 0.94, 14]} />
        <meshStandardMaterial color="#b9965d" metalness={0.84} roughness={0.26} />
      </mesh>
      {/* Crossbar tension spring sleeve */}
      <mesh position={[-0.01, 0.34, 0]} rotation={[0, 0, 0.14]}>
        <cylinderGeometry args={[0.018, 0.018, 0.24, 12]} />
        <meshStandardMaterial color="#3c3934" metalness={0.78} roughness={0.34} />
      </mesh>

      {/* Elbow hinge knuckle with knurled brass side wingnut */}
      <mesh position={[-0.1, 0.955, 0]}>
        <cylinderGeometry args={[0.032, 0.032, 0.084, 16]} />
        <meshStandardMaterial color="#c9a76a" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh position={[-0.1, 0.955, 0.048]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.016, 0.016, 0.02, 12]} />
        <meshStandardMaterial color="#2a2926" roughness={0.44} metalness={0.5} />
      </mesh>

      {/* Upper articulated arm */}
      <mesh position={[0.16, 1.12, 0]} rotation={[0, 0, -0.92]} castShadow>
        <cylinderGeometry args={[0.016, 0.018, 0.64, 16]} />
        <meshStandardMaterial color="#b9965d" metalness={0.84} roughness={0.26} />
      </mesh>

      {/* Upper swivel knuckle */}
      <mesh position={[0.42, 1.29, 0]}>
        <sphereGeometry args={[0.03, 16, 16]} />
        <meshStandardMaterial color="#c9a76a" metalness={0.88} roughness={0.22} />
      </mesh>

      {/* Flared architectural dome shade & glowing Edison bulb */}
      <group position={[0.45, 1.18, 0]} rotation={[0, 0, 0.34]}>
        {/* Brass socket neck + perforated cooling collar */}
        <mesh position={[0, 0.145, 0]} castShadow>
          <cylinderGeometry args={[0.042, 0.058, 0.068, 24]} />
          <meshStandardMaterial color="#b9965d" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.11, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.06, 0.008, 8, 24]} />
          <meshStandardMaterial color="#38342e" metalness={0.72} roughness={0.36} />
        </mesh>
        {/* Outer architectural dome shade */}
        <mesh castShadow>
          <coneGeometry args={[0.25, 0.28, 36, 1, true]} />
          <meshStandardMaterial
            color={isEvening ? '#2e2a25' : '#f4efe5'}
            roughness={0.54}
            metalness={0.14}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Rolled brass shade rim ring */}
        <mesh position={[0, -0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.25, 0.007, 10, 36]} />
          <meshStandardMaterial color="#c4a062" metalness={0.88} roughness={0.24} />
        </mesh>
        {/* Glowing frosted Edison bulb */}
        <mesh position={[0, -0.055, 0]}>
          <sphereGeometry args={[0.058, 18, 18]} />
          <meshStandardMaterial
            color={lampOn ? '#fff4d6' : '#d8d4cc'}
            emissive={isEvening ? '#ffb963' : '#ffe1a8'}
            emissiveIntensity={activeBulbIntensity}
            roughness={0.18}
          />
        </mesh>
        {activeLightIntensity > 0 && (
          <pointLight
            position={[0, -0.18, 0]}
            intensity={activeLightIntensity}
            distance={8.6}
            decay={1.75}
            color={isEvening ? '#ffcb86' : '#ffe3b3'}
          />
        )}
      </group>
    </group>
  );
}

export function Desk() {
  const lightingMood = useBookStore((s) => s.settings.lightingMood);
  const setVinylTrack = useBookStore((s) => s.setVinylTrack);
  const soundEnabled = useBookStore((s) => s.settings.soundEnabled);
  const isEvening = lightingMood === 'evening';

  const swapPulseRef = useRef(0);
  const [flightState, setFlightState] = useState<{
    trackId: VinylTrackMeta['id'] | null;
    key: number;
  }>({ trackId: null, key: 0 });

  const handleSelectTrack = (trackId: VinylTrackMeta['id']) => {
    playRecordSwapSound(soundEnabled);
    swapPulseRef.current = 1.0;
    setFlightState((prev) => ({ trackId, key: prev.key + 1 }));
    setVinylTrack(trackId, true);
  };

  const deskWidth = 7.6;
  const deskDepth = 3.2;
  const deskThickness = 0.125;
  const deskCenterZ = 1.24;

  const { oakMap, oakBump, deskMatTex } = useMemo(() => {
    const tex = getLightOakTexture().clone();
    tex.needsUpdate = true;
    tex.repeat.set(1.15, 1);

    const bump = getLightOakBumpTexture().clone();
    bump.needsUpdate = true;
    bump.repeat.set(1.15, 1);

    return {
      oakMap: tex,
      oakBump: bump,
      deskMatTex: getDeskMatTexture(),
    };
  }, []);

  const legPositions: Array<[number, number, number, number, number]> = [
    [-3.15, -1.16, deskCenterZ - 1.15, 0.06, -0.05],
    [3.15, -1.16, deskCenterZ - 1.15, 0.06, 0.05],
    [-3.15, -1.16, deskCenterZ + 1.15, -0.06, -0.05],
    [3.15, -1.16, deskCenterZ + 1.15, -0.06, 0.05],
  ];

  return (
    <group name="desk">
      {/* Main oak desktop — top surface sits cleanly at y = 0.0 */}
      <RoundedBox
        args={[deskWidth, deskThickness, deskDepth]}
        radius={0.018}
        smoothness={4}
        position={[0, -deskThickness / 2, deskCenterZ]}
        receiveShadow
        castShadow
      >
        <meshStandardMaterial
          map={oakMap}
          bumpMap={oakBump}
          bumpScale={0.009}
          roughness={0.68}
          metalness={0.02}
          color={isEvening ? '#d4b898' : '#ffffff'}
        />
      </RoundedBox>

      {/* Tactile stitched wool-felt / linen reading blotter mat centered cleanly inside desktop */}
      <RoundedBox
        args={[2.76, 0.01, 1.74]}
        radius={0.005}
        smoothness={2}
        position={[0, 0.003, 0.72]}
        receiveShadow
      >
        <meshStandardMaterial
          map={deskMatTex}
          color={isEvening ? '#a79e92' : '#ebe4d8'}
          roughness={0.95}
          metalness={0}
        />
      </RoundedBox>

      {/* Recessed apron frame with subtle twin chamfered drawer fronts & brass pulls */}
      <mesh
        position={[0, -deskThickness - 0.08, deskCenterZ]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[deskWidth - 0.9, 0.16, deskDepth - 0.68]} />
        <meshStandardMaterial color="#b99c78" roughness={0.84} metalness={0.02} />
      </mesh>
      {[-1.25, 1.25].map((dx, i) => (
        <group key={i} position={[dx, -deskThickness - 0.08, deskCenterZ + deskDepth / 2 - 0.33]}>
          <RoundedBox args={[1.9, 0.11, 0.02]} radius={0.004}>
            <meshStandardMaterial map={oakMap} roughness={0.72} />
          </RoundedBox>
          <mesh position={[0, 0.006, 0.016]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, 0.24, 10]} />
            <meshStandardMaterial color="#c4a062" metalness={0.88} roughness={0.26} />
          </mesh>
        </group>
      ))}

      {/* Tapered Scandinavian oak legs */}
      {legPositions.map(([x, y, z, rotX, rotZ], i) => (
        <mesh
          key={i}
          position={[x, y, z]}
          rotation={[rotX, 0, rotZ]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[0.075, 0.048, 2.2, 20]} />
          <meshStandardMaterial map={oakMap} roughness={0.74} metalness={0.02} />
        </mesh>
      ))}

      {/* Left: Unobstructed detailed mid-century brass architectural desk lamp */}
      <BrassDeskLamp isEvening={isEvening} lightingMood={lightingMood} />

      {/* Right Front: Hyper-detailed audiophile vinyl record player */}
      <VinylTurntable
        position={[2.3, 0, 1.04]}
        rotation={[0, -0.22, 0]}
        swapPulseRef={swapPulseRef}
      />

      {/* Right Side: Illuminated vintage brass analog VU meter reacting to vinyl audio */}
      <AnalogVuMeter position={[3.26, 0, 1.08]} rotation={[0, -0.34, 0]} />

      {/* Right Rear (directly BEHIND the vinyl turntable): Elevated staggered record sleeve rack */}
      <VinylCrate
        position={[2.44, 0, -0.05]}
        rotation={[0, -0.14, 0]}
        onSelectTrack={handleSelectTrack}
      />

      {/* Parabolic flying LP disc soaring from sleeve onto platter spindle */}
      <FlyingVinylDisc trackId={flightState.trackId} flightKey={flightState.key} />
    </group>
  );
}
