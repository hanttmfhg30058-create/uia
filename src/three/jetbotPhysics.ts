import * as THREE from 'three';
import {
  ArenaObstacle,
  BotMode,
  JetBotTelemetry,
  ManualInputState,
  ScriptMotorCommand,
  VisionDetection,
} from '../types/jetbot';
import { ARENA_HALF_SIZE } from './labArena';

export interface JetBotSimState {
  x: number;
  z: number;
  headingRad: number; // 0 means facing +Z (matching JetBotModel front)
  linearSpeed: number;
  angularSpeed: number;
  leftWheelAngle: number;
  rightWheelAngle: number;
  casterAngle: number;
  distanceTraveled: number;
  batteryPct: number;
  avoidTurnDir: number; // -1 left, +1 right
  avoidTimer: number;
  prevTrackError: number;
}

export function createInitialSimState(): JetBotSimState {
  return {
    x: 0,
    z: 0,
    headingRad: 0,
    linearSpeed: 0,
    angularSpeed: 0,
    leftWheelAngle: 0,
    rightWheelAngle: 0,
    casterAngle: 0,
    distanceTraveled: 0,
    batteryPct: 96,
    avoidTurnDir: 1,
    avoidTimer: 0,
    prevTrackError: 0,
  };
}

// Pre-allocated scratch helpers (zero GC in physics tick)
const _toObs = new THREE.Vector2();
const _fwd = new THREE.Vector2();
const _right = new THREE.Vector2();

function normalizeAngle(rad: number): number {
  while (rad > Math.PI) rad -= Math.PI * 2;
  while (rad < -Math.PI) rad += Math.PI * 2;
  return rad;
}

export function stepJetBotSimulation(
  state: JetBotSimState,
  mode: BotMode,
  manual: ManualInputState,
  aiSpeedScale: number,
  obstacles: ArenaObstacle[],
  trackSamples: THREE.Vector3[],
  targetPos: { x: number; z: number },
  dt: number,
  scriptCmd?: ScriptMotorCommand
): JetBotTelemetry {
  const safeDt = Math.min(dt, 0.05);
  const maxLinearSpeed = 1.45 * aiSpeedScale;
  const wheelBase = 0.296;
  const wheelRadius = 0.068;

  // Compute forward & right vectors in XZ plane (heading 0 => +Z)
  const sinH = Math.sin(state.headingRad);
  const cosH = Math.cos(state.headingRad);
  _fwd.set(sinH, cosH);
  _right.set(-cosH, sinH);

  // 1. Sensor analysis: Obstacle clearance in front cone + Vision detections
  let frontClearance = 4.5;
  let leftClearance = 4.5;
  let rightClearance = 4.5;
  const detections: VisionDetection[] = [];

  // Check distance to arena walls along front, left-front, right-front rays
  const rayAngles = [0, -0.45, 0.45];
  rayAngles.forEach((offsetAngle, idx) => {
    const a = state.headingRad + offsetAngle;
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    const tx = dx > 0.001 ? (ARENA_HALF_SIZE - state.x) / dx : dx < -0.001 ? (-ARENA_HALF_SIZE - state.x) / dx : 10;
    const tz = dz > 0.001 ? (ARENA_HALF_SIZE - state.z) / dz : dz < -0.001 ? (-ARENA_HALF_SIZE - state.z) / dz : 10;
    const wallDist = Math.max(0.1, Math.min(tx, tz) - 0.2);
    if (idx === 0) frontClearance = Math.min(frontClearance, wallDist);
    if (idx === 1) rightClearance = Math.min(rightClearance, wallDist);
    if (idx === 2) leftClearance = Math.min(leftClearance, wallDist);
  });

  // Check obstacles inside 160° camera FOV (~±1.35 rad)
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    _toObs.set(obs.x - state.x, obs.z - state.z);
    const dist = _toObs.length() - obs.radius - 0.18;
    const fwdDot = _toObs.dot(_fwd);
    const rightDot = _toObs.dot(_right);

    if (fwdDot > 0.08 && _toObs.length() < 4.2) {
      const angle = Math.atan2(rightDot, fwdDot);
      if (Math.abs(angle) < 1.15) {
        // Normalize to camera screen coordinates (-1..1)
        const screenX = THREE.MathUtils.clamp(angle / 0.95, -1, 1);
        const rawDist = Math.max(0.25, _toObs.length());
        const sizeScale = THREE.MathUtils.clamp(0.45 / rawDist, 0.08, 0.45);
        detections.push({
          label: obs.label,
          kind: 'obstacle',
          confidence: Math.round(THREE.MathUtils.clamp(0.98 - rawDist * 0.07, 0.65, 0.99) * 100),
          distance: Math.max(0.05, dist),
          screenX,
          screenY: THREE.MathUtils.clamp(0.18 - 0.12 / rawDist, -0.5, 0.5),
          boxW: sizeScale * (obs.kind === 'block' ? 1.25 : 0.85),
          boxH: sizeScale * (obs.kind === 'block' ? 1.0 : 1.35),
        });

        if (Math.abs(angle) < 0.36) {
          frontClearance = Math.min(frontClearance, Math.max(0, dist));
        } else if (angle < 0) {
          leftClearance = Math.min(leftClearance, Math.max(0, dist));
        } else {
          rightClearance = Math.min(rightClearance, Math.max(0, dist));
        }
      }
    }
  }

  // 2. Track sampling (for Line Following mode & telemetry)
  let closestIdx = 0;
  let minSqDist = Infinity;
  for (let i = 0; i < trackSamples.length; i++) {
    const pt = trackSamples[i];
    const dx = pt.x - state.x;
    const dz = pt.z - state.z;
    const sq = dx * dx + dz * dz;
    if (sq < minSqDist) {
      minSqDist = sq;
      closestIdx = i;
    }
  }
  const lookAheadIdx = (closestIdx + 7) % trackSamples.length;
  const lookPt = trackSamples[lookAheadIdx];
  const closestPt = trackSamples[closestIdx];
  const trackError = Math.sqrt(minSqDist);

  // Add lane detection if visible in front of camera
  const laneDx = lookPt.x - state.x;
  const laneDz = lookPt.z - state.z;
  const laneFwd = laneDx * _fwd.x + laneDz * _fwd.y;
  const laneRight = laneDx * _right.x + laneDz * _right.y;
  if (laneFwd > 0.05 && Math.hypot(laneDx, laneDz) < 2.2) {
    const laneAngle = Math.atan2(laneRight, laneFwd);
    if (Math.abs(laneAngle) < 1.2) {
      detections.push({
        label: 'Tâm làn đường',
        kind: 'lane',
        confidence: 96,
        distance: Math.hypot(laneDx, laneDz),
        screenX: THREE.MathUtils.clamp(laneAngle / 0.95, -1, 1),
        screenY: 0.42,
        boxW: 0.22,
        boxH: 0.14,
      });
    }
  }

  // 3. Target beacon visibility
  const tDx = targetPos.x - state.x;
  const tDz = targetPos.z - state.z;
  const targetDistance = Math.hypot(tDx, tDz);
  const tFwd = tDx * _fwd.x + tDz * _fwd.y;
  const tRight = tDx * _right.x + tDz * _right.y;
  if (mode === 'object_following' && tFwd > 0.05 && targetDistance < 6.5) {
    const tAngle = Math.atan2(tRight, tFwd);
    if (Math.abs(tAngle) < 1.2) {
      const sz = THREE.MathUtils.clamp(0.42 / Math.max(0.35, targetDistance), 0.1, 0.46);
      detections.push({
        label: 'Mục tiêu xanh',
        kind: 'target',
        confidence: Math.round(THREE.MathUtils.clamp(0.99 - targetDistance * 0.04, 0.72, 0.99) * 100),
        distance: targetDistance,
        screenX: THREE.MathUtils.clamp(tAngle / 0.95, -1, 1),
        screenY: 0.1,
        boxW: sz,
        boxH: sz,
      });
    }
  }

  // 4. Compute Left / Right Motor PWM (-1..1) based on active mode
  let targetLeftPwm = 0;
  let targetRightPwm = 0;
  let aiDecision = 'Sẵn sàng';

  if (mode === 'script') {
    targetLeftPwm = THREE.MathUtils.clamp(scriptCmd?.leftPwm ?? 0, -1, 1);
    targetRightPwm = THREE.MathUtils.clamp(scriptCmd?.rightPwm ?? 0, -1, 1);
    aiDecision = scriptCmd?.label ?? 'Đang chạy chương trình Python';
  } else if (mode === 'manual') {
    if (manual.brake) {
      targetLeftPwm = 0;
      targetRightPwm = 0;
      aiDecision = 'Phanh khẩn cấp (Space)';
    } else if (manual.pwmOverrideActive) {
      targetLeftPwm = manual.leftPwmSlider;
      targetRightPwm = manual.rightPwmSlider;
      aiDecision = 'Điều khiển PWM trực tiếp';
    } else {
      const throttle = (manual.forward ? 1 : 0) - (manual.backward ? 1 : 0);
      const steer = (manual.right ? 1 : 0) - (manual.left ? 1 : 0);

      if (throttle === 0 && steer !== 0) {
        // Spin in place
        targetLeftPwm = steer * 0.65;
        targetRightPwm = -steer * 0.65;
        aiDecision = steer > 0 ? 'Xoay phải tại chỗ' : 'Xoay trái tại chỗ';
      } else {
        targetLeftPwm = THREE.MathUtils.clamp(throttle + steer * 0.55, -1, 1);
        targetRightPwm = THREE.MathUtils.clamp(throttle - steer * 0.55, -1, 1);
        if (throttle > 0) aiDecision = steer === 0 ? 'Tiến thẳng' : steer > 0 ? 'Tiến + Rẽ phải' : 'Tiến + Rẽ trái';
        else if (throttle < 0) aiDecision = steer === 0 ? 'Lùi lại' : steer > 0 ? 'Lùi + Rẽ phải' : 'Lùi + Rẽ trái';
        else aiDecision = 'Đang dừng · Chờ lệnh W/A/S/D';
      }
    }
  } else if (mode === 'obstacle_avoidance') {
    const dangerDist = 0.88;
    const cautionDist = 1.35;

    if (frontClearance < 0.35) {
      // Too close: back up slightly & turn toward freer side
      state.avoidTurnDir = leftClearance >= rightClearance ? -1 : 1;
      targetLeftPwm = -0.35 + state.avoidTurnDir * 0.45;
      targetRightPwm = -0.35 - state.avoidTurnDir * 0.45;
      aiDecision = `Vật cản rất gần (${frontClearance.toFixed(2)}m) → Lùi & né ${
        state.avoidTurnDir > 0 ? 'phải' : 'trái'
      }`;
    } else if (frontClearance < dangerDist || state.avoidTimer > 0) {
      if (state.avoidTimer <= 0) {
        state.avoidTurnDir = leftClearance >= rightClearance ? -1 : 1;
        state.avoidTimer = 0.45;
      }
      state.avoidTimer = Math.max(0, state.avoidTimer - safeDt);
      targetLeftPwm = state.avoidTurnDir * 0.62;
      targetRightPwm = -state.avoidTurnDir * 0.62;
      aiDecision = `Phát hiện vật cản (${frontClearance.toFixed(2)}m) → Đang rẽ ${
        state.avoidTurnDir > 0 ? 'phải' : 'trái'
      }`;
    } else if (frontClearance < cautionDist) {
      const bias = leftClearance >= rightClearance ? -0.25 : 0.25;
      targetLeftPwm = 0.52 + bias;
      targetRightPwm = 0.52 - bias;
      aiDecision = 'Giảm tốc & điều chỉnh hướng an toàn';
    } else {
      targetLeftPwm = 0.72;
      targetRightPwm = 0.72;
      aiDecision = 'Đường thông thoáng → Tiến thẳng tự động';
    }
  } else if (mode === 'line_following') {
    const desiredHeading = Math.atan2(lookPt.x - state.x, lookPt.z - state.z);
    const headingError = normalizeAngle(desiredHeading - state.headingRad);
    const dErr = (headingError - state.prevTrackError) / Math.max(safeDt, 0.01);
    state.prevTrackError = headingError;

    // If far from track, steer smoothly to rejoin
    const baseSpeed = trackError > 0.7 ? 0.55 : 0.68;
    const steerCmd = THREE.MathUtils.clamp(headingError * 1.15 + dErr * 0.05, -0.85, 0.85);
    targetLeftPwm = THREE.MathUtils.clamp(baseSpeed + steerCmd, -0.9, 0.95);
    targetRightPwm = THREE.MathUtils.clamp(baseSpeed - steerCmd, -0.9, 0.95);

    if (trackError > 0.55) {
      aiDecision = `Đang tiến vào làn đường (cách ${trackError.toFixed(2)}m)`;
    } else if (Math.abs(headingError) < 0.12) {
      aiDecision = 'Bám giữa vạch kẻ đường ổn định';
    } else {
      aiDecision = headingError > 0 ? 'Cua phải theo vạch kẻ' : 'Cua trái theo vạch kẻ';
    }
  } else if (mode === 'object_following') {
    const desiredHeading = Math.atan2(tDx, tDz);
    const headingError = normalizeAngle(desiredHeading - state.headingRad);
    const safeGap = 0.65;

    if (targetDistance <= safeGap && Math.abs(headingError) < 0.22) {
      targetLeftPwm = 0;
      targetRightPwm = 0;
      aiDecision = `Đã tới mục tiêu · Giữ khoảng cách ${targetDistance.toFixed(2)}m`;
    } else {
      const distError = targetDistance - safeGap;
      const forwardCmd =
        Math.abs(headingError) > 0.9
          ? 0.08
          : THREE.MathUtils.clamp(distError * 0.72, -0.4, 0.78);
      const turnCmd = THREE.MathUtils.clamp(headingError * 0.88, -0.75, 0.75);
      targetLeftPwm = THREE.MathUtils.clamp(forwardCmd + turnCmd, -0.85, 0.9);
      targetRightPwm = THREE.MathUtils.clamp(forwardCmd - turnCmd, -0.85, 0.9);
      aiDecision =
        Math.abs(headingError) > 0.35
          ? `Đang xoay hướng tới mục tiêu (${targetDistance.toFixed(2)}m)`
          : `Đang bám theo mục tiêu (${targetDistance.toFixed(2)}m)`;
    }
  }

  // 5. Differential Drive Kinematics with smooth motor inertia
  const vLeftTarget = targetLeftPwm * maxLinearSpeed;
  const vRightTarget = targetRightPwm * maxLinearSpeed;
  const targetLinear = (vLeftTarget + vRightTarget) / 2;
  const targetAngular = (vLeftTarget - vRightTarget) / wheelBase;

  state.linearSpeed = THREE.MathUtils.damp(state.linearSpeed, targetLinear, 10, safeDt);
  state.angularSpeed = THREE.MathUtils.damp(state.angularSpeed, targetAngular, 12, safeDt);

  state.headingRad = normalizeAngle(state.headingRad + state.angularSpeed * safeDt);
  const dx = Math.sin(state.headingRad) * state.linearSpeed * safeDt;
  const dz = Math.cos(state.headingRad) * state.linearSpeed * safeDt;

  state.x += dx;
  state.z += dz;
  state.distanceTraveled += Math.hypot(dx, dz);

  // Spin wheels proportional to left & right linear velocity
  const vL = state.linearSpeed + (state.angularSpeed * wheelBase) / 2;
  const vR = state.linearSpeed - (state.angularSpeed * wheelBase) / 2;
  state.leftWheelAngle += (vL / wheelRadius) * safeDt;
  state.rightWheelAngle += (vR / wheelRadius) * safeDt;

  // Caster swivel trails opposite motion direction smoothly
  if (Math.abs(state.linearSpeed) > 0.05 || Math.abs(state.angularSpeed) > 0.1) {
    const targetCaster = THREE.MathUtils.clamp(-state.angularSpeed * 0.25, -0.65, 0.65);
    state.casterAngle = THREE.MathUtils.damp(state.casterAngle, targetCaster, 8, safeDt);
  }

  // 6. Arena Boundary & Obstacle Collision Resolution
  const botRadius = 0.2;
  const maxBound = ARENA_HALF_SIZE - botRadius;
  if (state.x > maxBound) state.x = maxBound;
  if (state.x < -maxBound) state.x = -maxBound;
  if (state.z > maxBound) state.z = maxBound;
  if (state.z < -maxBound) state.z = -maxBound;

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const ox = state.x - obs.x;
    const oz = state.z - obs.z;
    const minDist = botRadius + obs.radius;
    const d = Math.hypot(ox, oz);
    if (d < minDist && d > 0.0001) {
      const push = minDist - d;
      state.x += (ox / d) * push;
      state.z += (oz / d) * push;
    }
  }

  // Gentle battery drain simulation
  const load = (Math.abs(targetLeftPwm) + Math.abs(targetRightPwm)) * 0.5;
  state.batteryPct = Math.max(12, state.batteryPct - load * safeDt * 0.04);

  // Also compute closest point distance for telemetry
  const distToClosest = Math.hypot(closestPt.x - state.x, closestPt.z - state.z);

  return {
    x: state.x,
    z: state.z,
    headingRad: state.headingRad,
    linearSpeed: state.linearSpeed,
    angularSpeed: state.angularSpeed,
    leftPwm: THREE.MathUtils.clamp(vL / Math.max(0.2, maxLinearSpeed), -1, 1),
    rightPwm: THREE.MathUtils.clamp(vR / Math.max(0.2, maxLinearSpeed), -1, 1),
    frontClearance,
    leftClearance,
    rightClearance,
    trackError: distToClosest,
    targetDistance,
    aiDecision,
    distanceTraveled: state.distanceTraveled,
    batteryPct: state.batteryPct,
    detections,
  };
}
