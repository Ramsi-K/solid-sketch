/**
 * Three.js viewer for a surfaced mesh (R12.2): solid or wireframe, orbit, camera presets, reset,
 * and an optional shared camera pose so two views can move together.
 * The mesh is shown exactly as built; the viewer never changes positions or indices.
 */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Mesh } from '../reconstruction/mesh';
import type { Size } from '../reconstruction/convention';

export type CameraPreset = 'front' | 'left' | 'top' | 'iso' | 'reset';
export type ShadeMode = 'solid' | 'wireframe';

export interface CameraRequest {
  readonly preset: CameraPreset;
  /** Changes on every click so the same preset can be requested again. */
  readonly nonce: number;
}

export interface Pose {
  readonly position: readonly [number, number, number];
  readonly target: readonly [number, number, number];
}

/** Camera directions. Left side = camera at +X. Top is nudged off the pole. Iso is the (1, 1, 1) direction. */
const DIRECTIONS: Record<CameraPreset, readonly [number, number, number]> = {
  front: [0, 0, 1],
  left: [1, 0, 0],
  top: [0, 1, 0.001],
  iso: [1, 1, 1],
  reset: [0.65, 0.5, 0.85],
};

interface Stage {
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  group: THREE.Group;
  radius: number;
}

export function MeshView({
  mesh,
  size,
  mode,
  request,
  resetKey,
  pose,
  onPose,
  label,
}: {
  mesh: Mesh;
  size: Size;
  mode: ShadeMode;
  request: CameraRequest;
  /** Changes when a different example is shown; the camera returns to the starting angle. */
  resetKey: string;
  pose?: Pose | null;
  onPose?: (pose: Pose) => void;
  /** Accessible name of the canvas. */
  label: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const onPoseRef = useRef(onPose);
  onPoseRef.current = onPose;
  const applyingRef = useRef(false);

  useEffect(() => {
    const host = hostRef.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f1ea);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8888aa, 1.3));
    // The key light rides with the camera so every side stays readable while orbiting.
    const key = new THREE.DirectionalLight(0xffffff, 1.9);
    key.position.set(1, 1.6, 2);
    camera.add(key);
    scene.add(camera);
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
      renderer.setSize(host.clientWidth, host.clientHeight, false);
      const oldAspect = camera.aspect;
      camera.aspect = host.clientWidth / Math.max(host.clientHeight, 1);
      const stage = stageRef.current;
      if (stage && oldAspect !== camera.aspect) {
        const offset = camera.position.clone().sub(controls.target);
        offset.multiplyScalar(fitDistance(stage.radius, camera.aspect) / fitDistance(stage.radius, oldAspect));
        camera.position.copy(controls.target).add(offset);
      }
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();
    let raf = 0;
    const loop = () => {
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();
    stageRef.current = { renderer, camera, controls, group, radius: 1 };
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.removeEventListener('change', onChange);
      controls.dispose();
      clearGroup(group);
      renderer.dispose();
      host.removeChild(renderer.domElement);
      stageRef.current = null;
    };
  }, []);

  // Rebuild the scene objects when the mesh, the size or the shading mode changes. The camera stays.
  useEffect(() => {
    const s = stageRef.current;
    if (!s) return;
    clearGroup(s.group);
    if (mesh.triangleCount > 0) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
      geom.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
      if (mode === 'solid') {
        const mat = new THREE.MeshStandardMaterial({ color: 0x86b6c6, roughness: 0.75, metalness: 0, flatShading: true });
        s.group.add(new THREE.Mesh(geom, mat));
      } else {
        const lines = new THREE.WireframeGeometry(geom);
        geom.dispose();
        s.group.add(new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: 0x24566a })));
      }
    }
    // Axis arrows from the -X, -Y, -Z corner, drawn on top. Red +X, green +Y, blue +Z.
    const corner = new THREE.Vector3(-size.W / 2, -size.H / 2, -size.D / 2);
    const len = Math.max(size.W, size.H, size.D) * 0.4;
    const axes: ReadonlyArray<readonly [readonly [number, number, number], number]> = [
      [[1, 0, 0], 0xd62828],
      [[0, 1, 0], 0x2a9d2a],
      [[0, 0, 1], 0x1d4ed8],
    ];
    for (const [dir, color] of axes) {
      const a = new THREE.ArrowHelper(new THREE.Vector3(...dir), corner, len, color, len * 0.18, len * 0.1);
      a.renderOrder = 10;
      for (const part of [a.line, a.cone]) (part.material as THREE.Material).depthTest = false;
      s.group.add(a);
    }
    const box = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(size.W, size.H, size.D)),
      new THREE.LineBasicMaterial({ color: 0xb4ae9f }),
    );
    s.group.add(box);
    s.radius = Math.max(size.W, size.H, size.D) * 0.5 * Math.sqrt(3);
  }, [mesh, size, mode]);

  useEffect(() => {
    const s = stageRef.current;
    if (s) applyPreset(s, 'reset');
  }, [resetKey]);

  useEffect(() => {
    const s = stageRef.current;
    if (s) applyPreset(s, request.preset);
  }, [request]);

  useEffect(() => {
    const s = stageRef.current;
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

  return <div className="voxel-host" ref={hostRef} role="img" aria-label={label} data-testid="mesh-view" />;
}

function applyPreset(s: Stage, preset: CameraPreset) {
  const d = new THREE.Vector3(...DIRECTIONS[preset]).normalize();
  const distance = fitDistance(s.radius, s.camera.aspect);
  s.camera.position.copy(d.multiplyScalar(distance));
  s.camera.near = Math.max(0.0001, distance / 10000);
  s.camera.far = Math.max(100, distance + s.radius * 10);
  s.camera.updateProjectionMatrix();
  s.controls.target.set(0, 0, 0);
  s.camera.lookAt(0, 0, 0);
  s.controls.update();
}

function fitDistance(radius: number, aspect: number) {
  const halfVertical = THREE.MathUtils.degToRad(35 / 2);
  const halfHorizontal = Math.atan(Math.tan(halfVertical) * Math.max(aspect, 0.01));
  return radius * 1.1 / Math.sin(Math.min(halfVertical, halfHorizontal));
}

function clearGroup(group: THREE.Group) {
  while (group.children.length) {
    const child = group.children.pop()!;
    child.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Line) {
        o.geometry.dispose();
        const m = o.material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m.dispose();
      }
    });
  }
}
