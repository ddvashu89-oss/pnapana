'use client';

import { useEffect, useRef } from 'react';
import type { MotionValue } from 'framer-motion';

type Props = {
  progress: MotionValue<number>;
  reducedMotion: boolean;
  className?: string;
};

/** A small, self-contained WebGL sculpture. It renders only while in view. */
export default function PlantScene3D({ progress, reducedMotion, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let cleanup = () => {};

    async function setup() {
      const THREE = await import('three');
      if (cancelled || !canvas) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
      } catch {
        canvas.style.display = 'none';
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
      camera.position.set(0, 1.35, 8.4);
      camera.lookAt(0, 1.35, 0);
      scene.add(new THREE.AmbientLight(0xffffff, 1.55));
      const key = new THREE.DirectionalLight(0xffe9d6, 2.35);
      key.position.set(-3, 7, 6);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x96dd8e, 2.1);
      rim.position.set(3, 4, -4);
      scene.add(rim);

      const plant = new THREE.Group();
      scene.add(plant);
      const terracotta = new THREE.MeshPhysicalMaterial({ color: 0xb85e3d, metalness: 0.12, roughness: 0.52, clearcoat: 0.2 });
      const innerPot = new THREE.MeshStandardMaterial({ color: 0x4c2419, roughness: 1 });
      const soil = new THREE.MeshStandardMaterial({ color: 0x251b17, roughness: 1 });
      const stemMaterial = new THREE.MeshStandardMaterial({ color: 0x4b8b40, roughness: 0.48 });
      const veinMaterial = new THREE.MeshStandardMaterial({ color: 0x5a8b52, roughness: 0.55 });
      const leafMaterials = [
        new THREE.MeshPhysicalMaterial({ color: 0x174d35, roughness: 0.3, metalness: 0.06, side: THREE.DoubleSide, clearcoat: 0.28 }),
        new THREE.MeshPhysicalMaterial({ color: 0x2d7044, roughness: 0.34, metalness: 0.04, side: THREE.DoubleSide, clearcoat: 0.24 }),
        new THREE.MeshPhysicalMaterial({ color: 0x123c2e, roughness: 0.31, metalness: 0.08, side: THREE.DoubleSide, clearcoat: 0.3 }),
      ];
      const potProfile = [
        new THREE.Vector2(0.58, 0), new THREE.Vector2(0.7, 0.07),
        new THREE.Vector2(0.86, 1.0), new THREE.Vector2(0.93, 1.08),
        new THREE.Vector2(0.94, 1.19), new THREE.Vector2(0.77, 1.19),
        new THREE.Vector2(0.74, 1.07),
      ];
      plant.add(new THREE.Mesh(new THREE.LatheGeometry(potProfile, 48), terracotta));
      const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.055, 12, 48), terracotta);
      rimMesh.rotation.x = Math.PI / 2;
      rimMesh.position.y = 1.13;
      plant.add(rimMesh);
      const inside = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.05, 48), innerPot);
      inside.position.y = 1.13;
      plant.add(inside);
      const dirt = new THREE.Mesh(new THREE.CylinderGeometry(0.73, 0.73, 0.055, 48), soil);
      dirt.position.y = 1.17;
      plant.add(dirt);

      function leafGeometry(length: number, width: number) {
        const positions: number[] = [];
        const indices: number[] = [];
        const rows = 14;
        const cols = 8;
        for (let i = 0; i <= rows; i++) {
          const t = i / rows;
          const halfWidth = width * Math.pow(Math.sin(Math.PI * t), 0.82);
          for (let j = 0; j <= cols; j++) {
            const s = j / cols * 2 - 1;
            positions.push(s * halfWidth, t * length, 0.2 * Math.sin(Math.PI * t) * (1 - s * s) + 0.09 * t);
          }
        }
        for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
          const a = i * (cols + 1) + j;
          const b = a + cols + 1;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        return geometry;
      }

      const leaves = [
        { x: -0.23, y: 2.05, z: 0.1, a: 48, ry: -0.28, l: 1.38, w: 0.52, c: 0 },
        { x: 0.28, y: 1.98, z: 0.08, a: -46, ry: 0.34, l: 1.5, w: 0.56, c: 1 },
        { x: -0.12, y: 2.45, z: -0.16, a: 22, ry: -0.85, l: 1.45, w: 0.49, c: 2 },
        { x: 0.18, y: 2.52, z: -0.12, a: -20, ry: 0.75, l: 1.48, w: 0.52, c: 0 },
        { x: -0.35, y: 1.7, z: 0.27, a: 72, ry: -0.1, l: 1.1, w: 0.44, c: 1 },
        { x: 0.36, y: 1.76, z: 0.28, a: -70, ry: 0.2, l: 1.16, w: 0.46, c: 2 },
        { x: 0, y: 2.85, z: 0.05, a: 4, ry: 0.15, l: 1.43, w: 0.5, c: 1 },
      ];
      leaves.forEach((leaf, index) => {
        const start = new THREE.Vector3(index % 2 ? 0.12 : -0.12, 1.18, 0);
        const end = new THREE.Vector3(leaf.x, leaf.y, leaf.z);
        const stemCurve = new THREE.CatmullRomCurve3([start, new THREE.Vector3(leaf.x * 0.45, 1.55, leaf.z * 0.4), end]);
        plant.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 20, 0.032, 7, false), stemMaterial));
        const leafGroup = new THREE.Group();
        leafGroup.position.copy(end);
        leafGroup.rotation.set(-0.15, leaf.ry, leaf.a * Math.PI / 180);
        const blade = new THREE.Mesh(leafGeometry(leaf.l, leaf.w), leafMaterials[leaf.c]);
        leafGroup.add(blade);
        const vein = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.014, leaf.l * 0.87, 6), veinMaterial);
        vein.position.set(0, leaf.l * 0.48, 0.11);
        leafGroup.add(vein);
        plant.add(leafGroup);
      });

      const holder = canvas.parentElement;
      if (!holder) return;
      const resize = () => {
        const width = holder.clientWidth;
        const height = holder.clientHeight;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };
      const observer = new ResizeObserver(resize);
      observer.observe(holder);
      resize();
      let visible = true;
      const visibility = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? false; });
      visibility.observe(holder);
      let frame = 0;
      const clock = new THREE.Clock();
      const animate = () => {
        if (cancelled) return;
        frame = requestAnimationFrame(animate);
        if (!visible || document.hidden) return;
        const p = reducedMotion ? 0 : progress.get();
        const t = clock.getElapsedTime();
        plant.rotation.y = -0.34 + p * Math.PI * 1.55;
        plant.rotation.z = Math.sin(p * Math.PI * 1.5) * 0.08;
        plant.position.x = p < 0.52 ? 1.28 * (1 - p / 0.52) : -(p - 0.52) * 2.2;
        plant.position.y = -1.78 + (reducedMotion ? 0 : Math.sin(t * 0.75) * 0.045) + Math.sin(p * Math.PI) * 0.12;
        plant.scale.setScalar(0.78 + Math.sin(p * Math.PI) * 0.12);
        renderer.render(scene, camera);
      };
      animate();
      cleanup = () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        visibility.disconnect();
        scene.traverse(object => {
          if (object instanceof THREE.Mesh) object.geometry.dispose();
        });
        [terracotta, innerPot, soil, stemMaterial, veinMaterial, ...leafMaterials].forEach(material => material.dispose());
        renderer.dispose();
      };
    }

    setup();
    return () => { cancelled = true; cleanup(); };
  }, [progress, reducedMotion]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
