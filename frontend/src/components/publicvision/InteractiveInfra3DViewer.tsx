import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box,
  Compass,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { ErrorBoundary } from '../common/ErrorBoundary';
import {
  APPLE_EASE,
  APPLE_SPRING,
  LiquidSpotlightCard,
} from '../common/MotionPrimitives';

export interface Infra3DComponentMeta {
  id: string;
  name: string;
  stage: number;
  categoryLabel: string;
  description: string;
  purpose: string;
  explodeY: number;
}

export interface InteractiveInfra3DViewerProps {
  projectPublicId: string;
  projectTitle: string;
  category: string;
  status: string;
  progressPercent: number | null;
  measurementBasis?: string;
  heightClass?: string;
  compact?: boolean;
}

const STAGES = [
  { stage: 1, shortLabel: '1. Safety & Trench', title: 'Excavation & Work-Zone Safety' },
  { stage: 2, shortLabel: '2. Core Systems', title: 'Underground Conduits / Vaults' },
  { stage: 3, shortLabel: '3. Base & Drainage', title: 'Backfill, Slabs & Sub-Base' },
  { stage: 4, shortLabel: '4. Road & Walkways', title: 'Carriageway & Footpaths' },
  { stage: 5, shortLabel: '5. Finished Street', title: 'Smart Poles, Trees & Handover' },
];

export const resolveInitialStage = (status: string, progressPercent: number | null): number => {
  if (status === 'COMPLETED' || (progressPercent !== null && progressPercent >= 95)) return 5;
  if (status === 'PLANNED' || status === 'NOT_STARTED') return 1;
  if (progressPercent !== null) {
    if (progressPercent >= 75) return 4;
    if (progressPercent >= 45) return 3;
    if (progressPercent > 0) return 2;
  }
  return 2;
};

interface TaggedPart {
  mesh: THREE.Object3D;
  meta: Infra3DComponentMeta;
  baseY: number;
  stage: number;
  hideOnCompleted?: boolean;
}

const InteractiveInfra3DViewerInner: React.FC<InteractiveInfra3DViewerProps> = ({
  projectPublicId,
  projectTitle,
  category,
  status,
  progressPercent,
  measurementBasis,
  heightClass = 'h-[480px] sm:h-[540px]',
  compact = false,
}) => {
  const { resolvedTheme } = useTheme();
  const stageGroupId = useId();
  const mountRef = useRef<HTMLDivElement | null>(null);

  const initialStage = useMemo(
    () => resolveInitialStage(status, progressPercent),
    [status, progressPercent]
  );

  const [activeStage, setActiveStage] = useState<number>(initialStage);
  const [exploded, setExploded] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [cameraMode, setCameraMode] = useState<'EXTERIOR' | 'UNDERGROUND'>('EXTERIOR');
  const [selectedComponent, setSelectedComponent] = useState<Infra3DComponentMeta | null>(null);
  const [webglUnsupported, setWebglUnsupported] = useState<boolean>(false);

  // Refs synced into animation loop cleanly
  const stageRef = useRef(activeStage);
  const explodedRef = useRef(exploded);
  const autoRotateRef = useRef(autoRotate);
  const sceneControllersRef = useRef<{
    setCameraPreset: (mode: 'EXTERIOR' | 'UNDERGROUND') => void;
    resetView: () => void;
  } | null>(null);

  useEffect(() => {
    setActiveStage(resolveInitialStage(status, progressPercent));
    setSelectedComponent(null);
  }, [projectPublicId, status, progressPercent]);

  useEffect(() => {
    stageRef.current = activeStage;
  }, [activeStage]);

  useEffect(() => {
    explodedRef.current = exploded;
  }, [exploded]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveStage((prev) => (prev >= 5 ? 1 : prev + 1));
    }, 2400);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglUnsupported(true);
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const isDark = resolvedTheme === 'dark';

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 150);
    camera.position.set(11.5, 8.2, 12.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minDistance = 6.5;
    controls.maxDistance = 24;
    controls.target.set(0, 0.4, 0);

    // Lighting rig
    const hemi = new THREE.HemisphereLight(
      isDark ? 0x93c5fd : 0xffffff,
      isDark ? 0x0f172a : 0x64748b,
      isDark ? 1.15 : 1.35
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, isDark ? 1.65 : 1.9);
    sun.position.set(12, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 45;
    const d = 11;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0x3b82f6, 0.65);
    rimLight.position.set(-10, 6, -8);
    scene.add(rimLight);

    // Subtle ground grid ring
    const gridHelper = new THREE.GridHelper(22, 22, isDark ? 0x1e3a8a : 0x94a3b8, isDark ? 0x0f172a : 0xcbd5e1);
    gridHelper.position.y = -2.22;
    scene.add(gridHelper);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const taggedParts: TaggedPart[] = [];
    const clickableMeshes: THREE.Mesh[] = [];

    const registerPart = (
      obj: THREE.Object3D,
      meta: Infra3DComponentMeta,
      baseY: number,
      hideOnCompleted = false
    ) => {
      obj.position.y = baseY;
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          child.userData.componentMeta = meta;
          clickableMeshes.push(child);
        }
      });
      rootGroup.add(obj);
      taggedParts.push({
        mesh: obj,
        meta,
        baseY,
        stage: meta.stage,
        hideOnCompleted,
      });
    };

    const cat = category?.toUpperCase() || 'INFRASTRUCTURE';

    // -------- BASE SUBGRADE STRATA (Always visible) --------
    const earthGroup = new THREE.Group();
    const soilGeo = new THREE.BoxGeometry(10.4, 1.3, 6.8);
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.92 });
    const soil = new THREE.Mesh(soilGeo, soilMat);
    soil.position.y = -0.65;
    earthGroup.add(soil);

    const gravelGeo = new THREE.BoxGeometry(10.42, 0.35, 6.82);
    const gravelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
    const gravel = new THREE.Mesh(gravelGeo, gravelMat);
    gravel.position.y = 0.12;
    earthGroup.add(gravel);

    registerPart(
      earthGroup,
      {
        id: 'subgrade',
        name: 'Compacted Earth Subgrade & GSB Foundation',
        stage: 1,
        categoryLabel: 'Structural Earthwork',
        description: 'Stabilized natural soil strata topped with Granular Sub-Base aggregate drainage bedding.',
        purpose: 'Supports traffic & trench loads while preventing groundwater capillary softening.',
        explodeY: -0.65,
      },
      -1.35
    );

    // -------- STAGE 1: EXCAVATION BENCH & WORK-ZONE BARRICADES --------
    const safetyGroup = new THREE.Group();
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const barrierPositions = [
      [-4.2, -2.5], [-2.1, -2.5], [0, -2.5], [2.1, -2.5], [4.2, -2.5],
      [-4.2, 2.5], [0, 2.5], [4.2, 2.5],
    ];
    barrierPositions.forEach(([bx, bz]) => {
      const cone = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.38), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 12), coneMat);
      body.position.y = 0.28;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.14, 12), stripeMat);
      band.position.y = 0.34;
      cone.add(base, body, band);
      cone.position.set(bx, 0, bz);
      safetyGroup.add(cone);
    });

    const railGeo = new THREE.BoxGeometry(8.8, 0.14, 0.08);
    const rail = new THREE.Mesh(railGeo, coneMat);
    rail.position.set(0, 0.44, -2.5);
    safetyGroup.add(rail);

    registerPart(
      safetyGroup,
      {
        id: 'safety-barricades',
        name: 'WorkerTrust Barricade & Pedestrian Perimeter',
        stage: 1,
        categoryLabel: 'Site Safety Control',
        description: 'High-visibility reflective traffic barricades isolating active open-cut utility trenches from traffic.',
        purpose: 'Protects motorists, pedestrians, and field crews during excavation stages.',
        explodeY: 0.35,
      },
      1.12,
      true // Hides gracefully when Stage 5 Completed is selected
    );

    // -------- STAGE 2: DOMAIN-SPECIFIC UNDERGROUND INFRASTRUCTURE --------
    const coreGroup = new THREE.Group();

    if (cat === 'ELECTRICAL') {
      // Twin 33kV Trefoil High-Tension Armored Cables + Copper Earth Strip
      const sand = new THREE.Mesh(
        new THREE.BoxGeometry(10.1, 0.55, 2.7),
        new THREE.MeshStandardMaterial({ color: 0xb48a4e, roughness: 0.95 })
      );
      sand.position.set(0, 0.2, 0.25);
      coreGroup.add(sand);

      const hvMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.2 });
      const trefoilOffsets = [
        [-0.75, 0.22], [-0.95, -0.02], [-0.55, -0.02],
        [0.55, 0.22], [0.35, -0.02], [0.75, -0.02],
      ];
      trefoilOffsets.forEach(([ox, oy]) => {
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 10.2, 16), hvMat);
        cable.rotation.z = Math.PI / 2;
        cable.position.set(0, 0.24 + oy, 0.25 + ox);
        coreGroup.add(cable);
      });

      const earthMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.7, roughness: 0.25 });
      [-1.18, 1.18].forEach((oz) => {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.08, 0.08), earthMat);
        strip.position.set(0, 0.14, 0.25 + oz);
        coreGroup.add(strip);
      });

      registerPart(
        coreGroup,
        {
          id: 'trefoil-33kv',
          name: 'Twin 33kV XLPE Trefoil Cables & Cu Earthing',
          stage: 2,
          categoryLabel: 'High-Tension Undergrounding',
          description: 'Dual 3x400 sqmm armored 33kV circuits laid in thermal cushion sand beside copper fault-earthing strips.',
          purpose: 'Replaces exposed overhead steel pylons with weather-shielded underground grid continuity.',
          explodeY: -0.05,
        },
        -0.45
      );
    } else if (cat === 'UTILITY') {
      // Pre-cast Walk-Through U-Vault Gallery with color-coded Fiber + Water + Power racks
      const vaultMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });
      const floor = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.24, 3.0), vaultMat);
      floor.position.set(0, -0.1, 0.2);
      const wallBack = new THREE.Mesh(new THREE.BoxGeometry(10.1, 1.35, 0.22), vaultMat);
      wallBack.position.set(0, 0.52, -1.18);
      const wallFront = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.72, 0.2), vaultMat);
      wallFront.position.set(0, 0.24, 1.58);
      coreGroup.add(floor, wallBack, wallFront);

      const orangePipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 10.2, 16),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 })
      );
      orangePipe.rotation.z = Math.PI / 2;
      orangePipe.position.set(0, 0.8, -0.7);

      const blueWater = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 10.2, 20),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.2 })
      );
      blueWater.rotation.z = Math.PI / 2;
      blueWater.position.set(0, 0.42, 0.85);

      const redPower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 10.2, 16),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
      );
      redPower.rotation.z = Math.PI / 2;
      redPower.position.set(0, 0.38, -0.7);
      coreGroup.add(orangePipe, blueWater, redPower);

      registerPart(
        coreGroup,
        {
          id: 'utility-vault',
          name: 'Modular Concrete Utility Vault & Multi-Service Racks',
          stage: 2,
          categoryLabel: 'Shared Utility Gallery',
          description: 'Walkable pre-cast U-vault isolating optical telecom racks, chilled water mains, and power feeders.',
          purpose: 'Allows technicians to upgrade cables without digging up completed roads.',
          explodeY: -0.05,
        },
        -0.5
      );
    } else if (cat === 'ROAD_INFRASTRUCTURE') {
      // Twin RCC Monsoon Stormwater Box Culverts + Flowing Water Plane
      const culvertMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
      const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.22, 3.2), culvertMat);
      baseSlab.position.set(0, -0.1, 0.9);
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(10.1, 1.0, 0.22), culvertMat);
      leftWall.position.set(0, 0.45, -0.58);
      const midWall = new THREE.Mesh(new THREE.BoxGeometry(10.1, 1.0, 0.2), culvertMat);
      midWall.position.set(0, 0.45, 0.9);
      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(10.1, 1.0, 0.22), culvertMat);
      rightWall.position.set(0, 0.45, 2.38);

      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.78,
        roughness: 0.15,
      });
      const waterA = new THREE.Mesh(new THREE.BoxGeometry(10.05, 0.45, 1.24), waterMat);
      waterA.position.set(0, 0.22, 0.15);
      const waterB = new THREE.Mesh(new THREE.BoxGeometry(10.05, 0.45, 1.24), waterMat);
      waterB.position.set(0, 0.22, 1.65);

      coreGroup.add(baseSlab, leftWall, midWall, rightWall, waterA, waterB);

      registerPart(
        coreGroup,
        {
          id: 'stormwater-culvert',
          name: 'Twin RCC Monsoon Stormwater Box Culverts',
          stage: 2,
          categoryLabel: 'Flood & Drainage Core',
          description: 'Dual reinforced concrete box channels embedded beneath the roadside apron.',
          purpose: 'Channels peak monsoon runoff cleanly away from arterial carriageways to prevent waterlogging.',
          explodeY: -0.05,
        },
        -0.5
      );
    } else {
      // FIBER_OPTIC & TELECOM: HDPE Optical Ducts + Concrete Manhole Splice Vault
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(10.1, 0.36, 1.8),
        new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.95 })
      );
      bed.position.set(0, 0.05, 1.25);
      coreGroup.add(bed);

      const pipeColors = [0xf97316, 0x38bdf8, 0x10b981, 0xf97316];
      pipeColors.forEach((col, i) => {
        const pipe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 10.3, 18),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
        );
        pipe.rotation.z = Math.PI / 2;
        pipe.position.set(0, 0.28, 0.75 + i * 0.32);
        coreGroup.add(pipe);
      });

      const chamber = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 1.0, 1.75),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.82 })
      );
      chamber.position.set(0, 0.42, 1.25);
      const interiorGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.4, 0.95),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.4 })
      );
      interiorGlow.position.set(0, 0.45, 1.25);
      coreGroup.add(chamber, interiorGlow);

      registerPart(
        coreGroup,
        {
          id: 'hdpe-fiber-ducts',
          name: 'HDPE Optical Fiber Multi-Ducts & Splice Vault',
          stage: 2,
          categoryLabel: cat === 'TELECOM' ? '5G Optical Backbone' : 'Optical Fiber Network',
          description: 'Color-coded sub-surface HDPE conduits terminated inside a concrete optical splicing manhole.',
          purpose: 'Eliminates hanging overhead wires while enabling high-bandwidth redundancy.',
          explodeY: -0.05,
        },
        -0.45
      );
    }

    // -------- STAGE 3: PROTECTIVE SLAB / STRUCTURAL BASE COURSE --------
    const baseLayerGroup = new THREE.Group();
    const wmmMesh = new THREE.Mesh(
      new THREE.BoxGeometry(10.3, 0.32, 6.7),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 })
    );
    baseLayerGroup.add(wmmMesh);

    const meshStrip = new THREE.Mesh(
      new THREE.BoxGeometry(10.1, 0.06, 1.65),
      new THREE.MeshStandardMaterial({
        color: cat === 'ELECTRICAL' ? 0x94a3b8 : 0xf97316,
        roughness: 0.6,
        transparent: true,
        opacity: 0.88,
      })
    );
    meshStrip.position.set(0, 0.19, 1.1);
    baseLayerGroup.add(meshStrip);

    registerPart(
      baseLayerGroup,
      {
        id: 'base-protection',
        name:
          cat === 'ELECTRICAL'
            ? 'Pre-Cast RCC Protection Slabs & Structural Base'
            : 'Cement-Treated Base & Utility Warning Shield',
        stage: 3,
        categoryLabel: 'Structural Backfill & Shield',
        description:
          'Compacted structural aggregate base layered over underground utility warning tapes and protection shields.',
        purpose: 'Prevents accidental excavation strikes and provides rigid support for heavy road paving.',
        explodeY: 0.6,
      },
      0.08
    );

    // -------- STAGE 4: WEARING ASPHALT ROADWAY + PEDESTRIAN SIDEWALK --------
    const surfaceGroup = new THREE.Group();

    const asphaltRoad = new THREE.Mesh(
      new THREE.BoxGeometry(10.4, 0.24, 4.1),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 })
    );
    asphaltRoad.position.set(0, 0.12, -1.32);
    surfaceGroup.add(asphaltRoad);

    // Dashed centerline markings
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    [-3.6, -1.8, 0, 1.8, 3.6].forEach((lx) => {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.02, 0.12), lineMat);
      dash.position.set(lx, 0.25, -1.32);
      surfaceGroup.add(dash);
    });
    const edgeLine = new THREE.Mesh(
      new THREE.BoxGeometry(10.35, 0.02, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    edgeLine.position.set(0, 0.25, -3.15);
    surfaceGroup.add(edgeLine);

    // Pedestrian Sidewalk or Green Cycle Lane
    const sidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(10.4, 0.34, 2.6),
      new THREE.MeshStandardMaterial({
        color: cat === 'DELHI' || cat === 'UTILITY' ? 0xd6d3d1 : 0xcbd5e1,
        roughness: 0.8,
      })
    );
    sidewalk.position.set(0, 0.17, 2.05);
    surfaceGroup.add(sidewalk);

    // Green Cycle Track or Tactile Strip
    const accentLane = new THREE.Mesh(
      new THREE.BoxGeometry(10.38, 0.04, 0.55),
      new THREE.MeshStandardMaterial({ color: cat === 'FIBER_OPTIC' ? 0x10b981 : 0xf59e0b, roughness: 0.65 })
    );
    accentLane.position.set(0, 0.35, 1.18);
    surfaceGroup.add(accentLane);

    // Flush Manhole Access Cover
    const cover = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 0.05, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 })
    );
    cover.position.set(0, 0.35, 2.15);
    surfaceGroup.add(cover);

    registerPart(
      surfaceGroup,
      {
        id: 'surface-carriageway',
        name: 'Resurfaced Asphalt Carriageway & Accessible Sidewalk',
        stage: 4,
        categoryLabel: 'Surface Reinstatement',
        description:
          'Flush-sealed bituminous wearing course with thermoplastic lane markings, tactile guiding strips, and manhole covers.',
        purpose: 'Delivers smooth commuter transit, barrier-free walking, and durable surface waterproofing.',
        explodeY: 1.45,
      },
      0.42
    );

    // -------- STAGE 5: SMART POLES, TREES & STREET FURNITURE --------
    const fixturesGroup = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.7 });

    [-3.2, 2.8].forEach((px) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 12), poleMat);
      pole.position.set(px, 1.2, 1.2);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.9), poleMat);
      arm.position.set(px, 2.35, 0.75);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.36), glowMat);
      lamp.position.set(px, 2.31, 0.45);
      fixturesGroup.add(pole, arm, lamp);

      if (cat === 'TELECOM') {
        const radome = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.45, 16),
          new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.35 })
        );
        radome.position.set(px, 2.65, 1.2);
        fixturesGroup.add(radome);
      }
    });

    if (cat === 'ELECTRICAL' || cat === 'FIBER_OPTIC') {
      // Compact RMU or IoT Smart Kiosk
      const kiosk = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.95, 0.55),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.4, roughness: 0.45 })
      );
      kiosk.position.set(-1.5, 0.48, 2.7);
      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.04), glowMat);
      ledStrip.position.set(-1.5, 0.78, 2.41);
      fixturesGroup.add(kiosk, ledStrip);
    }

    // Stylized Green Avenue Trees
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
    [-4.1, 0.4, 4.1].forEach((tx) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.9, 10), trunkMat);
      trunk.position.set(tx, 0.45, 2.85);
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 1), leafMat);
      canopy.position.set(tx, 1.25, 2.85);
      fixturesGroup.add(trunk, canopy);
    });

    registerPart(
      fixturesGroup,
      {
        id: 'smart-fixtures',
        name:
          cat === 'TELECOM'
            ? 'Smart Streetlight Masts with 5G Micro-Cell Antennas'
            : 'LED Streetlighting, Smart Kiosks & Avenue Greenery',
        stage: 5,
        categoryLabel: 'Completed Civic Amenities',
        description: 'Energy-efficient LED poles, smart corridor distribution kiosks, and urban avenue landscaping.',
        purpose: 'Completes the modernized streetscape for safe day/night public enjoyment.',
        explodeY: 2.35,
      },
      0.75
    );

    // Default highlight selected component cleanly from stage 2 if none clicked
    setSelectedComponent((prev) => prev || taggedParts[2]?.meta || null);

    // Camera animation targets
    let cameraLerpTarget: THREE.Vector3 | null = null;
    let controlsLerpTarget: THREE.Vector3 | null = null;

    sceneControllersRef.current = {
      setCameraPreset: (mode) => {
        if (mode === 'UNDERGROUND') {
          cameraLerpTarget = new THREE.Vector3(8.4, 2.4, 9.2);
          controlsLerpTarget = new THREE.Vector3(0, -0.2, 0.8);
        } else {
          cameraLerpTarget = new THREE.Vector3(11.5, 8.2, 12.2);
          controlsLerpTarget = new THREE.Vector3(0, 0.4, 0);
        }
      },
      resetView: () => {
        cameraLerpTarget = new THREE.Vector3(11.5, 8.2, 12.2);
        controlsLerpTarget = new THREE.Vector3(0, 0.4, 0);
      },
    };

    // Raycasting on pointer click / move
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      // Only treat short clicks as component selection (not orbit drags)
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const visibleMeshes = clickableMeshes.filter((m) => {
        let cur: THREE.Object3D | null = m;
        while (cur) {
          if (!cur.visible) return false;
          cur = cur.parent;
        }
        return true;
      });
      const hits = raycaster.intersectObjects(visibleMeshes, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData.componentMeta as Infra3DComponentMeta | undefined;
        if (meta) {
          setSelectedComponent(meta);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const nw = container.clientWidth || 800;
      const nh = container.clientHeight || 500;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const curStage = stageRef.current;
      const isExploded = explodedRef.current;

      taggedParts.forEach((p) => {
        const visibleByStage = curStage >= p.stage && !(p.hideOnCompleted && curStage >= 5);
        p.mesh.visible = visibleByStage;
        const targetY = p.baseY + (isExploded ? p.meta.explodeY : 0);
        p.mesh.position.y += (targetY - p.mesh.position.y) * 0.12;
      });

      if (cameraLerpTarget && controlsLerpTarget) {
        camera.position.lerp(cameraLerpTarget, 0.08);
        controls.target.lerp(controlsLerpTarget, 0.08);
        if (camera.position.distanceTo(cameraLerpTarget) < 0.08) {
          cameraLerpTarget = null;
          controlsLerpTarget = null;
        }
      }

      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 0.7;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
    };
  }, [category, resolvedTheme]);

  const handleToggleCamera = (mode: 'EXTERIOR' | 'UNDERGROUND') => {
    setCameraMode(mode);
    sceneControllersRef.current?.setCameraPreset(mode);
  };

  if (webglUnsupported) {
    return (
      <div className="rounded-3xl liquid-glass-panel p-6 text-center space-y-2">
        <Box className="w-8 h-8 mx-auto text-[#1F3FAC] dark:text-blue-400" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          3D Construction Explorer ({projectTitle})
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Interactive WebGL preview unavailable in this browser environment. Current stage: Stage {activeStage} of 5.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-3xl overflow-hidden border border-white/60 dark:border-white/15 bg-gradient-to-b from-[#dbeafe]/80 via-[#eff6ff]/80 to-[#cbd5e1]/60 dark:from-[#071124] dark:via-[#0b1933] dark:to-[#060c1a] shadow-[0_20px_50px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.5)]">
      {/* Top Bar */}
      <div className="px-4 sm:px-6 py-3.5 bg-white/75 dark:bg-slate-950/75 backdrop-blur-xl border-b border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#1F3FAC] text-white flex items-center justify-center shrink-0">
            <Box className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              Interactive 3D Construction Layers — {projectTitle}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
              Drag to rotate, scroll to zoom, click any layer to inspect what is being built
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleToggleCamera(cameraMode === 'EXTERIOR' ? 'UNDERGROUND' : 'EXTERIOR')}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 hover:-translate-y-0.5 hover:shadow-sm transition-all"
          >
            {cameraMode === 'EXTERIOR' ? 'Underground Angle' : 'Exterior Angle'}
          </button>

          <button
            type="button"
            onClick={() => setExploded((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold hover:-translate-y-0.5 hover:shadow-sm transition-all ${
              exploded
                ? 'bg-[#1F3FAC] text-white'
                : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{exploded ? 'Assembled View' : 'Exploded Layers'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 hover:-translate-y-0.5 hover:shadow-sm transition-all"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause Steps' : 'Animate Build'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAutoRotate((r) => !r);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border hover:-translate-y-0.5 transition-all ${
              autoRotate
                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-600 text-blue-800 dark:text-blue-200'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            Spin {autoRotate ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => {
              sceneControllersRef.current?.resetView();
              setCameraMode('EXTERIOR');
            }}
            title="Reset 3D camera"
            aria-label="Reset 3D camera"
            className="group p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:-translate-y-0.5 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5 transition-transform duration-300 group-hover:-rotate-90" />
          </button>
        </div>
      </div>

      {/* Main 3D Viewport + Floating Component Inspector */}
      <div className={`relative w-full ${heightClass}`}>
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Live Stage Status Overlay (Top Left) */}
        <div className="absolute top-3 left-3 max-w-xs pointer-events-none">
          <div className="rounded-2xl bg-white/85 dark:bg-slate-950/85 backdrop-blur-md border border-white/80 dark:border-white/15 px-3.5 py-2.5 shadow-sm space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1F3FAC] dark:text-blue-400">
              <Compass className="w-3.5 h-3.5" />
              <span>Viewing {STAGES[activeStage - 1]?.title}</span>
            </div>
            {measurementBasis && (
              <p className="text-[11px] text-slate-700 dark:text-slate-200">
                Real Field Status: {measurementBasis}
              </p>
            )}
          </div>
        </div>

        {/* Selected 3D Component Card with Animated Switch & Optical Hover */}
        {!compact && selectedComponent && (
          <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-80 pointer-events-auto">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={selectedComponent.id}
                initial={{ opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.97 }}
                transition={{ duration: 0.22, ease: APPLE_EASE }}
              >
                <LiquidSpotlightCard
                  hoverEffect="soft"
                  spotlightTone="adaptive"
                  spotlightSize={260}
                  className="rounded-2xl bg-white/92 dark:bg-slate-950/90 backdrop-blur-xl border border-slate-200/80 dark:border-white/15 shadow-lg"
                  contentClassName="relative z-10 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#1F3FAC] dark:text-blue-400">
                      {selectedComponent.categoryLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                      Stage {selectedComponent.stage}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedComponent.name}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {selectedComponent.description}
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium pt-0.5">
                    Why it matters: {selectedComponent.purpose}
                  </p>
                </LiquidSpotlightCard>
              </motion.div>
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Bottom Interactive Stage Scrubber + Honest Provenance Footer */}
      <div className="px-4 sm:px-6 py-3.5 bg-white/85 dark:bg-slate-950/85 backdrop-blur-xl border-t border-slate-200/70 dark:border-white/10 space-y-3">
        <LayoutGroup id={`infra-3d-stage-${stageGroupId}`}>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {STAGES.map((st) => {
              const active = activeStage === st.stage;
              const reached = activeStage >= st.stage;
              return (
                <motion.button
                  key={st.stage}
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setActiveStage(st.stage);
                  }}
                  whileHover={active ? undefined : { y: -1.5 }}
                  whileTap={{ scale: 0.97 }}
                  transition={APPLE_SPRING}
                  className={`relative px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors border ${
                    active
                      ? 'text-white border-transparent'
                      : reached
                      ? 'bg-blue-50/90 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800/50 hover:bg-blue-100'
                      : 'bg-white/75 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200/80 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="infra-3d-active-stage"
                      transition={APPLE_SPRING}
                      className="absolute inset-0 rounded-xl bg-[#1F3FAC] shadow-sm z-0"
                    />
                  )}
                  <span className="relative z-10">{st.shortLabel}</span>
                </motion.button>
              );
            })}
          </div>
        </LayoutGroup>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              Interactive Illustrative 3D Construction Model — demonstrates corridor layers and workflow stages (not an as-built CAD survey).
            </span>
          </span>
        </div>
      </div>
    </div>
  );
};

export const InteractiveInfra3DViewer: React.FC<InteractiveInfra3DViewerProps> = (props) => (
  <ErrorBoundary
    variant="widget"
    fallbackTitle="Interactive 3D Viewer Unavailable"
    fallbackDescription="WebGL or 3D scene rendering encountered an unexpected error on this device."
  >
    <InteractiveInfra3DViewerInner {...props} />
  </ErrorBoundary>
);
