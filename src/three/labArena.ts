import * as THREE from 'three';
import { ArenaObstacle } from '../types/jetbot';
import { createConeStripeTexture, createLabFloorTexture } from './proceduralTextures';

export const ARENA_HALF_SIZE = 4.6;

/**
 * Parametric closed-loop track curve (t in [0, 2π])
 * Designed with gentle sweeping curves for realistic JetBot line-following.
 */
export function getTrackPoint(t: number, out = new THREE.Vector3()): THREE.Vector3 {
  const x = 2.65 * Math.cos(t);
  const z = 1.95 * Math.sin(t) + 0.38 * Math.sin(2 * t);
  return out.set(x, 0, z);
}

export function getTrackSamples(count = 160): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2;
    pts.push(getTrackPoint(t));
  }
  return pts;
}

export const DEFAULT_OBSTACLES: ArenaObstacle[] = [
  { id: 'cone_1', x: 0.25, z: 0.95, radius: 0.16, height: 0.34, kind: 'cone', label: 'Cọc tiêu A' },
  { id: 'cone_2', x: -1.15, z: -0.55, radius: 0.16, height: 0.34, kind: 'cone', label: 'Cọc tiêu B' },
  { id: 'cone_3', x: 1.25, z: -0.75, radius: 0.16, height: 0.34, kind: 'cone', label: 'Cọc tiêu C' },
  { id: 'block_1', x: -0.25, z: -1.35, radius: 0.26, height: 0.28, kind: 'block', label: 'Khối cản 1' },
  { id: 'block_2', x: 0.95, z: 3.15, radius: 0.28, height: 0.3, kind: 'block', label: 'Khối cản 2' },
  { id: 'cone_4', x: -3.2, z: 1.5, radius: 0.16, height: 0.34, kind: 'cone', label: 'Cọc tiêu D' },
  { id: 'block_3', x: 3.55, z: -1.8, radius: 0.28, height: 0.3, kind: 'block', label: 'Khối cản 3' },
  { id: 'cone_5', x: -2.2, z: -2.8, radius: 0.16, height: 0.34, kind: 'cone', label: 'Cọc tiêu E' },
];

export interface LabArenaHandle {
  group: THREE.Group;
  floorMesh: THREE.Mesh;
  targetGroup: THREE.Group;
  targetRing: THREE.Mesh;
  obstacles: ArenaObstacle[];
  trackSamples: THREE.Vector3[];
  updateVisuals: (time: number, targetX: number, targetZ: number, showTarget: boolean) => void;
  dispose: () => void;
}

export function buildLabArena(maxAnisotropy: number): LabArenaHandle {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T) => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T) => {
    mats.push(m);
    return m;
  };

  // Extended studio horizon floor
  const outerFloor = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(60, 60)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b1017,
        roughness: 0.92,
        metalness: 0.05,
      })
    )
  );
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.015;
  outerFloor.receiveShadow = true;
  group.add(outerFloor);

  // Main 10m x 10m gridded robotics lab pad
  const floorTex = createLabFloorTexture(maxAnisotropy);
  texs.push(floorTex);
  const floorMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(ARENA_HALF_SIZE * 2 + 0.6, ARENA_HALF_SIZE * 2 + 0.6)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.82,
        metalness: 0.08,
      })
    )
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Perimeter low safety curbs
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.35,
    })
  );
  const curbLen = ARENA_HALF_SIZE * 2 + 0.55;
  const curbH = 0.14;
  const curbT = 0.16;
  const curbPositions: [number, number, number][] = [
    [0, ARENA_HALF_SIZE + 0.22, 0],
    [0, -(ARENA_HALF_SIZE + 0.22), 0],
    [ARENA_HALF_SIZE + 0.22, 0, Math.PI / 2],
    [-(ARENA_HALF_SIZE + 0.22), 0, Math.PI / 2],
  ];
  const curbGeo = trackGeo(new THREE.BoxGeometry(curbLen, curbH, curbT));
  curbPositions.forEach(([cx, cz, rotY]) => {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(cx, curbH / 2, cz);
    curb.rotation.y = rotY;
    curb.castShadow = true;
    curb.receiveShadow = true;
    group.add(curb);
  });

  // Closed-loop Line-Following Circuit Ribbon + Center Line
  const trackSamples = getTrackSamples(160);
  const buildTrackRibbon = (halfWidth: number, yOffset: number, material: THREE.Material) => {
    const positions: number[] = [];
    const indices: number[] = [];
    const n = trackSamples.length;
    const tangent = new THREE.Vector3();
    const normal = new THREE.Vector3();

    for (let i = 0; i < n; i++) {
      const prev = trackSamples[(i - 1 + n) % n];
      const curr = trackSamples[i];
      const next = trackSamples[(i + 1) % n];
      tangent.subVectors(next, prev).normalize();
      normal.set(-tangent.z, 0, tangent.x);

      const lx = curr.x + normal.x * halfWidth;
      const lz = curr.z + normal.z * halfWidth;
      const rx = curr.x - normal.x * halfWidth;
      const rz = curr.z - normal.z * halfWidth;

      positions.push(lx, yOffset, lz, rx, yOffset, rz);

      const nextIdx = (i + 1) % n;
      const a = i * 2;
      const b = i * 2 + 1;
      const c = nextIdx * 2;
      const d = nextIdx * 2 + 1;
      indices.push(a, b, c, b, d, c);
    }

    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    return mesh;
  };

  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f141c,
      roughness: 0.9,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const centerLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.45,
      metalness: 0.1,
      emissive: 0x451a03,
      emissiveIntensity: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const edgeLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.6,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  group.add(buildTrackRibbon(0.32, 0.006, edgeLineMat));
  group.add(buildTrackRibbon(0.28, 0.008, roadMat));
  group.add(buildTrackRibbon(0.032, 0.011, centerLineMat));

  // Obstacles (Safety Cones & Calibration Blocks)
  const coneTex = createConeStripeTexture(maxAnisotropy);
  texs.push(coneTex);
  const coneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: coneTex,
      roughness: 0.42,
      metalness: 0.08,
    })
  );
  const coneBaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      metalness: 0.1,
    })
  );
  const blockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.52,
      metalness: 0.35,
    })
  );
  const blockAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.35,
      metalness: 0.2,
    })
  );

  DEFAULT_OBSTACLES.forEach((obs) => {
    const obsGroup = new THREE.Group();
    obsGroup.position.set(obs.x, 0, obs.z);

    if (obs.kind === 'cone') {
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.03, 0.24)), coneBaseMat);
      base.position.y = 0.015;
      base.castShadow = true;
      base.receiveShadow = true;
      obsGroup.add(base);

      const cone = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.11, obs.height, 20)), coneMat);
      cone.position.y = obs.height / 2 + 0.02;
      cone.castShadow = true;
      cone.receiveShadow = true;
      obsGroup.add(cone);
    } else {
      const w = obs.radius * 1.5;
      const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, obs.height, w)), blockMat);
      box.position.y = obs.height / 2;
      box.castShadow = true;
      box.receiveShadow = true;
      obsGroup.add(box);

      const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.008, 0.045, w + 0.008)), blockAccentMat);
      band.position.y = obs.height - 0.06;
      obsGroup.add(band);
    }

    group.add(obsGroup);
  });

  // Interactive Target Beacon (for Object Following mode)
  const targetGroup = new THREE.Group();
  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x76b900,
      emissive: 0x3f6212,
      emissiveIntensity: 0.85,
      roughness: 0.28,
      metalness: 0.35,
    })
  );
  const beaconCube = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.2, 0.2)), beaconMat);
  beaconCube.position.y = 0.14;
  beaconCube.castShadow = true;
  targetGroup.add(beaconCube);

  const targetRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.24, 0.29, 32)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x76b900,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      })
    )
  );
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.position.y = 0.015;
  targetGroup.add(targetRing);

  targetGroup.position.set(1.6, 0, 1.4);
  group.add(targetGroup);

  const updateVisuals = (time: number, targetX: number, targetZ: number, showTarget: boolean) => {
    targetGroup.visible = showTarget;
    targetGroup.position.set(targetX, 0, targetZ);
    beaconCube.position.y = 0.14 + Math.sin(time * 2.5) * 0.025;
    beaconCube.rotation.y = time * 0.9;
    const s = 1 + Math.sin(time * 3) * 0.08;
    targetRing.scale.set(s, s, 1);
  };

  const dispose = () => {
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
  };

  return {
    group,
    floorMesh,
    targetGroup,
    targetRing,
    obstacles: DEFAULT_OBSTACLES,
    trackSamples,
    updateVisuals,
    dispose,
  };
}
