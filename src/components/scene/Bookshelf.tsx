import { useMemo } from 'react';
import * as THREE from 'three';
import { useBookStore } from '../../store/useBookStore';
import { SHELF_CONFIG } from '../../utils/pagination';
import {
  getLightOakBumpTexture,
  getLightOakTexture,
  getStonewareTexture,
} from '../../utils/textures';
import { DigitalShelfClock } from './DigitalShelfClock';

function OrganicBranch({
  rotation,
  scale = 1,
}: {
  rotation: [number, number, number];
  scale?: number;
}) {
  return (
    <group rotation={rotation} scale={scale}>
      {/* Tapered slender wooden stem */}
      <mesh position={[0, 0.16, 0]}>
        <cylinderGeometry args={[0.0035, 0.0065, 0.34, 7]} />
        <meshStandardMaterial color="#75664f" roughness={0.92} />
      </mesh>
      {/* Sculpted angled olive/eucalyptus leaf blades */}
      {[
        [0.036, 0.13, 0.012, 0.35, -0.78, 0.048, 0.02],
        [-0.034, 0.18, -0.012, -0.32, 0.82, 0.056, 0.023],
        [0.04, 0.23, -0.01, 0.28, -0.68, 0.058, 0.024],
        [-0.03, 0.28, 0.014, -0.26, 0.64, 0.052, 0.021],
        [0.018, 0.33, 0.0, 0.18, -0.32, 0.046, 0.019],
      ].map(([x, y, z, rx, rz, sx, sy], i) => (
        <mesh
          key={i}
          position={[x, y, z]}
          rotation={[rx, i * 0.55, rz]}
          castShadow
        >
          <boxGeometry args={[sx, 0.004, sy]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? '#6d7e5c' : '#80916d'}
            roughness={0.86}
          />
        </mesh>
      ))}
    </group>
  );
}

export function Bookshelf() {
  const { width, depth, plankThickness, sideThickness, tiersY } = SHELF_CONFIG;
  const books = useBookStore((s) => s.books);
  const activeBay = useBookStore((s) => s.activeBay);

  const upperBookendX = useMemo(() => {
    const upperBooks = books.filter(
      (b) => (b.bayIndex ?? 0) === activeBay && b.shelfIndex === 0
    );
    if (upperBooks.length === 0) return null;
    const rightmostEdge = upperBooks.reduce(
      (max, b) => Math.max(max, b.slotPosition[0] + b.thickness / 2),
      -Infinity
    );
    return rightmostEdge + 0.082;
  }, [books, activeBay]);

  const lowerBookendX = useMemo(() => {
    const lowerBooks = books.filter(
      (b) => (b.bayIndex ?? 0) === activeBay && b.shelfIndex === 1
    );
    if (lowerBooks.length === 0) return null;
    const leftmostEdge = lowerBooks.reduce(
      (min, b) => Math.min(min, b.slotPosition[0] - b.thickness / 2),
      Infinity
    );
    return leftmostEdge - 0.082;
  }, [books, activeBay]);

  const { oakMapLong, oakMapSide, oakBump, stonewareTex } = useMemo(() => {
    const base = getLightOakTexture();
    const bump = getLightOakBumpTexture();

    const longTex = base.clone();
    longTex.needsUpdate = true;
    longTex.repeat.set(1.3, 1);

    const sideTex = base.clone();
    sideTex.needsUpdate = true;
    sideTex.rotation = Math.PI / 2;
    sideTex.center.set(0.5, 0.5);
    sideTex.repeat.set(1, 1);

    const bumpTex = bump.clone();
    bumpTex.needsUpdate = true;
    bumpTex.repeat.set(1.3, 1);

    return {
      oakMapLong: longTex,
      oakMapSide: sideTex,
      oakBump: bumpTex,
      stonewareTex: getStonewareTexture(),
    };
  }, []);

  const upperTopY = tiersY[0];
  const lowerTopY = tiersY[1];
  const shelfBackZ = -0.34;
  const shelfCenterZ = shelfBackZ + depth / 2;
  const topCapY = upperTopY + 1.06;
  const bottomY = lowerTopY - plankThickness;
  const sideHeight = topCapY - bottomY;
  const sideCenterY = bottomY + sideHeight / 2;

  const brassPositions: Array<[number, number, number]> = [
    [-width / 2 + sideThickness + 0.015, upperTopY - plankThickness - 0.012, shelfCenterZ + 0.22],
    [width / 2 - sideThickness - 0.015, upperTopY - plankThickness - 0.012, shelfCenterZ + 0.22],
    [-width / 2 + sideThickness + 0.015, upperTopY - plankThickness - 0.012, shelfCenterZ - 0.22],
    [width / 2 - sideThickness - 0.015, upperTopY - plankThickness - 0.012, shelfCenterZ - 0.22],
  ];

  return (
    <group name="bookshelf">
      {/* Upper shelf plank */}
      <mesh position={[0, upperTopY - plankThickness / 2, shelfCenterZ]} castShadow receiveShadow>
        <boxGeometry args={[width, plankThickness, depth]} />
        <meshStandardMaterial
          map={oakMapLong}
          bumpMap={oakBump}
          bumpScale={0.007}
          roughness={0.76}
          metalness={0.02}
        />
      </mesh>

      {/* Lower shelf plank */}
      <mesh position={[0, lowerTopY - plankThickness / 2, shelfCenterZ]} castShadow receiveShadow>
        <boxGeometry args={[width, plankThickness, depth]} />
        <meshStandardMaterial
          map={oakMapLong}
          bumpMap={oakBump}
          bumpScale={0.007}
          roughness={0.76}
          metalness={0.02}
        />
      </mesh>

      {/* Top crowning cap */}
      <mesh position={[0, topCapY - plankThickness / 2, shelfCenterZ]} castShadow receiveShadow>
        <boxGeometry args={[width, plankThickness, depth]} />
        <meshStandardMaterial
          map={oakMapLong}
          bumpMap={oakBump}
          bumpScale={0.007}
          roughness={0.76}
          metalness={0.02}
        />
      </mesh>

      {/* Left vertical oak side cheek */}
      <mesh
        position={[-width / 2 + sideThickness / 2, sideCenterY, shelfCenterZ]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[sideThickness, sideHeight, depth]} />
        <meshStandardMaterial
          map={oakMapSide}
          bumpMap={oakBump}
          bumpScale={0.006}
          roughness={0.78}
          metalness={0.02}
        />
      </mesh>

      {/* Right vertical oak side cheek */}
      <mesh
        position={[width / 2 - sideThickness / 2, sideCenterY, shelfCenterZ]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[sideThickness, sideHeight, depth]} />
        <meshStandardMaterial
          map={oakMapSide}
          bumpMap={oakBump}
          bumpScale={0.006}
          roughness={0.78}
          metalness={0.02}
        />
      </mesh>

      {/* Architectural mounting cleat under lower shelf */}
      <mesh
        position={[0, bottomY - 0.032, shelfBackZ + 0.035]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[width - sideThickness * 2.4, 0.064, 0.05]} />
        <meshStandardMaterial color="#bfa37f" roughness={0.86} />
      </mesh>

      {/* Matte brass shelf support pins */}
      {brassPositions.map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]}>
          <cylinderGeometry args={[0.011, 0.011, 0.024, 10]} />
          <meshStandardMaterial color="#bfa06c" metalness={0.82} roughness={0.32} />
        </mesh>
      ))}

      {/* Subtle recessed walnut joinery dowel caps along outer cheeks */}
      {[upperTopY - plankThickness / 2, lowerTopY - plankThickness / 2, topCapY - plankThickness / 2].map(
        (dy, idx) => (
          <group key={idx}>
            <mesh position={[-width / 2 - 0.001, dy, shelfCenterZ - 0.18]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.012, 0.012, 0.006, 12]} />
              <meshStandardMaterial color="#6e5037" roughness={0.78} />
            </mesh>
            <mesh position={[-width / 2 - 0.001, dy, shelfCenterZ + 0.18]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.012, 0.012, 0.006, 12]} />
              <meshStandardMaterial color="#6e5037" roughness={0.78} />
            </mesh>
          </group>
        )
      )}

      {/* Minimalist L-shaped matte-brass bookend snug against the last upper-shelf book */}
      {upperBookendX !== null && (
        <group position={[upperBookendX, upperTopY, shelfCenterZ + 0.04]}>
          <mesh position={[0, 0.006, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.012, 0.24]} />
            <meshStandardMaterial color="#c09d63" metalness={0.86} roughness={0.28} />
          </mesh>
          <mesh position={[-0.072, 0.145, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.016, 0.28, 0.24]} />
            <meshStandardMaterial color="#c09d63" metalness={0.86} roughness={0.28} />
          </mesh>
          {/* Subtle brass lip accent */}
          <mesh position={[-0.06, 0.014, 0.115]}>
            <boxGeometry args={[0.02, 0.014, 0.014]} />
            <meshStandardMaterial color="#d4b378" metalness={0.9} roughness={0.22} />
          </mesh>
        </group>
      )}

      {/* Artisanal speckled stoneware vase + organic olive/eucalyptus branches */}
      <group position={[width / 2 - 0.28, upperTopY, shelfCenterZ + 0.03]}>
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.098, 0.122, 0.44, 24]} />
          <meshStandardMaterial map={stonewareTex} roughness={0.72} metalness={0.02} />
        </mesh>
        <mesh position={[0, 0.46, 0]} castShadow>
          <cylinderGeometry args={[0.048, 0.088, 0.1, 24]} />
          <meshStandardMaterial map={stonewareTex} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.51, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.048, 0.007, 8, 22]} />
          <meshStandardMaterial color="#d2c3ad" roughness={0.68} />
        </mesh>
        <group position={[0, 0.48, 0]}>
          <OrganicBranch rotation={[0.08, 0.2, -0.18]} scale={1.1} />
          <OrganicBranch rotation={[-0.08, -0.8, 0.2]} scale={0.95} />
          <OrganicBranch rotation={[0.12, 1.8, -0.05]} scale={0.88} />
        </group>
      </group>

      {/* Low terracotta trailing plant with saucer dish on top crown (fits cleanly in frame) */}
      <group position={[-width / 2 + 0.56, topCapY, shelfCenterZ + 0.06]}>
        {/* Terracotta drip saucer */}
        <mesh position={[0, 0.014, 0]} receiveShadow>
          <cylinderGeometry args={[0.132, 0.118, 0.028, 24]} />
          <meshStandardMaterial color="#9e5f43" roughness={0.9} />
        </mesh>
        {/* Pot body */}
        <mesh position={[0, 0.102, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.114, 0.086, 0.16, 22]} />
          <meshStandardMaterial color="#b47152" roughness={0.88} />
        </mesh>
        {/* Rolled pot collar */}
        <mesh position={[0, 0.172, 0]} castShadow>
          <cylinderGeometry args={[0.124, 0.118, 0.032, 22]} />
          <meshStandardMaterial color="#a66447" roughness={0.86} />
        </mesh>
        {/* Dark potting soil */}
        <mesh position={[0, 0.18, 0]}>
          <cylinderGeometry args={[0.1, 0.1, 0.016, 18]} />
          <meshStandardMaterial color="#3c2f23" roughness={0.98} />
        </mesh>
        {/* Delicate trailing stems */}
        <mesh position={[0.11, 0.09, 0.1]} rotation={[0.35, 0, -0.35]}>
          <cylinderGeometry args={[0.004, 0.005, 0.24, 6]} />
          <meshStandardMaterial color="#4e6343" roughness={0.9} />
        </mesh>
        {/* Sculpted leaf clusters & trailing pothos leaves */}
        {[
          [-0.04, 0.23, 0.02, 0.3, 0.2, 0.35, 0.082, 0.052],
          [0.05, 0.24, -0.02, -0.25, -0.3, -0.3, 0.084, 0.054],
          [0.0, 0.26, 0.04, 0.42, 0.1, 0.12, 0.076, 0.048],
          [-0.06, 0.21, 0.08, 0.55, 0.4, 0.48, 0.072, 0.046],
          [0.08, 0.21, 0.07, 0.62, -0.45, -0.5, 0.074, 0.046],
          [0.12, 0.14, 0.13, 0.85, -0.3, -0.38, 0.064, 0.04],
          [0.14, 0.05, 0.15, 1.05, -0.15, -0.22, 0.056, 0.036],
          [0.14, -0.04, 0.16, 1.18, 0.1, -0.12, 0.048, 0.032],
        ].map(([x, y, z, rx, ry, rz, w, d], i) => (
          <mesh
            key={i}
            position={[x, y, z]}
            rotation={[rx, ry, rz]}
            castShadow
          >
            <boxGeometry args={[w, 0.006, d]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? '#556d49' : '#6a825c'}
              roughness={0.84}
            />
          </mesh>
        ))}
      </group>

      {/* Retro 8-bit Digital Clock / Stopwatch / Timer on the LEFT side of the bottom shelf */}
      <DigitalShelfClock position={[-1.52, lowerTopY, shelfCenterZ + 0.08]} />

      {/* Matching brass bookend on the left of any right-stacked bottom-shelf books */}
      {lowerBookendX !== null && (
        <group position={[lowerBookendX, lowerTopY, shelfCenterZ + 0.04]}>
          <mesh position={[0, 0.006, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.012, 0.24]} />
            <meshStandardMaterial color="#c09d63" metalness={0.86} roughness={0.28} />
          </mesh>
          <mesh position={[0.072, 0.145, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.016, 0.28, 0.24]} />
            <meshStandardMaterial color="#c09d63" metalness={0.86} roughness={0.28} />
          </mesh>
        </group>
      )}

      {/* Soft interior shadow backing */}
      <mesh position={[0, sideCenterY, shelfBackZ + 0.008]} receiveShadow>
        <planeGeometry args={[width - sideThickness * 2, sideHeight - 0.02]} />
        <shadowMaterial transparent opacity={0.14} color="#35291c" side={THREE.FrontSide} />
      </mesh>
    </group>
  );
}
