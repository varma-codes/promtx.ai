"use client";

import * as React from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import type * as THREE from "three";

function NeuralCoreMesh() {
  const outerRef = React.useRef<THREE.Mesh>(null);
  const innerRef = React.useRef<THREE.Mesh>(null);

  useFrame((_state, delta) => {
    if (outerRef.current) {
      outerRef.current.rotation.y += delta * 0.25;
      outerRef.current.rotation.x += delta * 0.1;
    }
    if (innerRef.current) {
      innerRef.current.rotation.y -= delta * 0.35;
    }
  });

  return (
    <Float speed={1.5} rotationIntensity={0.35} floatIntensity={0.5}>
      <group>
        <mesh ref={outerRef}>
          <icosahedronGeometry args={[1.55, 1]} />
          <meshStandardMaterial
            color="#d4d4d4"
            emissive="#a3a3a3"
            emissiveIntensity={0.15}
            wireframe
          />
        </mesh>
        <mesh ref={innerRef}>
          <octahedronGeometry args={[0.92, 0]} />
          <meshStandardMaterial
            color="#ff0000"
            emissive="#990000"
            emissiveIntensity={0.25}
            roughness={0.35}
            metalness={0.4}
          />
        </mesh>
      </group>
    </Float>
  );
}

export function AICoreCanvas() {
  return (
    <Canvas camera={{ position: [0, 0, 4.4], fov: 45 }} dpr={[1, 1.5]}>
      <ambientLight intensity={1.1} />
      <pointLight position={[4, 4, 4]} intensity={1.5} color="#ffffff" />
      <pointLight position={[-4, -3, -2]} intensity={0.8} color="#ff0000" />
      <NeuralCoreMesh />
    </Canvas>
  );
}
