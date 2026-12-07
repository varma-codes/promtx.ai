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
            color="#22d3ee"
            emissive="#0891b2"
            emissiveIntensity={0.6}
            wireframe
          />
        </mesh>
        <mesh ref={innerRef}>
          <octahedronGeometry args={[0.92, 0]} />
          <meshStandardMaterial
            color="#8b5cf6"
            emissive="#6d28d9"
            emissiveIntensity={0.85}
            roughness={0.25}
            metalness={0.8}
          />
        </mesh>
      </group>
    </Float>
  );
}

export function AICoreCanvas() {
  return (
    <Canvas camera={{ position: [0, 0, 4.4], fov: 45 }} dpr={[1, 1.5]}>
      <ambientLight intensity={0.6} />
      <pointLight position={[4, 4, 4]} intensity={2.2} color="#38bdf8" />
      <pointLight position={[-4, -3, -2]} intensity={1.8} color="#8b5cf6" />
      <NeuralCoreMesh />
    </Canvas>
  );
}
