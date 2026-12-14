export type JetBotComponentId =
  | 'rplidar'
  | 'jetson_nano'
  | 'camera_imx219'
  | 'waveshare_board'
  | 'chassis'
  | 'motors_wheels'
  | 'caster_wheel'
  | 'power_bank'
  | 'wifi_antennas';

export interface JetBotComponentSpec {
  id: JetBotComponentId;
  name: string;
  shortName: string;
  category: string;
  role: string;
  specs: string[];
  connection: string;
  imageUrl: string;
  photoCaption: string;
  explodedOffset: [number, number, number];
  focusOffset: [number, number, number];
}

export type BotMode =
  | 'manual'
  | 'obstacle_avoidance'
  | 'line_following'
  | 'object_following'
  | 'script';

export type CameraPreset = 'chase' | 'pov' | 'top' | 'orbit' | 'detail';

export type DockTab = 'explode' | 'functions' | 'controls' | 'code';

export interface ArenaObstacle {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  kind: 'cone' | 'block';
  label: string;
}

export interface VisionDetection {
  label: string;
  kind: 'obstacle' | 'target' | 'lane';
  confidence: number;
  distance: number;
  screenX: number; // normalized -1 to 1
  screenY: number; // normalized -1 to 1
  boxW: number;    // normalized 0 to 1
  boxH: number;    // normalized 0 to 1
}

export interface JetBotTelemetry {
  x: number;
  z: number;
  headingRad: number;
  linearSpeed: number; // m/s
  angularSpeed: number; // rad/s
  leftPwm: number; // -1 to 1
  rightPwm: number; // -1 to 1
  frontClearance: number; // meters
  leftClearance: number;
  rightClearance: number;
  trackError: number; // meters from lane center
  targetDistance: number; // meters to beacon
  aiDecision: string;
  distanceTraveled: number; // meters
  batteryPct: number;
  detections: VisionDetection[];
}

export interface ManualInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  brake: boolean;
  pwmOverrideActive: boolean;
  leftPwmSlider: number; // -1 to 1
  rightPwmSlider: number; // -1 to 1
}

export interface ScriptMotorCommand {
  leftPwm: number;
  rightPwm: number;
  label: string;
  oledText?: string;
}
