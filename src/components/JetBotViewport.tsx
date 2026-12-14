import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { JETBOT_COMPONENTS } from '../data/jetbotComponents';
import { buildJetBotRig } from '../three/jetbotModel';
import { createInitialSimState, JetBotSimState, stepJetBotSimulation } from '../three/jetbotPhysics';
import { ARENA_HALF_SIZE, buildLabArena } from '../three/labArena';
import {
  BotMode,
  CameraPreset,
  JetBotComponentId,
  JetBotTelemetry,
  ManualInputState,
  ScriptMotorCommand,
} from '../types/jetbot';

interface JetBotViewportProps {
  mode: BotMode;
  explodeFactor: number;
  selectedComponent: JetBotComponentId | null;
  cameraPreset: CameraPreset;
  aiSpeedScale: number;
  manualInput: ManualInputState;
  scriptCommand: ScriptMotorCommand;
  resetToken: number;
  isPaused: boolean;
  onSelectComponent: (id: JetBotComponentId) => void;
  onTelemetry: (t: JetBotTelemetry) => void;
  onCameraPresetChange: (preset: CameraPreset) => void;
  onTargetPosChange?: (pos: { x: number; z: number }) => void;
}

const MODE_OLED_LABEL: Record<BotMode, string> = {
  manual: 'MANUAL',
  obstacle_avoidance: 'AVOID AI',
  line_following: 'LINE PID',
  object_following: 'TRACKING',
  script: 'PY CODE',
};

// Pre-allocated math helpers outside render loop
const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();

export function JetBotViewport({
  mode,
  explodeFactor,
  selectedComponent,
  cameraPreset,
  aiSpeedScale,
  manualInput,
  scriptCommand,
  resetToken,
  isPaused,
  onSelectComponent,
  onTelemetry,
  onCameraPresetChange,
  onTargetPosChange,
}: JetBotViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Store latest React props in refs so WebGL scene never tears down on UI updates
  const propsRef = useRef({
    mode,
    explodeFactor,
    selectedComponent,
    cameraPreset,
    aiSpeedScale,
    manualInput,
    scriptCommand,
    isPaused,
    onSelectComponent,
    onTelemetry,
    onCameraPresetChange,
    onTargetPosChange,
  });
  propsRef.current = {
    mode,
    explodeFactor,
    selectedComponent,
    cameraPreset,
    aiSpeedScale,
    manualInput,
    scriptCommand,
    isPaused,
    onSelectComponent,
    onTelemetry,
    onCameraPresetChange,
    onTargetPosChange,
  };

  const simRef = useRef<JetBotSimState>(createInitialSimState());
  const targetPosRef = useRef<{ x: number; z: number }>({ x: 1.75, z: 1.45 });
  const cameraTransitionActiveRef = useRef<boolean>(true);
  const lastPresetRef = useRef<CameraPreset>(cameraPreset);
  const lastSelectedRef = useRef<JetBotComponentId | null>(selectedComponent);

  // Trigger camera glide when preset or inspected component changes
  useEffect(() => {
    if (lastPresetRef.current !== cameraPreset) {
      lastPresetRef.current = cameraPreset;
      cameraTransitionActiveRef.current = true;
    }
  }, [cameraPreset]);

  useEffect(() => {
    if (lastSelectedRef.current !== selectedComponent) {
      lastSelectedRef.current = selectedComponent;
      if (selectedComponent && propsRef.current.cameraPreset === 'detail') {
        cameraTransitionActiveRef.current = true;
      }
    }
  }, [selectedComponent]);

  // Reset bot position & state when user clicks Reset
  useEffect(() => {
    if (resetToken === 0) return;
    const s = simRef.current;
    if (propsRef.current.mode === 'line_following') {
      // Place cleanly on the track curve facing tangent
      s.x = 2.65;
      s.z = 0;
      s.headingRad = 0;
    } else {
      s.x = 0;
      s.z = 0;
      s.headingRad = 0;
    }
    s.linearSpeed = 0;
    s.angularSpeed = 0;
    s.avoidTimer = 0;
    s.prevTrackError = 0;
    targetPosRef.current = { x: 1.75, z: 1.45 };
    propsRef.current.onTargetPosChange?.({ ...targetPosRef.current });
  }, [resetToken]);

  // Reposition smoothly near track start when switching into line_following if far away
  useEffect(() => {
    if (mode === 'line_following') {
      const s = simRef.current;
      const distFromOrigin = Math.hypot(s.x, s.z);
      if (distFromOrigin < 0.8) {
        s.x = 2.65;
        s.z = 0;
        s.headingRad = 0;
      }
    }
  }, [mode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Detect software WebGL (SwiftShader / llvmpipe / WARP)
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('Trình duyệt không hỗ trợ WebGL để hiển thị mô phỏng 3D.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // 2. Scene, Camera & Environment Map
    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0x0b1017);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0x0b1017, 0.048);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.05,
      60
    );
    camera.position.set(0.72, 0.55, 0.88);

    // 3. Studio 3-Point Lighting Rig (<= 3 shadow casters)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.85);
    keyLight.position.set(4.5, 7.5, 4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 22;
    const d = 5.8;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-4.5, 3.5, -5.0);
    scene.add(rimLight);

    // 4. Build Lab Arena & JetBot Rig
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const arena = buildLabArena(maxAnisotropy);
    scene.add(arena.group);

    const jetbot = buildJetBotRig(maxAnisotropy, isSoftwareGl);
    scene.add(jetbot.root);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 0.32;
    controls.maxDistance = 12;
    controls.target.set(0, 0.12, 0);

    controls.addEventListener('start', () => {
      const preset = propsRef.current.cameraPreset;
      if (preset === 'orbit' || preset === 'detail' || preset === 'top') {
        cameraTransitionActiveRef.current = false;
      }
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 5. Raycaster for component picking & target beacon placement
    const raycaster = new THREE.Raycaster();
    let hoveredId: JetBotComponentId | null = null;
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const getPointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      getPointerNdc(e.clientX, e.clientY);
      raycaster.layers.set(1);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(jetbot.clickableMeshes, false);

      if (hits.length > 0) {
        const compId = hits[0].object.userData.componentId as JetBotComponentId | undefined;
        hoveredId = compId ?? null;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoveredId = null;
        renderer.domElement.style.cursor = propsRef.current.mode === 'object_following' ? 'crosshair' : 'grab';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const distMoved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (distMoved > 6) return; // Ignore orbit drags

      getPointerNdc(e.clientX, e.clientY);
      raycaster.layers.set(1);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(jetbot.clickableMeshes, false);

      if (hits.length > 0) {
        const compId = hits[0].object.userData.componentId as JetBotComponentId | undefined;
        if (compId) {
          propsRef.current.onSelectComponent(compId);
          return;
        }
      }

      // If in Object Following mode and clicked floor, place Target Beacon there
      if (propsRef.current.mode === 'object_following') {
        raycaster.layers.set(0);
        raycaster.setFromCamera(_pointerNdc, camera);
        const floorHits = raycaster.intersectObject(arena.floorMesh, false);
        if (floorHits.length > 0) {
          const pt = floorHits[0].point;
          const clampedX = THREE.MathUtils.clamp(pt.x, -ARENA_HALF_SIZE + 0.35, ARENA_HALF_SIZE - 0.35);
          const clampedZ = THREE.MathUtils.clamp(pt.z, -ARENA_HALF_SIZE + 0.35, ARENA_HALF_SIZE - 0.35);
          targetPosRef.current = { x: clampedX, z: clampedZ };
          propsRef.current.onTargetPosChange?.({ x: clampedX, z: clampedZ });
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize observer handles both window resize and side panel collapse/expand cleanly
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    const resizeObserver = new ResizeObserver(() => onResize());
    resizeObserver.observe(container);

    // 6. Simulation & Render Loop with Software-WebGL Pacing
    const clock = new THREE.Clock();
    const specMap = Object.fromEntries(JETBOT_COMPONENTS.map((c) => [c.id, c])) as Record<
      JetBotComponentId,
      (typeof JETBOT_COMPONENTS)[number]
    >;

    let frameId = 0;
    let disposed = false;
    let lastTelemetryPush = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;
      const p = propsRef.current;

      // Step physics
      const telemetry = p.isPaused
        ? stepJetBotSimulation(
            simRef.current,
            'manual',
            {
              forward: false,
              backward: false,
              left: false,
              right: false,
              brake: true,
              pwmOverrideActive: false,
              leftPwmSlider: 0,
              rightPwmSlider: 0,
            },
            p.aiSpeedScale,
            arena.obstacles,
            arena.trackSamples,
            targetPosRef.current,
            delta
          )
        : stepJetBotSimulation(
            simRef.current,
            p.mode,
            p.manualInput,
            p.aiSpeedScale,
            arena.obstacles,
            arena.trackSamples,
            targetPosRef.current,
            delta,
            p.scriptCommand
          );

      const s = simRef.current;

      // Apply JetBot transform
      jetbot.root.position.set(s.x, 0, s.z);
      jetbot.root.rotation.y = s.headingRad;
      jetbot.leftWheel.rotation.x = s.leftWheelAngle;
      jetbot.rightWheel.rotation.x = s.rightWheelAngle;
      jetbot.casterSwivelFront.rotation.y = s.casterAngle;
      jetbot.casterSwivelRear.rotation.y = s.casterAngle;
      jetbot.coolingFanBlades.rotation.y += delta * 18;
      jetbot.lidarSpinner.rotation.y += delta * 6.2;

      // Real-time red LiDAR laser ray distance to walls & obstacles
      const laserAngle = s.headingRad + jetbot.lidarSpinner.rotation.y;
      const ldx = Math.sin(laserAngle);
      const ldz = Math.cos(laserAngle);
      const originX = s.x + ldx * 0.06;
      const originZ = s.z + ldz * 0.06;
      const wallTx =
        ldx > 0.0001
          ? (ARENA_HALF_SIZE + 0.14 - originX) / ldx
          : ldx < -0.0001
            ? (-(ARENA_HALF_SIZE + 0.14) - originX) / ldx
            : 10;
      const wallTz =
        ldz > 0.0001
          ? (ARENA_HALF_SIZE + 0.14 - originZ) / ldz
          : ldz < -0.0001
            ? (-(ARENA_HALF_SIZE + 0.14) - originZ) / ldz
            : 10;
      let laserDist = Math.max(0.2, Math.min(wallTx, wallTz));

      for (let i = 0; i < arena.obstacles.length; i++) {
        const obs = arena.obstacles[i];
        const fx = originX - obs.x;
        const fz = originZ - obs.z;
        const b = 2 * (fx * ldx + fz * ldz);
        const c = fx * fx + fz * fz - obs.radius * obs.radius;
        const disc = b * b - 4 * c;
        if (disc >= 0) {
          const tHit = (-b - Math.sqrt(disc)) * 0.5;
          if (tHit > 0.05 && tHit < laserDist) {
            laserDist = tHit;
          }
        }
      }
      jetbot.updateLaserLength(laserDist);

      // Exploded view & component highlights
      jetbot.updateExplode(p.explodeFactor, delta);
      jetbot.setHighlight(p.selectedComponent, hoveredId);

      // Update Camera FOV cone visibility, color & opacity
      jetbot.sensorConeMesh.visible = p.cameraPreset !== 'pov';
      if (p.mode === 'obstacle_avoidance' && telemetry.frontClearance < 0.9) {
        jetbot.sensorConeMat.color.setHex(0xf59e0b);
        jetbot.sensorConeMat.opacity = 0.22;
      } else if (p.mode !== 'manual') {
        jetbot.sensorConeMat.color.setHex(0x76b900);
        jetbot.sensorConeMat.opacity = 0.14;
      } else {
        jetbot.sensorConeMat.color.setHex(0x76b900);
        jetbot.sensorConeMat.opacity = 0.05;
      }

      // Live OLED screen update on 3D JetBot
      jetbot.oled.update(
        MODE_OLED_LABEL[p.mode],
        telemetry.leftPwm,
        telemetry.rightPwm,
        telemetry.batteryPct,
        p.mode === 'script' ? p.scriptCommand.oledText : undefined
      );

      // Arena visuals (Target Beacon pulse)
      arena.updateVisuals(
        elapsed,
        targetPosRef.current.x,
        targetPosRef.current.z,
        p.mode === 'object_following'
      );

      // Smooth Camera Preset Choreography
      const botSin = Math.sin(s.headingRad);
      const botCos = Math.cos(s.headingRad);
      const desiredFov = p.cameraPreset === 'pov' ? 64 : 45;
      if (Math.abs(camera.fov - desiredFov) > 0.1) {
        camera.fov = THREE.MathUtils.damp(camera.fov, desiredFov, 7, delta);
        camera.updateProjectionMatrix();
      }

      if (p.cameraPreset === 'pov') {
        controls.enabled = false;
        // True first-person IMX219 nose lens perspective
        _desiredCamPos.set(s.x + botSin * 0.205, 0.165, s.z + botCos * 0.205);
        _desiredTarget.set(s.x + botSin * 1.45, 0.02, s.z + botCos * 1.45);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 16, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 16, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 16, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 16, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 16, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 16, delta);
        camera.lookAt(controls.target);
      } else if (p.cameraPreset === 'chase') {
        controls.enabled = false;
        _desiredTarget.set(s.x + botSin * 0.35, 0.16, s.z + botCos * 0.35);
        _desiredCamPos.set(s.x - botSin * 1.15, 0.62, s.z - botCos * 1.15);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 5.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 5.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 5.5, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 7, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 7, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 7, delta);
        camera.lookAt(controls.target);
      } else {
        controls.enabled = true;
        if (p.cameraPreset === 'top' && cameraTransitionActiveRef.current) {
          _desiredTarget.set(s.x * 0.55, 0, s.z * 0.55);
          _desiredCamPos.set(s.x * 0.55, 6.8, s.z * 0.55 + 0.12);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 5.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 5.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 5.5, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 5.5, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 5.5, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 5.5, delta);
        } else if (p.cameraPreset === 'detail' && cameraTransitionActiveRef.current) {
          const comp = p.selectedComponent ? specMap[p.selectedComponent] : specMap.jetson_nano;
          const [fx, fy, fz] = comp.focusOffset;
          _desiredTarget.set(s.x, 0.16 + p.explodeFactor * 0.14, s.z);
          _desiredCamPos.set(s.x + fx, fy + p.explodeFactor * 0.18, s.z + fz);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 6, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 6, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 6, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 6, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 6, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 6, delta);
          if (camera.position.distanceTo(_desiredCamPos) < 0.03) {
            cameraTransitionActiveRef.current = false;
          }
        } else if (p.cameraPreset === 'orbit' && cameraTransitionActiveRef.current) {
          _desiredTarget.set(s.x, 0.14, s.z);
          _desiredCamPos.set(s.x + 0.72, 0.54, s.z + 0.88);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 6, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 6, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 6, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 6, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 6, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 6, delta);
          if (camera.position.distanceTo(_desiredCamPos) < 0.03) {
            cameraTransitionActiveRef.current = false;
          }
        }
        controls.update();
      }
      renderer.render(scene, camera);

      // Throttle telemetry callbacks to React (~15Hz) to avoid unnecessary React re-renders
      const now = performance.now();
      if (now - lastTelemetryPush > 65) {
        lastTelemetryPush = now;
        p.onTelemetry(telemetry);
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      jetbot.dispose();
      arena.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      {(contextLost || webglError) && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0b1017] text-slate-200 p-6">
          <div className="max-w-md border border-slate-800 bg-[#121923] rounded-xl p-6 text-center space-y-2">
            <p className="text-base font-semibold text-white">Không thể khởi tạo khung hình 3D</p>
            <p className="text-sm text-slate-400">
              {webglError ?? 'Ngữ cảnh WebGL tạm thời bị gián đoạn và đang tự khôi phục.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
