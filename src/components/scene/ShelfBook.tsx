import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useBookStore } from '../../store/useBookStore';
import type { Book } from '../../types/book';
import {
  createCoverTexture,
  createSpineTexture,
  getPageEdgeTexture,
  loadImageCorsSafe,
} from '../../utils/textures';

interface ShelfBookProps {
  book: Book;
}

export function ShelfBook({ book }: ShelfBookProps) {
  const groupRef = useRef<THREE.Group>(null);
  const activeBookId = useBookStore((s) => s.activeBookId);
  const hoveredBookId = useBookStore((s) => s.hoveredBookId);
  const phase = useBookStore((s) => s.phase);
  const setHoveredBookId = useBookStore((s) => s.setHoveredBookId);
  const openBook = useBookStore((s) => s.openBook);

  const isActive = activeBookId === book.id;
  const isHovered = hoveredBookId === book.id && phase === 'shelf';

  const [loadedCoverImg, setLoadedCoverImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!book.coverImageUrl) {
      setLoadedCoverImg(null);
      return;
    }
    loadImageCorsSafe(book.coverImageUrl).then((img) => {
      if (!cancelled) setLoadedCoverImg(img);
    });
    return () => {
      cancelled = true;
    };
  }, [book.coverImageUrl]);

  const spineTex = useMemo(
    () => createSpineTexture(book),
    [book.id, book.title, book.author, book.spineColor, book.textColor, book.accentColor, book.thickness, book.year]
  );

  const coverTex = useMemo(
    () => createCoverTexture(book, loadedCoverImg),
    [book.id, book.title, book.author, book.subtitle, book.spineColor, book.textColor, book.accentColor, loadedCoverImg]
  );

  const pageEdgeTex = useMemo(() => getPageEdgeTexture(), []);

  useEffect(() => {
    return () => {
      spineTex.dispose();
    };
  }, [spineTex]);

  useEffect(() => {
    return () => {
      coverTex.dispose();
    };
  }, [coverTex]);

  // Smooth hover pull-out slide (z + 0.085) and tiny tilt lift
  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (!grp) return;
    const dt = Math.min(delta, 0.05);
    const targetZ = book.slotPosition[2] + (isHovered ? 0.09 : 0);
    const targetRotX = isHovered ? 0.02 : 0;
    grp.position.z = THREE.MathUtils.lerp(grp.position.z, targetZ, 1 - Math.exp(-12 * dt));
    grp.rotation.x = THREE.MathUtils.lerp(grp.rotation.x, targetRotX, 1 - Math.exp(-12 * dt));
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (phase !== 'shelf') return;
    setHoveredBookId(book.id);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    if (hoveredBookId === book.id) {
      setHoveredBookId(null);
      document.body.style.cursor = 'auto';
    }
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (phase !== 'shelf') return;
    document.body.style.cursor = 'auto';
    openBook(book.id);
  };

  // Hardcover board geometry relative to book center
  const boardThickness = 0.016;
  const overhangY = 0.022;
  const overhangZ = 0.018;
  const pageBlockWidth = Math.max(0.06, book.thickness - boardThickness * 2);
  const pageBlockHeight = book.height - overhangY * 2;
  const pageBlockDepth = book.depth - overhangZ * 2;

  return (
    <group
      ref={groupRef}
      position={[book.slotPosition[0], book.slotPosition[1], book.slotPosition[2]]}
      visible={!isActive}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {/* Back cover board (-X) */}
      <mesh
        position={[-book.thickness / 2 + boardThickness / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[boardThickness, book.height, book.depth]} />
        <meshStandardMaterial
          color={book.spineColor}
          roughness={0.82}
          metalness={0.04}
        />
      </mesh>

      {/* Front cover board (+X) */}
      <mesh
        position={[book.thickness / 2 - boardThickness / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[boardThickness, book.height, book.depth]} />
        <meshStandardMaterial
          attach="material-0"
          map={coverTex}
          roughness={0.74}
          metalness={0.04}
        />
        <meshStandardMaterial attach="material-1" color="#e8e0d2" roughness={0.9} />
        <meshStandardMaterial attach="material-2" color={book.spineColor} roughness={0.82} />
        <meshStandardMaterial attach="material-3" color={book.spineColor} roughness={0.82} />
        <meshStandardMaterial attach="material-4" color={book.spineColor} roughness={0.82} />
        <meshStandardMaterial attach="material-5" color={book.spineColor} roughness={0.82} />
      </mesh>

      {/* Cream page block */}
      <mesh position={[0, 0, -overhangZ * 0.45]} castShadow receiveShadow>
        <boxGeometry args={[pageBlockWidth, pageBlockHeight, pageBlockDepth]} />
        <meshStandardMaterial
          map={pageEdgeTex}
          color="#f8f3e9"
          roughness={0.92}
          metalness={0}
        />
      </mesh>

      {/* Spine panel facing viewer (+Z) */}
      <mesh position={[0, 0, book.depth / 2]} castShadow receiveShadow>
        <boxGeometry args={[book.thickness, book.height, 0.018]} />
        <meshStandardMaterial attach="material-0" color={book.spineColor} roughness={0.8} />
        <meshStandardMaterial attach="material-1" color={book.spineColor} roughness={0.8} />
        <meshStandardMaterial attach="material-2" color={book.spineColor} roughness={0.8} />
        <meshStandardMaterial attach="material-3" color={book.spineColor} roughness={0.8} />
        <meshStandardMaterial
          attach="material-4"
          map={spineTex}
          roughness={0.76}
          metalness={0.05}
        />
        <meshStandardMaterial attach="material-5" color={book.spineColor} roughness={0.8} />
      </mesh>
    </group>
  );
}
