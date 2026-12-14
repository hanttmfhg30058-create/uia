import * as THREE from 'three';
import { JETBOT_COMPONENTS } from '../data/jetbotComponents';
import { JetBotComponentId } from '../types/jetbot';
import {
  createContactShadowTexture,
  createCsiRibbonTexture,
  createJetsonPcbTexture,
  createOledDisplayTexture,
  createRplidarCapTexture,
  createTireTreadTexture,
  createWavesharePcbTexture,
  OledDisplayHandle,
} from './proceduralTextures';

export interface JetBotRig {
  root: THREE.Group;
  parts: Record<JetBotComponentId, THREE.Group>;
  basePositions: Record<JetBotComponentId, THREE.Vector3>;
  leftWheel: THREE.Group;
  rightWheel: THREE.Group;
  casterSwivelFront: THREE.Group;
  casterSwivelRear: THREE.Group;
  lidarSpinner: THREE.Group;
  coolingFanBlades: THREE.Group;
  laserBeam: THREE.Mesh;
  laserSweepFan: THREE.Mesh;
  laserHitDot: THREE.Mesh;
  sensorConeMesh: THREE.Mesh;
  sensorConeMat: THREE.MeshBasicMaterial;
  oled: OledDisplayHandle;
  clickableMeshes: THREE.Object3D[];
  setHighlight: (selected: JetBotComponentId | null, hovered: JetBotComponentId | null) => void;
  updateExplode: (factor: number, delta: number) => void;
  updateLaserLength: (distanceMeters: number) => void;
  dispose: () => void;
}

interface LinkageAnchor {
  fromPart: JetBotComponentId;
  fromLocal: THREE.Vector3;
  toPart: JetBotComponentId;
  toLocal: THREE.Vector3;
}

function tagComponent(group: THREE.Object3D, id: JetBotComponentId, clickables: THREE.Object3D[]) {
  group.traverse((obj) => {
    obj.userData.componentId = id;
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.layers.enable(1);
      clickables.push(mesh);
    }
  });
}

function createCircularChassisDisk(radius: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const slotHalfZ = 0.056;
  const slotInnerX = radius - 0.048;

  const angleTopRight = Math.asin(slotHalfZ / radius);
  const angleTopLeft = Math.PI - angleTopRight;
  const angleBotLeft = Math.PI + angleTopRight;
  const angleBotRight = Math.PI * 2 - angleTopRight;

  shape.moveTo(Math.cos(angleTopRight) * radius, Math.sin(angleTopRight) * radius);
  shape.absarc(0, 0, radius, angleTopRight, angleTopLeft, false);

  shape.lineTo(-slotInnerX, slotHalfZ);
  shape.lineTo(-slotInnerX, -slotHalfZ);
  shape.lineTo(Math.cos(angleBotLeft) * radius, Math.sin(angleBotLeft) * radius);

  shape.absarc(0, 0, radius, angleBotLeft, angleBotRight, false);
  shape.lineTo(slotInnerX, -slotHalfZ);
  shape.lineTo(slotInnerX, slotHalfZ);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.0025,
    bevelThickness: 0.0025,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

export function buildJetBotRig(maxAnisotropy: number, isSoftwareGl: boolean): JetBotRig {
  const root = new THREE.Group();
  root.name = 'JetBotRoot';

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const clickableMeshes: THREE.Object3D[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // Procedural Textures
  const jetsonPcbTex = createJetsonPcbTexture(maxAnisotropy);
  const wavesharePcbTex = createWavesharePcbTexture(maxAnisotropy);
  const rplidarCapTex = createRplidarCapTexture(maxAnisotropy);
  const tireTex = createTireTreadTexture(maxAnisotropy);
  const ribbonTex = createCsiRibbonTexture(maxAnisotropy);
  const contactShadowTex = createContactShadowTexture();
  const oled = createOledDisplayTexture(maxAnisotropy);
  disposableTexs.push(
    jetsonPcbTex,
    wavesharePcbTex,
    rplidarCapTex,
    tireTex,
    ribbonTex,
    contactShadowTex,
    oled.texture
  );

  // Calibrated PBR Materials
  const greenAnodizedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x389852,
      roughness: 0.34,
      metalness: 0.48,
    })
  );
  const brightGreenBracketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x65b741,
      roughness: 0.3,
      metalness: 0.46,
    })
  );
  const blackBoardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161a20,
      roughness: 0.46,
      metalness: 0.25,
    })
  );
  const wavesharePcbMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: wavesharePcbTex,
      roughness: 0.42,
      metalness: 0.18,
    })
  );
  const darkAcrylicMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e242d,
      roughness: 0.28,
      metalness: 0.3,
    })
  );
  const jetsonPcbMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: jetsonPcbTex,
      roughness: 0.44,
      metalness: 0.15,
    })
  );
  const somGreenPcbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x14532d,
      roughness: 0.44,
      metalness: 0.16,
    })
  );
  const terminalGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.5,
      metalness: 0.08,
    })
  );
  const heatsinkMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1c2129,
      roughness: 0.24,
      metalness: 0.88,
      clearcoat: 0.25,
    })
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4a338,
      roughness: 0.22,
      metalness: 0.9,
    })
  );
  const copperFlexMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.32,
      metalness: 0.68,
    })
  );
  const brushedSilverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.22,
      metalness: 0.9,
    })
  );
  const blueRimMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1d6fe8,
      roughness: 0.18,
      metalness: 0.88,
      clearcoat: 0.8,
    })
  );
  const usbBlueTongueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.4,
      metalness: 0.1,
    })
  );
  const tireRubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tireTex,
      color: 0x15181d,
      roughness: 0.9,
      metalness: 0.03,
    })
  );
  const casterWheelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.72,
      metalness: 0.1,
    })
  );
  const whiteRibbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: ribbonTex,
      roughness: 0.52,
      metalness: 0.05,
    })
  );
  const lensGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      roughness: 0.04,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.85,
      transparent: true,
      opacity: isSoftwareGl ? 0.48 : 1,
      ior: 1.55,
      thickness: 0.2,
      clearcoat: 1.0,
    })
  );
  const oledScreenMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: oled.texture,
    })
  );
  const batteryCellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1f8a88,
      roughness: 0.38,
      metalness: 0.16,
    })
  );
  const lidarBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181c22,
      roughness: 0.42,
      metalness: 0.24,
    })
  );
  const lidarCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: rplidarCapTex,
      roughness: 0.4,
      metalness: 0.22,
    })
  );
  const antennaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15181d,
      roughness: 0.6,
      metalness: 0.12,
    })
  );
  const redWireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }));
  const blackWireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }));
  const yellowWireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 }));
  const greenWireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 }));
  const whitePlugMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }));
  const statusLedGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    })
  );
  const statusLedAmberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );

  // Soft contact shadow grounded right at Y = 0.004
  const contactPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.68, 0.68)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.52,
      })
    )
  );
  contactPlane.rotation.x = -Math.PI / 2;
  contactPlane.position.y = 0.004;
  root.add(contactPlane);

  const wheelRadius = 0.068;
  const diskRadius = 0.185;
  const basePlateY = 0.072;
  const waveshareY = 0.135;
  const jetsonY = 0.168;
  const lidarPlateY = 0.245;

  // ------------------------------------------------------------------
  // 1. CHASSIS (Khung đĩa nhôm tròn xanh lá, giá đỡ động cơ CNC, ốc vít & 4 trụ đồng)
  // ------------------------------------------------------------------
  const chassisGroup = new THREE.Group();
  const baseDisk = new THREE.Mesh(trackGeo(createCircularChassisDisk(diskRadius, 0.006)), greenAnodizedMat);
  baseDisk.position.y = basePlateY;
  chassisGroup.add(baseDisk);

  // Anodized green motor U-brackets hanging beneath the disk
  const motorBracketSideGeo = trackGeo(new THREE.BoxGeometry(0.005, 0.026, 0.056));
  [-1, 1].forEach((side) => {
    const bracket = new THREE.Mesh(motorBracketSideGeo, greenAnodizedMat);
    bracket.position.set(side * 0.106, basePlateY - 0.015, 0);
    chassisGroup.add(bracket);

    const innerBracket = new THREE.Mesh(motorBracketSideGeo, greenAnodizedMat);
    innerBracket.position.set(side * 0.054, basePlateY - 0.015, 0);
    chassisGroup.add(innerBracket);
  });

  // Hexagonal brass standoffs + top/bottom hex nuts
  const lowerStandoffGeo = trackGeo(new THREE.CylinderGeometry(0.0058, 0.0058, waveshareY - basePlateY, 6));
  const screwHeadGeo = trackGeo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.0026, 10));
  const hexNutGeo = trackGeo(new THREE.CylinderGeometry(0.0052, 0.0052, 0.003, 6));
  [
    [-0.075, -0.075],
    [0.075, -0.075],
    [-0.075, 0.075],
    [0.075, 0.075],
  ].forEach(([sx, sz]) => {
    const st = new THREE.Mesh(lowerStandoffGeo, brassMat);
    st.position.set(sx, (basePlateY + waveshareY) / 2, sz);
    chassisGroup.add(st);

    const nutTop = new THREE.Mesh(hexNutGeo, brassMat);
    nutTop.position.set(sx, waveshareY - 0.004, sz);
    chassisGroup.add(nutTop);

    const sc = new THREE.Mesh(screwHeadGeo, brushedSilverMat);
    sc.position.set(sx, basePlateY - 0.005, sz);
    chassisGroup.add(sc);
  });

  // Instanced pan-head screws across the green disk for caster, motor & bracket mounts
  const chassisScrewCoords: [number, number][] = [
    [-0.022, 0.145],
    [0.022, 0.145],
    [-0.022, 0.105],
    [0.022, 0.105],
    [-0.022, -0.145],
    [0.022, -0.145],
    [-0.022, -0.105],
    [0.022, -0.105],
    [-0.054, 0.02],
    [0.054, 0.02],
    [-0.054, -0.02],
    [0.054, -0.02],
    [-0.106, 0.02],
    [0.106, 0.02],
    [-0.106, -0.02],
    [0.106, -0.02],
    [-0.018, 0.132],
    [0.018, 0.132],
  ];
  const screwInst = new THREE.InstancedMesh(screwHeadGeo, brushedSilverMat, chassisScrewCoords.length);
  const dummy = new THREE.Object3D();
  chassisScrewCoords.forEach(([sx, sz], i) => {
    dummy.position.set(sx, basePlateY + 0.002, sz);
    dummy.updateMatrix();
    screwInst.setMatrixAt(i, dummy.matrix);
  });
  screwInst.instanceMatrix.needsUpdate = true;
  screwInst.computeBoundingSphere();
  chassisGroup.add(screwInst);

  // Rear brass SMA bulkhead washers for Wi-Fi antennas
  const smaBulkheadGeo = trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 14));
  [-1, 1].forEach((side) => {
    const bh = new THREE.Mesh(smaBulkheadGeo, brassMat);
    bh.position.set(side * 0.105, basePlateY + 0.001, -0.118);
    chassisGroup.add(bh);
  });

  // ------------------------------------------------------------------
  // 2. MOTORS & WHEELS (Động cơ encoder + giắc JST 4 dây + bánh xe vành xanh 10 chấu)
  // ------------------------------------------------------------------
  const motorsGroup = new THREE.Group();

  const motorCylGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.088, 24));
  motorCylGeo.rotateZ(Math.PI / 2);
  const gearboxCollarGeo = trackGeo(new THREE.CylinderGeometry(0.0255, 0.0255, 0.024, 24));
  gearboxCollarGeo.rotateZ(Math.PI / 2);
  const encoderPcbGeo = trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.008, 18));
  encoderPcbGeo.rotateZ(Math.PI / 2);
  const encoderCapGeo = trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.007, 16));
  encoderCapGeo.rotateZ(Math.PI / 2);
  const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.036, 12));
  shaftGeo.rotateZ(Math.PI / 2);
  const couplerGeo = trackGeo(new THREE.CylinderGeometry(0.0095, 0.0095, 0.016, 6));
  couplerGeo.rotateZ(Math.PI / 2);
  const jstPlugGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.01, 0.016));

  [-1, 1].forEach((side) => {
    const motor = new THREE.Mesh(motorCylGeo, brushedSilverMat);
    motor.position.set(side * 0.078, wheelRadius, 0);
    motorsGroup.add(motor);

    const collar = new THREE.Mesh(gearboxCollarGeo, brushedSilverMat);
    collar.position.set(side * 0.11, wheelRadius, 0);
    motorsGroup.add(collar);

    const enc = new THREE.Mesh(encoderPcbGeo, blackBoardMat);
    enc.position.set(side * 0.03, wheelRadius, 0);
    motorsGroup.add(enc);

    const encCap = new THREE.Mesh(encoderCapGeo, brassMat);
    encCap.position.set(side * 0.025, wheelRadius, 0);
    motorsGroup.add(encCap);

    const plug = new THREE.Mesh(jstPlugGeo, whitePlugMat);
    plug.position.set(side * 0.026, wheelRadius - 0.014, 0.014);
    motorsGroup.add(plug);

    // 3-wire bundled JST PH2.0 motor-to-Waveshare harness routing cleanly through disk slot up to M1/M2
    const wireSpecs: { mat: THREE.Material; zOff: number }[] = [
      { mat: redWireMat, zOff: -0.004 },
      { mat: blackWireMat, zOff: 0 },
      { mat: side < 0 ? yellowWireMat : greenWireMat, zOff: 0.004 },
    ];
    wireSpecs.forEach(({ mat, zOff }) => {
      const wireCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.026, wheelRadius - 0.014, 0.02 + zOff),
        new THREE.Vector3(side * 0.044, wheelRadius - 0.01, 0.056 + zOff),
        new THREE.Vector3(side * 0.068, basePlateY + 0.024, 0.068 + zOff),
        new THREE.Vector3(side * 0.064, waveshareY + 0.004, 0.06 + zOff),
      ]);
      const wireMesh = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(wireCurve, 16, 0.0018, 6, false)),
        mat
      );
      motorsGroup.add(wireMesh);
    });

    const shaft = new THREE.Mesh(shaftGeo, brushedSilverMat);
    shaft.position.set(side * 0.135, wheelRadius, 0);
    motorsGroup.add(shaft);

    const coupler = new THREE.Mesh(couplerGeo, brassMat);
    coupler.position.set(side * 0.141, wheelRadius, 0);
    motorsGroup.add(coupler);
  });

  const lugGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.0042, 0.0105));
  const buildBlueSpokeWheel = (side: -1 | 1): THREE.Group => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.165, wheelRadius, 0);

    // Rubber tire carcass
    const tireGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius - 0.002, wheelRadius - 0.002, 0.038, 36));
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireRubberMat);
    wg.add(tire);

    // 24 physical 3D tread lugs around circumference
    const lugCount = 24;
    const lugInst = new THREE.InstancedMesh(lugGeo, tireRubberMat, lugCount);
    for (let i = 0; i < lugCount; i++) {
      const a = (i / lugCount) * Math.PI * 2;
      dummy.position.set(0, Math.cos(a) * (wheelRadius - 0.001), Math.sin(a) * (wheelRadius - 0.001));
      dummy.rotation.set(a, 0, 0);
      dummy.updateMatrix();
      lugInst.setMatrixAt(i, dummy.matrix);
    }
    lugInst.instanceMatrix.needsUpdate = true;
    lugInst.computeBoundingSphere();
    wg.add(lugInst);
    dummy.rotation.set(0, 0, 0);

    // Blue metallic outer & inner rim lips
    const rimRingGeo = trackGeo(new THREE.TorusGeometry(wheelRadius * 0.72, 0.0055, 12, 32));
    rimRingGeo.rotateY(Math.PI / 2);
    const outerRim = new THREE.Mesh(rimRingGeo, blueRimMat);
    outerRim.position.x = side * 0.016;
    wg.add(outerRim);

    const innerRim = new THREE.Mesh(rimRingGeo, blueRimMat);
    innerRim.position.x = -side * 0.016;
    wg.add(innerRim);

    const rimInnerDisc = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(wheelRadius * 0.71, wheelRadius * 0.71, 0.026, 28)).rotateZ(Math.PI / 2),
      blackBoardMat
    );
    wg.add(rimInnerDisc);

    // 10 metallic blue spokes (5 crossed bars)
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.01, 0.0055, wheelRadius * 1.38));
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, blueRimMat);
      spoke.position.x = side * 0.014;
      spoke.rotation.x = (s * Math.PI) / 5;
      wg.add(spoke);
    }

    // Center hub + recessed hex axle screw
    const hubGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.036, 18));
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, blueRimMat);
    wg.add(hub);

    const screw = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.042, 12)).rotateZ(Math.PI / 2),
      brushedSilverMat
    );
    wg.add(screw);

    return wg;
  };

  const leftWheel = buildBlueSpokeWheel(-1);
  const rightWheel = buildBlueSpokeWheel(1);
  motorsGroup.add(leftWheel, rightWheel);

  // ------------------------------------------------------------------
  // 3. CASTER WHEELS (2 Cụm bánh đa hướng chi tiết Trước & Sau + 4 bu-lông)
  // ------------------------------------------------------------------
  const casterGroup = new THREE.Group();
  const casterBoltGeo = trackGeo(new THREE.CylinderGeometry(0.0025, 0.0025, 0.008, 8));
  const buildCaster = (zPos: number): THREE.Group => {
    const cRoot = new THREE.Group();
    cRoot.position.set(0, basePlateY - 0.006, zPos);

    const plate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.005, 0.044)), brushedSilverMat);
    cRoot.add(plate);

    // 4 mounting nuts/bolts on caster plate corners
    [
      [-0.018, -0.016],
      [0.018, -0.016],
      [-0.018, 0.016],
      [0.018, 0.016],
    ].forEach(([bx, bz]) => {
      const bolt = new THREE.Mesh(casterBoltGeo, brushedSilverMat);
      bolt.position.set(bx, -0.002, bz);
      cRoot.add(bolt);
    });

    // Swivel bearing race
    const bearingRing = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.007, 16)),
      brushedSilverMat
    );
    bearingRing.position.y = -0.005;
    cRoot.add(bearingRing);

    const swivel = new THREE.Group();
    const forkTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.006, 0.028)), brushedSilverMat);
    forkTop.position.set(0, -0.011, -0.003);
    swivel.add(forkTop);

    [-1, 1].forEach((s) => {
      const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.004, 0.032, 0.018)), brushedSilverMat);
      arm.position.set(s * 0.013, -0.027, -0.008);
      arm.rotation.x = 0.22;
      swivel.add(arm);
    });

    const axlePin = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.003, 0.003, 0.034, 10)).rotateZ(Math.PI / 2),
      brushedSilverMat
    );
    axlePin.position.set(0, -0.042, -0.011);
    swivel.add(axlePin);

    const wheelCyl = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 22)).rotateZ(Math.PI / 2),
      casterWheelMat
    );
    wheelCyl.position.set(0, -0.042, -0.011);
    swivel.add(wheelCyl);

    const wheelHub = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 16)).rotateZ(Math.PI / 2),
      brushedSilverMat
    );
    wheelHub.position.set(0, -0.042, -0.011);
    swivel.add(wheelHub);

    cRoot.add(swivel);
    casterGroup.add(cRoot);
    return swivel;
  };

  const casterSwivelFront = buildCaster(0.125);
  const casterSwivelRear = buildCaster(-0.125);

  // ------------------------------------------------------------------
  // 4. POWER BANK (Khối Pin 18650 + lò xo tiếp điểm + mạch BMS + dây nguồn lên Waveshare)
  // ------------------------------------------------------------------
  const powerGroup = new THREE.Group();
  const midBatY = (basePlateY + waveshareY) / 2;
  const batteryHolder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.118, 0.042, 0.098)), blackBoardMat);
  batteryHolder.position.set(0, midBatY, -0.01);
  powerGroup.add(batteryHolder);

  // Side BMS protection strip + LED
  const bmsStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.005, 0.022, 0.082)), terminalGreenMat);
  bmsStrip.position.set(0.06, midBatY, -0.01);
  powerGroup.add(bmsStrip);

  const bmsLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.004, 0.004, 0.005)), statusLedGreenMat);
  bmsLed.position.set(0.063, midBatY + 0.005, -0.032);
  powerGroup.add(bmsLed);

  const cellGeo = trackGeo(new THREE.CylinderGeometry(0.0115, 0.0115, 0.096, 18));
  cellGeo.rotateZ(Math.PI / 2);
  const cellCapGeo = trackGeo(new THREE.CylinderGeometry(0.0116, 0.0116, 0.005, 16));
  cellCapGeo.rotateZ(Math.PI / 2);
  const springContactGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.0085, 0.008, 12));
  springContactGeo.rotateZ(Math.PI / 2);

  [-0.026, 0, 0.026].forEach((cz) => {
    const cell = new THREE.Mesh(cellGeo, batteryCellMat);
    cell.position.set(0, midBatY, -0.01 + cz);
    powerGroup.add(cell);

    const whiteRing = new THREE.Mesh(cellCapGeo, whitePlugMat);
    whiteRing.position.set(0.042, midBatY, -0.01 + cz);
    powerGroup.add(whiteRing);

    const springNeg = new THREE.Mesh(springContactGeo, brushedSilverMat);
    springNeg.position.set(-0.052, midBatY, -0.01 + cz);
    powerGroup.add(springNeg);
  });

  // Power supply cable routing from BMS up to Waveshare board power header
  const powerPlug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.01, 0.014)), whitePlugMat);
  powerPlug.position.set(0.058, midBatY + 0.018, -0.048);
  powerGroup.add(powerPlug);

  [0, 0.004].forEach((dz, i) => {
    const pwrCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.058, midBatY + 0.018, -0.052 + dz),
      new THREE.Vector3(0.072, midBatY + 0.024, -0.058 + dz),
      new THREE.Vector3(0.062, waveshareY - 0.002, -0.055 + dz),
    ]);
    const pwrWire = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(pwrCurve, 12, 0.0018, 6, false)),
      i === 0 ? redWireMat : blackWireMat
    );
    powerGroup.add(pwrWire);
  });

  // ------------------------------------------------------------------
  // 5. WAVESHARE EXPANSION BOARD & OLED (PCB chi tiết, trạm đấu dây M1/M2, IC, LED, USB 3.0)
  // ------------------------------------------------------------------
  const waveshareGroup = new THREE.Group();
  const carrierDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.006, 0.148)), wavesharePcbMat);
  carrierDeck.position.set(0, waveshareY, -0.005);
  waveshareGroup.add(carrierDeck);

  // Motor terminal blocks M1 (left) & M2 (right) with white JST sockets
  [-1, 1].forEach((side) => {
    const mBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.012, 0.016)), terminalGreenMat);
    mBlock.position.set(side * 0.064, waveshareY + 0.007, 0.06);
    waveshareGroup.add(mBlock);

    const mPlug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.009, 0.012)), whitePlugMat);
    mPlug.position.set(side * 0.064, waveshareY + 0.006, 0.05);
    waveshareGroup.add(mPlug);
  });

  // Motor Driver IC (TB6612) & PWM Inductor (4R7) + Capacitors
  const driverIc = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.005, 0.022)), blackBoardMat);
  driverIc.position.set(0.042, waveshareY + 0.005, 0.022);
  waveshareGroup.add(driverIc);

  const inductorCoil = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.01, 0.016)), darkAcrylicMat);
  inductorCoil.position.set(0.062, waveshareY + 0.007, -0.028);
  waveshareGroup.add(inductorCoil);

  const capGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 12));
  [-0.015, 0.015].forEach((cz) => {
    const cap = new THREE.Mesh(capGeo, brushedSilverMat);
    cap.position.set(0.068, waveshareY + 0.008, -0.005 + cz);
    waveshareGroup.add(cap);
  });

  // 4 Battery indicator status LEDs along rear edge
  const ledChipGeo = trackGeo(new THREE.BoxGeometry(0.004, 0.003, 0.003));
  for (let l = 0; l < 4; l++) {
    const led = new THREE.Mesh(ledChipGeo, l < 3 ? statusLedGreenMat : statusLedAmberMat);
    led.position.set(-0.022 + l * 0.008, waveshareY + 0.0045, -0.073);
    waveshareGroup.add(led);
  }

  // Rear slide switch (ON/OFF) & Barrel Jack
  const switchBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.01, 0.012)), brushedSilverMat);
  switchBody.position.set(-0.052, waveshareY + 0.008, -0.072);
  waveshareGroup.add(switchBody);

  const switchKnob = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.008, 0.006, 0.008)), darkAcrylicMat);
  switchKnob.position.set(-0.048, waveshareY + 0.015, -0.072);
  waveshareGroup.add(switchKnob);

  const barrelJack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.014, 0.018)), blackBoardMat);
  barrelJack.position.set(0.056, waveshareY + 0.009, -0.068);
  waveshareGroup.add(barrelJack);

  const barrelPin = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.002, 0.002, 0.006, 8)).rotateX(Math.PI / 2),
    brassMat
  );
  barrelPin.position.set(0.056, waveshareY + 0.009, -0.076);
  waveshareGroup.add(barrelPin);

  // Female 40-pin pass-through header aligning directly with Jetson Nano GPIO
  const femaleGpio = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.098, 0.012, 0.012)), blackBoardMat);
  femaleGpio.position.set(0, waveshareY + 0.009, -0.037);
  waveshareGroup.add(femaleGpio);

  // OLED screen bezel + glass screen
  const oledBezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.008, 0.024)), darkAcrylicMat);
  oledBezel.position.set(0.005, waveshareY + 0.006, -0.065);
  waveshareGroup.add(oledBezel);

  const oledScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.054, 0.018)), oledScreenMat);
  oledScreen.rotation.x = -Math.PI / 2 + 0.12;
  oledScreen.rotation.y = Math.PI;
  oledScreen.position.set(0.005, waveshareY + 0.011, -0.065);
  waveshareGroup.add(oledScreen);

  // Side RJ45 Ethernet, 2x Dual USB 3.0 & HDMI ports
  const portGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.025, 0.024));
  const tongueGeo = trackGeo(new THREE.BoxGeometry(0.004, 0.004, 0.015));
  [-0.04, -0.005, 0.03, 0.062].forEach((pz, idx) => {
    const p = new THREE.Mesh(portGeo, brushedSilverMat);
    p.position.set(-0.074, waveshareY + 0.022, pz);
    waveshareGroup.add(p);

    if (idx === 1 || idx === 2) {
      const t1 = new THREE.Mesh(tongueGeo, usbBlueTongueMat);
      t1.position.set(-0.086, waveshareY + 0.017, pz);
      const t2 = new THREE.Mesh(tongueGeo, usbBlueTongueMat);
      t2.position.set(-0.086, waveshareY + 0.028, pz);
      waveshareGroup.add(t1, t2);
    } else if (idx === 0) {
      // Ethernet link LEDs
      const eLed1 = new THREE.Mesh(ledChipGeo, statusLedGreenMat);
      eLed1.position.set(-0.088, waveshareY + 0.03, pz - 0.006);
      const eLed2 = new THREE.Mesh(ledChipGeo, statusLedAmberMat);
      eLed2.position.set(-0.088, waveshareY + 0.03, pz + 0.006);
      waveshareGroup.add(eLed1, eLed2);
    }
  });

  // ------------------------------------------------------------------
  // 6. JETSON NANO (SOM P3448, khe SO-DIMM, microSD, cổng ZIF CSI, 40-pin GPIO, tản nhiệt & quạt PWM)
  // ------------------------------------------------------------------
  const jetsonGroup = new THREE.Group();
  const jetsonBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.132, 0.006, 0.105)), jetsonPcbMat);
  jetsonBoard.position.set(0, jetsonY, 0.005);
  jetsonGroup.add(jetsonBoard);

  // P3448 SOM module + DDR4 SO-DIMM silver retention latches
  const somCard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.094, 0.004, 0.068)), somGreenPcbMat);
  somCard.position.set(0.005, jetsonY + 0.006, 0.005);
  jetsonGroup.add(somCard);

  const latchGeo = trackGeo(new THREE.BoxGeometry(0.005, 0.008, 0.042));
  [-1, 1].forEach((side) => {
    const latch = new THREE.Mesh(latchGeo, brushedSilverMat);
    latch.position.set(0.005 + side * 0.048, jetsonY + 0.008, 0.002);
    jetsonGroup.add(latch);
  });

  // MicroSD card slot + inserted blue/black microSD chip on rear edge
  const sdSlot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.004, 0.016)), brushedSilverMat);
  sdSlot.position.set(0.036, jetsonY + 0.004, -0.045);
  jetsonGroup.add(sdSlot);

  const sdCard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.002, 0.008)), usbBlueTongueMat);
  sdCard.position.set(0.036, jetsonY + 0.004, -0.055);
  jetsonGroup.add(sdCard);

  // MIPI CSI-2 white/black ZIF latch connector on front edge where white ribbon terminates
  const csiSocketBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.007, 0.008)), whitePlugMat);
  csiSocketBody.position.set(0, jetsonY + 0.007, 0.048);
  jetsonGroup.add(csiSocketBody);

  const csiLatch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.004, 0.004)), blackBoardMat);
  csiLatch.position.set(0, jetsonY + 0.011, 0.048);
  jetsonGroup.add(csiLatch);

  // 40-pin GPIO plastic base + 40 actual brass gold pins
  const gpioStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.098, 0.006, 0.012)), blackBoardMat);
  gpioStrip.position.set(0, jetsonY + 0.006, -0.042);
  jetsonGroup.add(gpioStrip);

  const pinGeo = trackGeo(new THREE.BoxGeometry(0.0022, 0.014, 0.0022));
  const gpioPins = new THREE.InstancedMesh(pinGeo, brassMat, 40);
  for (let col = 0; col < 20; col++) {
    for (let row = 0; row < 2; row++) {
      dummy.position.set(-0.045 + col * 0.0047, jetsonY + 0.014, -0.0445 + row * 0.005);
      dummy.updateMatrix();
      gpioPins.setMatrixAt(col * 2 + row, dummy.matrix);
    }
  }
  gpioPins.instanceMatrix.needsUpdate = true;
  gpioPins.computeBoundingSphere();
  jetsonGroup.add(gpioPins);

  // Black finned heatsink (11 fins)
  const heatsinkBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.088, 0.016, 0.072)), heatsinkMat);
  heatsinkBlock.position.set(0.005, jetsonY + 0.012, 0.005);
  jetsonGroup.add(heatsinkBlock);

  const finGeo = trackGeo(new THREE.BoxGeometry(0.088, 0.016, 0.0026));
  for (let f = -5; f <= 5; f++) {
    const fin = new THREE.Mesh(finGeo, heatsinkMat);
    fin.position.set(0.005, jetsonY + 0.026, 0.005 + f * 0.0064);
    jetsonGroup.add(fin);
  }

  // PWM Cooling Fan Shroud + 4 mounting screws + 4-pin PWM wire + 7-blade impeller
  const fanHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.054, 0.012, 0.054)), darkAcrylicMat);
  fanHousing.position.set(0.005, jetsonY + 0.04, 0.005);
  jetsonGroup.add(fanHousing);

  const fanScrewGeo = trackGeo(new THREE.CylinderGeometry(0.0026, 0.0026, 0.003, 8));
  [
    [-0.021, -0.021],
    [0.021, -0.021],
    [-0.021, 0.021],
    [0.021, 0.021],
  ].forEach(([fx, fz]) => {
    const fs = new THREE.Mesh(fanScrewGeo, brushedSilverMat);
    fs.position.set(0.005 + fx, jetsonY + 0.047, 0.005 + fz);
    jetsonGroup.add(fs);
  });

  const fanWireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, jetsonY + 0.042, -0.012),
    new THREE.Vector3(0.055, jetsonY + 0.028, -0.024),
    new THREE.Vector3(0.056, jetsonY + 0.006, -0.024),
  ]);
  const fanWire = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(fanWireCurve, 10, 0.0016, 5, false)),
    yellowWireMat
  );
  jetsonGroup.add(fanWire);

  const coolingFanBlades = new THREE.Group();
  coolingFanBlades.position.set(0.005, jetsonY + 0.041, 0.005);
  const fanHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 14)), blackBoardMat);
  coolingFanBlades.add(fanHub);
  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.002, 0.007));
  for (let b = 0; b < 7; b++) {
    const bladeWrap = new THREE.Group();
    bladeWrap.rotation.y = (b / 7) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, darkAcrylicMat);
    blade.position.x = 0.015;
    blade.rotation.x = 0.42;
    bladeWrap.add(blade);
    coolingFanBlades.add(bladeWrap);
  }
  jetsonGroup.add(coolingFanBlades);

  // Upper hex brass standoffs supporting LiDAR plate
  const upperStandoffGeo = trackGeo(new THREE.CylinderGeometry(0.005, 0.005, lidarPlateY - waveshareY, 6));
  [
    [-0.058, -0.05],
    [0.058, -0.05],
    [-0.058, 0.05],
    [0.058, 0.05],
  ].forEach(([sx, sz]) => {
    const st = new THREE.Mesh(upperStandoffGeo, brassMat);
    st.position.set(sx, (waveshareY + lidarPlateY) / 2, sz);
    jetsonGroup.add(st);
  });

  // ------------------------------------------------------------------
  // 7. RPLIDAR A1 360° LASER SCANNER + DÂY ĐAI + CÁP UART + TIA LAZER ĐỎ QUAY THEO RADAR
  // ------------------------------------------------------------------
  const rplidarGroup = new THREE.Group();
  const topPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.134, 0.006, 0.128)), blackBoardMat);
  topPlate.position.set(0, lidarPlateY, 0);
  rplidarGroup.add(topPlate);

  // Brass top cap locknuts securing LiDAR bridge plate onto standoffs
  [
    [-0.058, -0.05],
    [0.058, -0.05],
    [-0.058, 0.05],
    [0.058, 0.05],
  ].forEach(([sx, sz]) => {
    const nut = new THREE.Mesh(hexNutGeo, brassMat);
    nut.position.set(sx, lidarPlateY + 0.004, sz);
    rplidarGroup.add(nut);
  });

  const lidarSpacerGeo = trackGeo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.038, 8));
  [
    [-0.045, -0.042],
    [0.045, -0.042],
    [-0.045, 0.042],
    [0.045, 0.042],
  ].forEach(([sx, sz]) => {
    const sp = new THREE.Mesh(lidarSpacerGeo, darkAcrylicMat);
    sp.position.set(sx, lidarPlateY + 0.019, sz);
    rplidarGroup.add(sp);
  });

  // Silver LiDAR drive motor underneath turret + pulley wheel & rubber belt
  const lidarMotor = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.036, 20)),
    brushedSilverMat
  );
  lidarMotor.position.set(0, lidarPlateY + 0.021, -0.032);
  rplidarGroup.add(lidarMotor);

  const lidarBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.096, 0.01, 0.122)), lidarBodyMat);
  lidarBase.position.set(0, lidarPlateY + 0.042, -0.004);
  rplidarGroup.add(lidarBase);

  // Rear UART / USB-TTL adapter PCB & USB cable curving down toward Jetson USB 3.0 port
  const lidarUartPcb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.005, 0.02)), terminalGreenMat);
  lidarUartPcb.position.set(-0.026, lidarPlateY + 0.041, -0.068);
  rplidarGroup.add(lidarUartPcb);

  const lidarUsbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.026, lidarPlateY + 0.041, -0.078),
    new THREE.Vector3(-0.088, lidarPlateY + 0.02, -0.076),
    new THREE.Vector3(-0.098, jetsonY + 0.018, -0.01),
    new THREE.Vector3(-0.084, waveshareY + 0.024, -0.005),
  ]);
  const lidarUsbCable = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(lidarUsbCurve, 22, 0.0024, 6, false)),
    blackWireMat
  );
  rplidarGroup.add(lidarUsbCable);

  // Side belt pulley wheel on rear of LiDAR housing
  const pulleyWheel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 18)),
    darkAcrylicMat
  );
  pulleyWheel.position.set(0, lidarPlateY + 0.05, -0.046);
  rplidarGroup.add(pulleyWheel);

  const pulleyCenterPin = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.012, 12)),
    brushedSilverMat
  );
  pulleyCenterPin.position.set(0, lidarPlateY + 0.05, -0.046);
  rplidarGroup.add(pulleyCenterPin);

  // Rubber belt connecting pulley to turret
  const beltCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.014, lidarPlateY + 0.05, -0.046),
      new THREE.Vector3(-0.05, lidarPlateY + 0.05, 0.014),
      new THREE.Vector3(0, lidarPlateY + 0.05, 0.066),
      new THREE.Vector3(0.05, lidarPlateY + 0.05, 0.014),
      new THREE.Vector3(0.014, lidarPlateY + 0.05, -0.046),
    ],
    true
  );
  const driveBelt = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(beltCurve, 28, 0.0022, 6, true)), blackBoardMat);
  rplidarGroup.add(driveBelt);

  // Rotating 360° LiDAR turret + Red Laser Emitter & Rotating Red Laser Beam
  const lidarSpinner = new THREE.Group();
  lidarSpinner.position.set(0, lidarPlateY + 0.068, 0.014);

  const turretDrum = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.042, 36)),
    lidarBodyMat
  );
  lidarSpinner.add(turretDrum);

  const turretCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.002, 36)),
    lidarCapMat
  );
  turretCap.position.y = 0.0215;
  turretCap.rotation.y = Math.PI;
  lidarSpinner.add(turretCap);

  const turretTopRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.042, 0.0025, 8, 32)).rotateX(Math.PI / 2),
    darkAcrylicMat
  );
  turretTopRing.position.y = 0.021;
  lidarSpinner.add(turretTopRing);

  // Twin optical windows: laser transmitter (center) + receiver CMOS lens (angled)
  const emitterMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff2222 }));
  const turretLens = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.012, 0.012)), emitterMat);
  turretLens.position.set(-0.012, 0, 0.053);
  lidarSpinner.add(turretLens);

  const receiverLens = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 16)).rotateX(Math.PI / 2),
    lensGlassMat
  );
  receiverLens.position.set(0.015, 0, 0.052);
  lidarSpinner.add(receiverLens);

  // Rotating Red Laser Beam
  const laserBeamGeo = trackGeo(new THREE.CylinderGeometry(0.0025, 0.0025, 1, 8));
  laserBeamGeo.rotateX(Math.PI / 2);
  laserBeamGeo.translate(0, 0, 0.5);
  const laserBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff1e1e,
      transparent: true,
      opacity: 0.92,
    })
  );
  const laserBeam = new THREE.Mesh(laserBeamGeo, laserBeamMat);
  laserBeam.position.set(0, 0, 0.058);
  lidarSpinner.add(laserBeam);

  const sweepShape = new THREE.Shape();
  sweepShape.moveTo(0, 0);
  sweepShape.absarc(0, 0, 1, Math.PI / 2 - 0.55, Math.PI / 2, false);
  sweepShape.closePath();
  const sweepGeo = trackGeo(new THREE.ShapeGeometry(sweepShape, 16));
  sweepGeo.rotateX(-Math.PI / 2);
  const laserSweepFan = new THREE.Mesh(
    sweepGeo,
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  laserSweepFan.position.set(0, 0, 0.058);
  lidarSpinner.add(laserSweepFan);

  const laserHitDot = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.014, 12, 10)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b3b }))
  );
  laserHitDot.position.set(0, 0, 1.5);
  lidarSpinner.add(laserHitDot);

  rplidarGroup.add(lidarSpinner);

  // ------------------------------------------------------------------
  // 8. CAMERA IMX219 & FRONT GREEN BRACKET + ZIF LATCH + WHITE CSI CABLE
  // ------------------------------------------------------------------
  const cameraGroup = new THREE.Group();

  const bracketFoot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.054, 0.005, 0.036)), brightGreenBracketMat);
  bracketFoot.position.set(0, basePlateY + 0.005, 0.135);
  cameraGroup.add(bracketFoot);

  const bracketArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.098, 0.005)), brightGreenBracketMat);
  bracketArm.position.set(0, basePlateY + 0.054, 0.148);
  bracketArm.rotation.x = -0.08;
  cameraGroup.add(bracketArm);

  // 4 small M2 brass standoffs spacing IMX219 PCB off the green bracket
  const camSpacerGeo = trackGeo(new THREE.CylinderGeometry(0.0022, 0.0022, 0.008, 8)).rotateX(Math.PI / 2);
  [
    [-0.014, -0.014],
    [0.014, -0.014],
    [-0.014, 0.014],
    [0.014, 0.014],
  ].forEach(([cx, cy]) => {
    const sp = new THREE.Mesh(camSpacerGeo, brassMat);
    sp.position.set(cx, basePlateY + 0.092 + cy, 0.152);
    cameraGroup.add(sp);
  });

  const camPcb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.038, 0.005)), brightGreenBracketMat);
  camPcb.position.set(0, basePlateY + 0.092, 0.156);
  cameraGroup.add(camPcb);

  // Orange Kapton sensor flex ribbon bridging lens holder & PCB
  const kaptonFlex = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.022, 0.002)), copperFlexMat);
  kaptonFlex.position.set(0, basePlateY + 0.084, 0.159);
  cameraGroup.add(kaptonFlex);

  const camHolder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.026, 0.01)), blackBoardMat);
  camHolder.position.set(0, basePlateY + 0.092, 0.162);
  cameraGroup.add(camHolder);

  const camBarrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.013, 0.015, 0.018, 22)).rotateX(Math.PI / 2),
    darkAcrylicMat
  );
  camBarrel.position.set(0, basePlateY + 0.092, 0.171);
  cameraGroup.add(camBarrel);

  const camGlass = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0105, 16, 12)), lensGlassMat);
  camGlass.scale.set(1, 1, 0.55);
  camGlass.position.set(0, basePlateY + 0.092, 0.179);
  cameraGroup.add(camGlass);

  // White ZIF connector on back of camera PCB
  const camZif = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.007, 0.005)), whitePlugMat);
  camZif.position.set(0, basePlateY + 0.109, 0.154);
  cameraGroup.add(camZif);

  // White flat CSI ribbon cable connecting camera ZIF up to Jetson Nano CSI ZIF latch
  const ribbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, basePlateY + 0.11, 0.156),
    new THREE.Vector3(0, basePlateY + 0.195, 0.145),
    new THREE.Vector3(0, jetsonY + 0.042, 0.078),
    new THREE.Vector3(0, jetsonY + 0.01, 0.048),
  ]);
  const ribbonMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(ribbonCurve, 22, 0.003, 6, false)),
    whiteRibbonMat
  );
  ribbonMesh.scale.set(4.8, 0.24, 1);
  cameraGroup.add(ribbonMesh);

  const sensorConeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x76b900,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const sensorConeGeo = trackGeo(new THREE.ConeGeometry(0.32, 0.65, 24, 1, true));
  sensorConeGeo.translate(0, -0.325, 0);
  sensorConeGeo.rotateX(-Math.PI / 2);
  const sensorConeMesh = new THREE.Mesh(sensorConeGeo, sensorConeMat);
  sensorConeMesh.position.set(0, basePlateY + 0.092, 0.182);
  sensorConeMesh.rotation.x = 0.12;
  cameraGroup.add(sensorConeMesh);

  // ------------------------------------------------------------------
  // 9. DUAL WIFI ANTENNAS (Khớp đồng SMA, khớp gập & dây đồng trục IPEX)
  // ------------------------------------------------------------------
  const wifiGroup = new THREE.Group();
  [-1, 1].forEach((side) => {
    const smaNut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.018, 6)), brassMat);
    smaNut.position.set(side * 0.105, basePlateY + 0.008, -0.118);
    wifiGroup.add(smaNut);

    const antBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.007, 0.008, 0.028, 12)), antennaMat);
    antBase.position.set(side * 0.105, basePlateY + 0.028, -0.118);
    wifiGroup.add(antBase);

    const knuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.016, 0.012)), antennaMat);
    knuckle.position.set(side * 0.105, basePlateY + 0.044, -0.118);
    wifiGroup.add(knuckle);

    const antMast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0038, 0.0068, 0.185, 14)), antennaMat);
    antMast.position.set(side * 0.105, basePlateY + 0.138, -0.118);
    wifiGroup.add(antMast);

    // Thin black coaxial cable curving from SMA connector under plate up to Jetson M.2 card
    const coaxCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.105, basePlateY - 0.012, -0.118),
      new THREE.Vector3(side * 0.088, basePlateY + 0.02, -0.135),
      new THREE.Vector3(side * 0.032, jetsonY + 0.01, -0.045),
    ]);
    const coaxMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(coaxCurve, 14, 0.0014, 5, false)),
      antennaMat
    );
    wifiGroup.add(coaxMesh);
  });

  const parts: Record<JetBotComponentId, THREE.Group> = {
    rplidar: rplidarGroup,
    jetson_nano: jetsonGroup,
    camera_imx219: cameraGroup,
    waveshare_board: waveshareGroup,
    chassis: chassisGroup,
    motors_wheels: motorsGroup,
    caster_wheel: casterGroup,
    power_bank: powerGroup,
    wifi_antennas: wifiGroup,
  };

  const basePositions: Record<JetBotComponentId, THREE.Vector3> = {
    rplidar: new THREE.Vector3(),
    jetson_nano: new THREE.Vector3(),
    camera_imx219: new THREE.Vector3(),
    waveshare_board: new THREE.Vector3(),
    chassis: new THREE.Vector3(),
    motors_wheels: new THREE.Vector3(),
    caster_wheel: new THREE.Vector3(),
    power_bank: new THREE.Vector3(),
    wifi_antennas: new THREE.Vector3(),
  };

  (Object.keys(parts) as JetBotComponentId[]).forEach((id) => {
    const grp = parts[id];
    tagComponent(grp, id, clickableMeshes);
    root.add(grp);
  });

  // ------------------------------------------------------------------
  // 10. EXPLODED ASSEMBLY LINKAGE GUIDES (Đường dẫn cơ khí & cáp nối giữa các tầng)
  // ------------------------------------------------------------------
  const linkageAnchors: LinkageAnchor[] = [
    // 4 Standoff alignment pillars: Chassis -> Waveshare -> Jetson -> RPLIDAR
    {
      fromPart: 'chassis',
      fromLocal: new THREE.Vector3(-0.075, basePlateY + 0.004, -0.075),
      toPart: 'waveshare_board',
      toLocal: new THREE.Vector3(-0.075, waveshareY - 0.003, -0.075),
    },
    {
      fromPart: 'chassis',
      fromLocal: new THREE.Vector3(0.075, basePlateY + 0.004, 0.075),
      toPart: 'waveshare_board',
      toLocal: new THREE.Vector3(0.075, waveshareY - 0.003, 0.075),
    },
    {
      fromPart: 'waveshare_board',
      fromLocal: new THREE.Vector3(-0.058, waveshareY + 0.004, -0.05),
      toPart: 'jetson_nano',
      toLocal: new THREE.Vector3(-0.058, jetsonY - 0.003, -0.05),
    },
    {
      fromPart: 'waveshare_board',
      fromLocal: new THREE.Vector3(0.058, waveshareY + 0.004, 0.05),
      toPart: 'jetson_nano',
      toLocal: new THREE.Vector3(0.058, jetsonY - 0.003, 0.05),
    },
    {
      fromPart: 'jetson_nano',
      fromLocal: new THREE.Vector3(-0.058, lidarPlateY - 0.003, -0.05),
      toPart: 'rplidar',
      toLocal: new THREE.Vector3(-0.058, lidarPlateY + 0.002, -0.05),
    },
    {
      fromPart: 'jetson_nano',
      fromLocal: new THREE.Vector3(0.058, lidarPlateY - 0.003, 0.05),
      toPart: 'rplidar',
      toLocal: new THREE.Vector3(0.058, lidarPlateY + 0.002, 0.05),
    },
    // RPLIDAR USB-UART cable -> Jetson/Waveshare USB port
    {
      fromPart: 'rplidar',
      fromLocal: new THREE.Vector3(-0.026, lidarPlateY + 0.04, -0.076),
      toPart: 'waveshare_board',
      toLocal: new THREE.Vector3(-0.082, waveshareY + 0.024, -0.005),
    },
    // Camera CSI ribbon -> Jetson CSI ZIF socket + Bracket -> Chassis front
    {
      fromPart: 'camera_imx219',
      fromLocal: new THREE.Vector3(0, jetsonY + 0.01, 0.048),
      toPart: 'jetson_nano',
      toLocal: new THREE.Vector3(0, jetsonY + 0.01, 0.048),
    },
    {
      fromPart: 'camera_imx219',
      fromLocal: new THREE.Vector3(0, basePlateY + 0.004, 0.135),
      toPart: 'chassis',
      toLocal: new THREE.Vector3(0, basePlateY + 0.004, 0.135),
    },
    // Motor harnesses -> Waveshare M1/M2 terminals
    {
      fromPart: 'motors_wheels',
      fromLocal: new THREE.Vector3(-0.064, waveshareY + 0.004, 0.06),
      toPart: 'waveshare_board',
      toLocal: new THREE.Vector3(-0.064, waveshareY + 0.004, 0.06),
    },
    {
      fromPart: 'motors_wheels',
      fromLocal: new THREE.Vector3(0.064, waveshareY + 0.004, 0.06),
      toPart: 'waveshare_board',
      toLocal: new THREE.Vector3(0.064, waveshareY + 0.004, 0.06),
    },
    // Battery power cable -> Waveshare board
    {
      fromPart: 'power_bank',
      fromLocal: new THREE.Vector3(0.062, waveshareY - 0.002, -0.052),
      toPart: 'waveshare_board',
      toLocal: new THREE.Vector3(0.062, waveshareY - 0.002, -0.052),
    },
    // Casters -> Front & Rear chassis plates
    {
      fromPart: 'caster_wheel',
      fromLocal: new THREE.Vector3(0, basePlateY - 0.004, 0.125),
      toPart: 'chassis',
      toLocal: new THREE.Vector3(0, basePlateY - 0.004, 0.125),
    },
    {
      fromPart: 'caster_wheel',
      fromLocal: new THREE.Vector3(0, basePlateY - 0.004, -0.125),
      toPart: 'chassis',
      toLocal: new THREE.Vector3(0, basePlateY - 0.004, -0.125),
    },
    // Wi-Fi Antennas -> Chassis SMA bulkheads + Coax to Jetson
    {
      fromPart: 'wifi_antennas',
      fromLocal: new THREE.Vector3(-0.105, basePlateY + 0.004, -0.118),
      toPart: 'chassis',
      toLocal: new THREE.Vector3(-0.105, basePlateY + 0.004, -0.118),
    },
    {
      fromPart: 'wifi_antennas',
      fromLocal: new THREE.Vector3(0.105, basePlateY + 0.004, -0.118),
      toPart: 'chassis',
      toLocal: new THREE.Vector3(0.105, basePlateY + 0.004, -0.118),
    },
  ];

  const guidePositions = new Float32Array(linkageAnchors.length * 6);
  const guideGeo = trackGeo(new THREE.BufferGeometry());
  guideGeo.setAttribute('position', new THREE.BufferAttribute(guidePositions, 3));
  const guideMat = trackMat(
    new THREE.LineDashedMaterial({
      color: 0x76b900,
      dashSize: 0.018,
      gapSize: 0.012,
      transparent: true,
      opacity: 0,
    })
  );
  const guideLines = new THREE.LineSegments(guideGeo, guideMat);
  guideLines.frustumCulled = false;
  guideLines.visible = false;
  root.add(guideLines);

  // Never raycast or cast shadows from laser/FOV cones
  [sensorConeMesh, laserBeam, laserSweepFan, laserHitDot].forEach((m) => {
    m.layers.disable(1);
    m.castShadow = false;
    m.receiveShadow = false;
  });

  const setHighlight = (selected: JetBotComponentId | null, hovered: JetBotComponentId | null) => {
    (Object.keys(parts) as JetBotComponentId[]).forEach((id) => {
      const isSelected = id === selected;
      const isHovered = id === hovered;
      parts[id].traverse((obj) => {
        if (
          (obj as THREE.Mesh).isMesh &&
          obj !== sensorConeMesh &&
          obj !== laserBeam &&
          obj !== laserSweepFan &&
          obj !== laserHitDot &&
          obj !== bmsLed
        ) {
          const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat && 'emissive' in mat) {
            if (isSelected) {
              mat.emissive.setHex(0x4d7c0f);
              mat.emissiveIntensity = 0.78;
            } else if (isHovered) {
              mat.emissive.setHex(0x284700);
              mat.emissiveIntensity = 0.42;
            } else {
              mat.emissive.setHex(0x000000);
              mat.emissiveIntensity = 0;
            }
          }
        }
      });
    });
  };

  let currentExplode = 0;
  const specById = Object.fromEntries(JETBOT_COMPONENTS.map((c) => [c.id, c])) as Record<
    JetBotComponentId,
    (typeof JETBOT_COMPONENTS)[number]
  >;

  const updateExplode = (targetFactor: number, delta: number) => {
    currentExplode = THREE.MathUtils.damp(currentExplode, targetFactor, 7, delta);
    (Object.keys(parts) as JetBotComponentId[]).forEach((id) => {
      const [ox, oy, oz] = specById[id].explodedOffset;
      const grp = parts[id];
      const base = basePositions[id];
      grp.position.set(
        base.x + ox * currentExplode,
        base.y + oy * currentExplode,
        base.z + oz * currentExplode
      );
    });

    if (currentExplode > 0.02) {
      guideLines.visible = true;
      guideMat.opacity = Math.min(0.75, currentExplode * 0.9);
      const posAttr = guideGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < linkageAnchors.length; i++) {
        const a = linkageAnchors[i];
        const pFrom = parts[a.fromPart].position;
        const pTo = parts[a.toPart].position;
        posAttr.setXYZ(
          i * 2,
          pFrom.x + a.fromLocal.x,
          pFrom.y + a.fromLocal.y,
          pFrom.z + a.fromLocal.z
        );
        posAttr.setXYZ(
          i * 2 + 1,
          pTo.x + a.toLocal.x,
          pTo.y + a.toLocal.y,
          pTo.z + a.toLocal.z
        );
      }
      posAttr.needsUpdate = true;
      guideLines.computeLineDistances();
    } else {
      guideLines.visible = false;
    }
  };

  const updateLaserLength = (distanceMeters: number) => {
    const len = THREE.MathUtils.clamp(distanceMeters, 0.15, 4.8);
    laserBeam.scale.set(1, 1, len);
    laserSweepFan.scale.set(Math.min(len, 1.4), 1, Math.min(len, 1.4));
    laserHitDot.position.set(0, 0, 0.058 + len);
  };

  const dispose = () => {
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
    disposableTexs.forEach((t) => t.dispose());
  };

  return {
    root,
    parts,
    basePositions,
    leftWheel,
    rightWheel,
    casterSwivelFront,
    casterSwivelRear,
    lidarSpinner,
    coolingFanBlades,
    laserBeam,
    laserSweepFan,
    laserHitDot,
    sensorConeMesh,
    sensorConeMat,
    oled,
    clickableMeshes,
    setHighlight,
    updateExplode,
    updateLaserLength,
    dispose,
  };
}
