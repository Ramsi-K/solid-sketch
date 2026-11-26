import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { voxelCenter } from '../reconstruction/convention';
import type { HullResult } from '../reconstruction/hull';

export type CameraPreset = 'front' | 'left' | 'top' | 'iso';

export interface CameraRequest {
  readonly preset: CameraPreset;
  /** Changes on every click so the same preset can be requested again (reset). */
  readonly nonce: number;
}

/** Camera positions as unit directions. Left side = camera at +X. Top is nudged to avoid the pole. */
const DIRECTIONS: Record<CameraPreset, readonly [number, number, number]> = {
  front: [0, 0, 1],
  left: [1, 0, 0],
  top: [0, 1, 0.001],
  iso: [0.65, 0.5, 0.85],
};

/** A camera pose, shared between linked views. */
export interface Pose {
  readonly position: readonly [number, number, number];
  readonly target: readonly [number, number, number];
}

export function VoxelView({
  result,
  request,
  resetKey,
  pose,
  onPose,
}: {
  result: HullResult;
  request: CameraRequest;
  /** Changes when a different example is shown; the camera returns to the starting angle. */
  resetKey: string;
  /** When given, the camera follows this pose (used to link two views). */
  pose?: Pose | null;
  /** Called when the user moves this camera. */
  onPose?: (pose: Pose) => void;
}) {
  const onPoseRef = useRef(onPose);
  onPoseRef.current = onPose;
  const applyingRef = useRef(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    group: THREE.Group;
    radius: number;
  } | null>(null);

  // One renderer for the lifetime of the component.
  useEffect(() => {
    const host = hostRef.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f1ea);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8888aa, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(2, 3, 4);
    scene.add(sun);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    const group = new THREE.Group();
    scene.add(group);
    const onChange = () => {
      if (applyingRef.current) return;
      onPoseRef.current?.({
        position: camera.position.toArray() as [number, number, number],
        target: controls.target.toArray() as [number, number, number],
      });
    };
    controls.addEventListener('change', onChange);

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    let raf = 0;
    const loop = () => {
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();
    stateRef.current = { renderer, scene, camera, controls, group, radius: 1 };

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.removeEventListener('change', onChange);
      controls.dispose();
      clearGroup(group);
      renderer.dispose();
      host.removeChild(renderer.domElement);
      stateRef.current = null;
    };
  }, []);

  // Rebuild the voxels when the result changes.
  useEffect(() => {
    const s = stateRef.current;
    if (!s) return;
    const { group } = s;
    clearGroup(group);
    const { dims, size, occupancy, count } = result;
    const geom = new THREE.BoxGeometry(size.W / dims.nx, size.H / dims.ny, size.D / dims.nz);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
    const mesh = new THREE.InstancedMesh(geom, mat, Math.max(count, 1));
    const m4 = new THREE.Matrix4();
    const color = new THREE.Color();
    let n = 0;
    for (let k = 0; k < dims.nz; k++)
      for (let j = 0; j < dims.ny; j++)
        for (let i = 0; i < dims.nx; i++) {
          if (occupancy[(j * dims.nz + k) * dims.nx + i] !== 1) continue;
          const [x, y, z] = voxelCenter(i, j, k, dims, size);
          m4.setPosition(x, y, z);
          mesh.setMatrixAt(n, m4);
          // Low to high: deep blue to light teal, so height reads at a glance.
          color.setHSL(0.58 - 0.08 * (j / Math.max(dims.ny - 1, 1)), 0.45, 0.35 + 0.3 * (j / Math.max(dims.ny - 1, 1)));
          mesh.setColorAt(n, color);
          n++;
        }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);

    // Axis arrows from the box's -X, -Y, -Z corner. Red +X, green +Y, blue +Z.
    const corner = new THREE.Vector3(-size.W / 2, -size.H / 2, -size.D / 2);
    const len = Math.max(size.W, size.H, size.D) * 0.45;
    const arrow = (dir: [number, number, number], c: number) =>
      new THREE.ArrowHelper(new THREE.Vector3(...dir), corner, len, c, len * 0.18, len * 0.1);
    const arrows = [arrow([1, 0, 0], 0xd62828), arrow([0, 1, 0], 0x2a9d2a), arrow([0, 0, 1], 0x1d4ed8)];
    // Draw the arrows on top of the voxels so they stay visible from every side.
    for (const a of arrows) {
      a.renderOrder = 10;
      for (const part of [a.line, a.cone]) (part.material as THREE.Material).depthTest = false;
    }
    group.add(...arrows);
    // Box outline of the volume.
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(size.W, size.H, size.D)),
      new THREE.LineBasicMaterial({ color: 0x9a9486 }),
    );
    group.add(edges);

    s.radius = Math.max(size.W, size.H, size.D) * 0.5 * Math.sqrt(3);
  }, [result]);

  // Go back to the starting angle only when the example changes. Rebuilding the voxels for the
  // same example (for example while moving the exponent slider) keeps the camera where it is.
  useEffect(() => {
    const s = stateRef.current;
    if (s) applyPreset(s, 'iso');
  }, [resetKey]);

  // Camera presets and reset.
  useEffect(() => {
    const s = stateRef.current;
    if (s) applyPreset(s, request.preset);
  }, [request]);

  // Follow a shared pose, without echoing it back.
  useEffect(() => {
    const s = stateRef.current;
    if (!s || !pose) return;
    const same =
      s.camera.position.distanceToSquared(new THREE.Vector3(...pose.position)) < 1e-12 &&
      s.controls.target.distanceToSquared(new THREE.Vector3(...pose.target)) < 1e-12;
    if (same) return;
    applyingRef.current = true;
    s.camera.position.set(...pose.position);
    s.controls.target.set(...pose.target);
    s.camera.lookAt(...pose.target);
    s.controls.update();
    applyingRef.current = false;
  }, [pose]);

  return <div className="voxel-host" ref={hostRef} data-testid="voxel-view" />;
}

function applyPreset(
  s: { camera: THREE.PerspectiveCamera; controls: OrbitControls; radius: number },
  preset: CameraPreset,
) {
  const d = new THREE.Vector3(...DIRECTIONS[preset]).normalize();
  const dist = s.radius * 3.2;
  s.camera.position.copy(d.multiplyScalar(dist));
  s.controls.target.set(0, 0, 0);
  s.camera.lookAt(0, 0, 0);
  s.controls.update();
}

/** Remove everything from the group and free its GPU resources. */
function clearGroup(group: THREE.Group) {
  while (group.children.length) {
    const child = group.children.pop()!;
    child.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o instanceof THREE.Mesh || o instanceof THREE.Line) {
        o.geometry.dispose();
        const m = o.material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m.dispose();
      }
    });
  }
}
