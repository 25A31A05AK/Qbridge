import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { Line, OrbitControls } from '@react-three/drei';
import { type QubitBlochState } from '../../engine/types';

function BlochScene({ bloch }: { bloch: QubitBlochState }) {
  // Map quantum (x, y, z) -> Three.js (x, z_up=y_three, y_depth=z_three):
  // Let +Z (|0>) be Three.js +Y (up), +X (|+>) be +X (right), +Y (|+i>) be +Z (toward viewer)
  const tip: [number, number, number] = useMemo(
    () => [bloch.x, bloch.z, bloch.y],
    [bloch.x, bloch.y, bloch.z],
  );

  const circlePoints = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i <= 48; i += 1) {
      const t = (i / 48) * Math.PI * 2;
      pts.push([Math.cos(t), 0, Math.sin(t)]);
    }
    return pts;
  }, []);

  const meridianXY = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i <= 48; i += 1) {
      const t = (i / 48) * Math.PI * 2;
      pts.push([Math.cos(t), Math.sin(t), 0]);
    }
    return pts;
  }, []);

  const purityRadius = Math.max(0.08, bloch.length);
  const vectorColor = bloch.isEntangled ? '#F59E0B' : '#00D2FF';

  return (
    <>
      <ambientLight intensity={0.85} />
      <pointLight position={[3, 3, 3]} intensity={1.2} />

      {/* Outer unit Bloch sphere wireframe */}
      <mesh>
        <sphereGeometry args={[1, 24, 16]} />
        <meshBasicMaterial color="#818CF8" wireframe transparent opacity={0.18} />
      </mesh>

      {/* Shrinking purity shell when qubit is entangled */}
      {bloch.isEntangled && (
        <mesh>
          <sphereGeometry args={[purityRadius, 18, 12]} />
          <meshBasicMaterial color="#F59E0B" transparent opacity={0.16} wireframe />
        </mesh>
      )}

      {/* Equator and prime meridian */}
      <Line points={circlePoints} color="#ffffff" opacity={0.22} transparent lineWidth={1} />
      <Line points={meridianXY} color="#ffffff" opacity={0.14} transparent lineWidth={1} />

      {/* Principal axes */}
      <Line points={[[-1.15, 0, 0], [1.15, 0, 0]]} color="#71717A" lineWidth={1} />
      <Line points={[[0, -1.15, 0], [0, 1.15, 0]]} color="#71717A" lineWidth={1} />
      <Line points={[[0, 0, -1.15], [0, 0, 1.15]]} color="#71717A" lineWidth={1} />

      {/* State vector */}
      <Line points={[[0, 0, 0], tip]} color={vectorColor} lineWidth={3} />
      <mesh position={tip}>
        <sphereGeometry args={[0.07, 14, 14]} />
        <meshStandardMaterial color={vectorColor} emissive={vectorColor} emissiveIntensity={0.6} />
      </mesh>

      <OrbitControls enableZoom={false} enablePan={false} autoRotate={false} />
    </>
  );
}

export default function BlochCanvas3D({ bloch }: { bloch: QubitBlochState }) {
  return (
    <Canvas camera={{ position: [2.2, 1.5, 2.4], fov: 38 }} dpr={[1, 1.5]}>
      <BlochScene bloch={bloch} />
    </Canvas>
  );
}
