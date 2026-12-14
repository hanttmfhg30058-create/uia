import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Layers,
  Pause,
  Play,
  Square,
} from 'lucide-react';
import { BOT_MODES, JETBOT_COMPONENTS } from '../data/jetbotComponents';
import { SAMPLE_JETBOT_SCRIPTS } from '../data/sampleScripts';
import {
  BotMode,
  CameraPreset,
  DockTab,
  JetBotComponentId,
  JetBotComponentSpec,
  JetBotTelemetry,
  ManualInputState,
} from '../types/jetbot';
import { CameraPovFeed } from './CameraPovFeed';
import { ComponentPhotoCard } from './ComponentPhotoCard';

interface SideWorkspaceProps {
  activeTab: DockTab;
  onSelectTab: (tab: DockTab) => void;
  // Hardware structure & explode state
  selectedComponent: JetBotComponentId;
  onSelectComponent: (id: JetBotComponentId) => void;
  explodeFactor: number;
  onExplodeChange: (val: number) => void;
  onExpandPhoto: (component: JetBotComponentSpec) => void;
  // AI mode state
  mode: BotMode;
  onModeChange: (mode: BotMode) => void;
  aiSpeedScale: number;
  onAiSpeedScaleChange: (val: number) => void;
  isPaused: boolean;
  onTogglePause: () => void;
  // Camera & Movement controls
  cameraPreset: CameraPreset;
  onCameraPresetChange: (preset: CameraPreset) => void;
  manualInput: ManualInputState;
  onUpdateManualButton: (
    key: 'forward' | 'backward' | 'left' | 'right' | 'brake',
    pressed: boolean
  ) => void;
  onUpdatePwmSliders: (left: number, right: number, active: boolean) => void;
  // Code runner
  codeText: string;
  onCodeTextChange: (val: string) => void;
  isScriptRunning: boolean;
  scriptActiveLine: number | null;
  scriptLogs: string[];
  scriptError: string | null;
  onRunScript: () => void;
  onStopScript: () => void;
  onRunQuickCommand: (cmd: string) => void;
  telemetry: JetBotTelemetry;
}

const CAMERA_LABELS: { id: CameraPreset; label: string }[] = [
  { id: 'chase', label: 'Đi theo xe' },
  { id: 'pov', label: 'POV' },
  { id: 'top', label: 'Từ cao xuống' },
  { id: 'orbit', label: 'Tự do' },
];

const TAB_LABELS: { id: DockTab; label: string }[] = [
  { id: 'explode', label: 'Tách bộ phận' },
  { id: 'functions', label: 'Chức năng' },
  { id: 'controls', label: 'Điều khiển' },
  { id: 'code', label: 'Lập trình' },
];

const QUICK_CODE_SNIPPETS: { label: string; snippet: string }[] = [
  { label: 'forward()', snippet: 'robot.forward(0.65)\ntime.sleep(1.0)' },
  { label: 'backward()', snippet: 'robot.backward(0.5)\ntime.sleep(0.8)' },
  { label: 'left_motor', snippet: 'robot.left_motor.value = 0.7' },
  { label: 'right_motor', snippet: 'robot.right_motor.value = 0.7' },
  { label: 'set_motors', snippet: 'robot.set_motors(0.75, 0.35)' },
  { label: 'oled.text', snippet: 'oled.text("JETBOT READY")' },
  { label: 'stop()', snippet: 'robot.stop()' },
];

export function SideWorkspace({
  activeTab,
  onSelectTab,
  selectedComponent,
  onSelectComponent,
  explodeFactor,
  onExplodeChange,
  onExpandPhoto,
  mode,
  onModeChange,
  aiSpeedScale,
  onAiSpeedScaleChange,
  isPaused,
  onTogglePause,
  cameraPreset,
  onCameraPresetChange,
  manualInput,
  onUpdateManualButton,
  onUpdatePwmSliders,
  codeText,
  onCodeTextChange,
  isScriptRunning,
  scriptActiveLine,
  scriptLogs,
  scriptError,
  onRunScript,
  onStopScript,
  onRunQuickCommand,
  telemetry,
}: SideWorkspaceProps) {
  const activeSpec =
    JETBOT_COMPONENTS.find((c) => c.id === selectedComponent) ?? JETBOT_COMPONENTS[0];

  const headingDeg = Math.round(((telemetry.headingRad * 180) / Math.PI + 360) % 360);

  return (
    <aside
      aria-label="Bảng điều khiển và thông tin JetBot"
      className="w-full lg:w-[440px] xl:w-[470px] h-[48vh] lg:h-full shrink-0 border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#0f1621] flex flex-col min-h-0"
    >
      {/* Tab switcher + compact telemetry */}
      <div className="px-4 pt-3 pb-2.5 border-b border-slate-800 space-y-2.5 shrink-0">
        <div className="grid grid-cols-4 gap-1 bg-[#0b1017] p-1 rounded-lg">
          {TAB_LABELS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`px-2 py-1.5 text-xs font-medium rounded-md whitespace-nowrap truncate transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#76b900] text-[#0b1017] font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-tabular">
          <span>Tốc độ: {Math.abs(telemetry.linearSpeed).toFixed(2)} m/s</span>
          <span aria-hidden="true">·</span>
          <span>Cản trước: {telemetry.frontClearance.toFixed(2)} m</span>
          <span aria-hidden="true">·</span>
          <span>Pin: {Math.round(telemetry.batteryPct)}%</span>
        </div>
      </div>

      {/* Scrollable Panel Content */}
      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
        {/* 1. TÁCH BỘ PHẬN & XEM ẢNH THỰC TẾ */}
        {activeTab === 'explode' && (
          <div className="space-y-4">
            {/* Exploded View Control */}
            <div className="space-y-2.5 pb-4 border-b border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="explode-slider"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-white"
                >
                  <Layers className="w-4 h-4 text-[#76b900]" aria-hidden="true" />
                  <span>Khoảng cách tách bộ phận</span>
                </label>
                <span className="text-xs font-mono-tabular text-[#76b900] font-semibold">
                  {Math.round(explodeFactor * 100)}%
                </span>
              </div>

              <input
                id="explode-slider"
                type="range"
                min={0}
                max={2}
                step={0.02}
                value={explodeFactor}
                onChange={(e) => onExplodeChange(parseFloat(e.target.value))}
                className="w-full studio-slider"
              />
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>Gần (0%)</span>
                <span>Vừa (100%)</span>
                <span>Tách xa (200%)</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => onExplodeChange(0)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    explodeFactor < 0.05
                      ? 'bg-[#76b900] border-[#76b900] text-[#0b1017] font-semibold'
                      : 'bg-[#182232] border-slate-700 text-slate-200 hover:bg-[#1f2c40]'
                  }`}
                >
                  Lắp lại
                </button>
                <button
                  type="button"
                  onClick={() => onExplodeChange(0.85)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    explodeFactor >= 0.4 && explodeFactor <= 1.2
                      ? 'bg-[#76b900] border-[#76b900] text-[#0b1017] font-semibold'
                      : 'bg-[#182232] border-slate-700 text-slate-200 hover:bg-[#1f2c40]'
                  }`}
                >
                  Tách vừa
                </button>
                <button
                  type="button"
                  onClick={() => onExplodeChange(1.75)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    explodeFactor > 1.2
                      ? 'bg-[#76b900] border-[#76b900] text-[#0b1017] font-semibold'
                      : 'bg-[#182232] border-slate-700 text-slate-200 hover:bg-[#1f2c40]'
                  }`}
                >
                  Tách xa
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onCameraPresetChange(cameraPreset === 'detail' ? 'orbit' : 'detail')
                  }
                  className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-[#182232] text-slate-200 hover:bg-[#1f2c40] border border-slate-700 transition-colors cursor-pointer ml-auto"
                >
                  {cameraPreset === 'detail' ? 'Tổng quan' : 'Soi gần'}
                </button>
              </div>
            </div>

            {/* 9-part selector */}
            <div className="space-y-2">
              <p className="text-xs text-slate-400">
                Nhấn trực tiếp vào chi tiết trên robot 3D hoặc chọn trong danh sách:
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {JETBOT_COMPONENTS.map((comp, idx) => {
                  const isSel = comp.id === selectedComponent;
                  return (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => onSelectComponent(comp.id)}
                      className={`px-2 py-2 text-[11px] font-medium rounded-md text-left truncate transition-colors cursor-pointer ${
                        isSel
                          ? 'bg-[#76b900] text-[#0b1017] font-semibold'
                          : 'bg-[#0b1017] text-slate-300 border border-slate-800 hover:border-slate-600 hover:text-white'
                      }`}
                      title={comp.name}
                    >
                      {idx + 1}. {comp.shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Real Photo + Detailed Info */}
            <div className="pt-3 border-t border-slate-800 space-y-3">
              <div>
                <h2 className="text-base font-semibold text-white leading-snug">
                  {activeSpec.name}
                </h2>
                <p className="text-xs text-[#76b900] mt-0.5">{activeSpec.category}</p>
              </div>

              <ComponentPhotoCard
                key={activeSpec.id}
                component={activeSpec}
                onExpandPhoto={onExpandPhoto}
              />

              <p className="text-xs text-slate-200 leading-relaxed">{activeSpec.role}</p>

              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <p className="text-xs font-semibold text-white">Thông số kỹ thuật</p>
                <ul className="space-y-1 text-xs text-slate-300 font-mono-tabular">
                  {activeSpec.specs.map((sp) => (
                    <li key={sp}>• {sp}</li>
                  ))}
                </ul>
              </div>

              <p className="text-xs text-slate-400 pt-1">
                <span className="text-slate-200 font-medium">Vị trí & kết nối: </span>
                {activeSpec.connection}
              </p>
            </div>
          </div>
        )}

        {/* 2. CHỨC NĂNG CƠ BẢN CỦA BOT */}
        {activeTab === 'functions' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {BOT_MODES.map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onModeChange(m.id)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#76b900] bg-[#76b900]/12 text-white'
                        : 'border-slate-800 bg-[#0b1017] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-semibold">{m.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{m.subtitle}</div>
                  </button>
                );
              })}
            </div>

            {(() => {
              const info = BOT_MODES.find((b) => b.id === mode) ?? BOT_MODES[0];
              return (
                <div className="pt-3 border-t border-slate-800 space-y-2.5">
                  <h2 className="text-sm font-semibold text-white">{info.title}</h2>
                  <p className="text-xs text-slate-300 leading-relaxed">{info.description}</p>
                  <p className="text-xs text-[#76b900]">
                    Trạng thái AI: {telemetry.aiDecision}
                  </p>
                  {mode === 'object_following' && (
                    <p className="text-xs text-amber-400">
                      Mẹo: Nhấn chuột lên mặt sàn 3D bên trái để đặt lại vị trí khối mục tiêu xanh.
                    </p>
                  )}

                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <span>Tốc độ di chuyển</span>
                      <span className="font-mono-tabular">{aiSpeedScale.toFixed(1)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={1.5}
                      step={0.1}
                      aria-label="Tốc độ di chuyển AI"
                      value={aiSpeedScale}
                      onChange={(e) => onAiSpeedScaleChange(parseFloat(e.target.value))}
                      className="w-full studio-slider"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={onTogglePause}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-700 bg-[#0b1017] text-xs font-medium text-slate-200 hover:border-[#76b900] transition-colors cursor-pointer"
                  >
                    {isPaused ? (
                      <>
                        <Play className="w-3.5 h-3.5 text-[#76b900]" aria-hidden="true" />
                        <span>Tiếp tục mô phỏng</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                        <span>Tạm dừng robot</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })()}

            <div className="pt-3 border-t border-slate-800 space-y-2">
              <CameraPovFeed telemetry={telemetry} mode={mode} />
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-tabular">
                <span>Motor Trái: {Math.round(telemetry.leftPwm * 100)}%</span>
                <span>Motor Phải: {Math.round(telemetry.rightPwm * 100)}%</span>
              </div>
            </div>
          </div>
        )}

        {/* 3. ĐIỀU KHIỂN BẰNG PHÍM & TAY CẦM */}
        {activeTab === 'controls' && (
          <div className="space-y-5">
            {/* Virtual Keyboard & D-pad */}
            <div className="flex items-center gap-5 pb-4 border-b border-slate-800">
              <div className="grid grid-cols-3 gap-1.5 w-[156px] shrink-0">
                <div />
                <button
                  type="button"
                  aria-label="Tiến tới (W)"
                  onPointerDown={() => onUpdateManualButton('forward', true)}
                  onPointerUp={() => onUpdateManualButton('forward', false)}
                  onPointerLeave={() => onUpdateManualButton('forward', false)}
                  className={`h-12 rounded-lg border flex flex-col items-center justify-center transition-colors cursor-pointer select-none ${
                    manualInput.forward
                      ? 'bg-[#76b900] border-[#76b900] text-[#0b1017]'
                      : 'bg-[#0b1017] border-slate-700 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <ArrowUp className="w-4 h-4" />
                  <span className="text-[10px] font-mono-tabular font-semibold">W</span>
                </button>
                <div />

                <button
                  type="button"
                  aria-label="Rẽ trái (A)"
                  onPointerDown={() => onUpdateManualButton('left', true)}
                  onPointerUp={() => onUpdateManualButton('left', false)}
                  onPointerLeave={() => onUpdateManualButton('left', false)}
                  className={`h-12 rounded-lg border flex flex-col items-center justify-center transition-colors cursor-pointer select-none ${
                    manualInput.left
                      ? 'bg-[#76b900] border-[#76b900] text-[#0b1017]'
                      : 'bg-[#0b1017] border-slate-700 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span className="text-[10px] font-mono-tabular font-semibold">A</span>
                </button>
                <button
                  type="button"
                  aria-label="Phanh dừng (Space)"
                  onPointerDown={() => onUpdateManualButton('brake', true)}
                  onPointerUp={() => onUpdateManualButton('brake', false)}
                  onPointerLeave={() => onUpdateManualButton('brake', false)}
                  className={`h-12 rounded-lg border flex items-center justify-center transition-colors cursor-pointer select-none ${
                    manualInput.brake
                      ? 'bg-red-500 border-red-500 text-white'
                      : 'bg-[#0b1017] border-slate-700 text-slate-300 hover:border-red-400'
                  }`}
                  title="Phanh dừng (Space)"
                >
                  <Square className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Rẽ phải (D)"
                  onPointerDown={() => onUpdateManualButton('right', true)}
                  onPointerUp={() => onUpdateManualButton('right', false)}
                  onPointerLeave={() => onUpdateManualButton('right', false)}
                  className={`h-12 rounded-lg border flex flex-col items-center justify-center transition-colors cursor-pointer select-none ${
                    manualInput.right
                      ? 'bg-[#76b900] border-[#76b900] text-[#0b1017]'
                      : 'bg-[#0b1017] border-slate-700 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <ArrowRight className="w-4 h-4" />
                  <span className="text-[10px] font-mono-tabular font-semibold">D</span>
                </button>

                <div />
                <button
                  type="button"
                  aria-label="Lùi lại (S)"
                  onPointerDown={() => onUpdateManualButton('backward', true)}
                  onPointerUp={() => onUpdateManualButton('backward', false)}
                  onPointerLeave={() => onUpdateManualButton('backward', false)}
                  className={`h-12 rounded-lg border flex flex-col items-center justify-center transition-colors cursor-pointer select-none ${
                    manualInput.backward
                      ? 'bg-[#76b900] border-[#76b900] text-[#0b1017]'
                      : 'bg-[#0b1017] border-slate-700 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <ArrowDown className="w-4 h-4" />
                  <span className="text-[10px] font-mono-tabular font-semibold">S</span>
                </button>
                <div />
              </div>

              <div className="space-y-1.5 text-xs text-slate-300">
                <p className="font-semibold text-white">Phím tắt điều khiển</p>
                <p>• W / S / A / D hoặc ↑ ↓ ← →</p>
                <p>• Phím Space: Phanh khẩn cấp</p>
                {mode !== 'manual' && (
                  <button
                    type="button"
                    onClick={() => onModeChange('manual')}
                    className="pt-1 text-[#76b900] font-medium hover:underline cursor-pointer"
                  >
                    Chuyển sang lái thủ công →
                  </button>
                )}
              </div>
            </div>

            {/* Left/Right Differential PWM */}
            <div className="space-y-3 pb-4 border-b border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Điều tốc 2 bánh (PWM)</span>
                {manualInput.pwmOverrideActive && (
                  <button
                    type="button"
                    onClick={() => onUpdatePwmSliders(0, 0, false)}
                    className="text-xs text-[#76b900] hover:underline cursor-pointer"
                  >
                    Đặt về 0%
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-300 font-mono-tabular">
                  <span>Bánh Trái</span>
                  <span>
                    {Math.round(
                      (manualInput.pwmOverrideActive
                        ? manualInput.leftPwmSlider
                        : telemetry.leftPwm) * 100
                    )}
                    %
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  aria-label="PWM Bánh Trái"
                  value={
                    manualInput.pwmOverrideActive ? manualInput.leftPwmSlider : telemetry.leftPwm
                  }
                  onChange={(e) => {
                    if (mode !== 'manual') onModeChange('manual');
                    onUpdatePwmSliders(
                      parseFloat(e.target.value),
                      manualInput.pwmOverrideActive ? manualInput.rightPwmSlider : 0,
                      true
                    );
                  }}
                  className="w-full studio-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-300 font-mono-tabular">
                  <span>Bánh Phải</span>
                  <span>
                    {Math.round(
                      (manualInput.pwmOverrideActive
                        ? manualInput.rightPwmSlider
                        : telemetry.rightPwm) * 100
                    )}
                    %
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  aria-label="PWM Bánh Phải"
                  value={
                    manualInput.pwmOverrideActive ? manualInput.rightPwmSlider : telemetry.rightPwm
                  }
                  onChange={(e) => {
                    if (mode !== 'manual') onModeChange('manual');
                    onUpdatePwmSliders(
                      manualInput.pwmOverrideActive ? manualInput.leftPwmSlider : 0,
                      parseFloat(e.target.value),
                      true
                    );
                  }}
                  className="w-full studio-slider"
                />
              </div>
            </div>

            {/* Camera Angle & Live Coordinates */}
            <div className="space-y-3">
              <p className="text-xs font-semibold text-white">Góc máy quay 3D</p>
              <div className="grid grid-cols-2 gap-2">
                {CAMERA_LABELS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => onCameraPresetChange(cam.id)}
                    className={`px-3 py-2 text-xs rounded-lg transition-colors cursor-pointer ${
                      cameraPreset === cam.id
                        ? 'bg-[#76b900] text-[#0b1017] font-semibold'
                        : 'bg-[#0b1017] border border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-800 text-xs font-mono-tabular text-slate-300">
                <div>Vị trí X: {telemetry.x.toFixed(2)} m</div>
                <div>Vị trí Z: {telemetry.z.toFixed(2)} m</div>
                <div>Góc hướng: {headingDeg}°</div>
                <div>Quãng đường: {telemetry.distanceTraveled.toFixed(1)} m</div>
              </div>
            </div>
          </div>
        )}

        {/* 4. Ô NHẬP CODE & LỆNH ĐIỀU KHIỂN XE / ĐỘNG CƠ */}
        {activeTab === 'code' && (
          <div className="space-y-3.5">
            {/* Quick 1-line command executor */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const input = form.elements.namedItem('quickCmd') as HTMLInputElement | null;
                if (input && input.value.trim()) {
                  onRunQuickCommand(input.value.trim());
                }
              }}
              className="space-y-1.5 pb-3 border-b border-slate-800"
            >
              <label htmlFor="quick-jetbot-cmd" className="text-xs font-semibold text-white block">
                Chạy nhanh 1 lệnh điều khiển xe / động cơ:
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="quick-jetbot-cmd"
                  name="quickCmd"
                  type="text"
                  defaultValue="robot.left_motor.value = 0.65"
                  placeholder="vd: robot.forward(0.6) hoặc robot.left_motor.value = 0.7"
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md border border-slate-800 bg-[#0b1017] text-slate-100 text-xs font-mono-tabular focus:outline-none focus:border-[#76b900]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-md bg-[#76b900] text-[#0b1017] text-xs font-semibold hover:bg-[#84cc16] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Thực thi
                </button>
                <button
                  type="button"
                  onClick={() => onRunQuickCommand('robot.stop()')}
                  title="Dừng ngay động cơ (robot.stop())"
                  className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-[#182232] text-slate-200 text-xs font-medium hover:border-red-500 hover:text-red-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Dừng
                </button>
              </div>
            </form>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-white">Chọn nhanh Code mẫu:</p>
              <div className="grid grid-cols-2 gap-1.5">
                {SAMPLE_JETBOT_SCRIPTS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => onCodeTextChange(sample.code)}
                    className="px-2.5 py-2 text-xs rounded-md bg-[#0b1017] border border-slate-800 text-slate-200 hover:border-[#76b900] hover:text-white text-left truncate transition-colors cursor-pointer"
                    title={sample.description}
                  >
                    {sample.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="jetbot-code-editor" className="text-xs font-semibold text-white">
                  Trình soạn thảo Python JetBot
                </label>
                {isScriptRunning ? (
                  <button
                    type="button"
                    onClick={onStopScript}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-red-600 text-white text-xs font-semibold hover:bg-red-500 transition-colors cursor-pointer"
                  >
                    <Square className="w-3 h-3" aria-hidden="true" />
                    <span>Dừng chạy</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onRunScript}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#76b900] text-[#0b1017] text-xs font-semibold hover:bg-[#84cc16] transition-colors cursor-pointer"
                  >
                    <Play className="w-3 h-3" aria-hidden="true" />
                    <span>Chạy Code</span>
                  </button>
                )}
              </div>

              {/* Quick insert code snippets */}
              <div className="flex flex-wrap gap-1">
                {QUICK_CODE_SNIPPETS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() =>
                      onCodeTextChange(
                        codeText.trimEnd() ? `${codeText.trimEnd()}\n${item.snippet}` : item.snippet
                      )
                    }
                    className="px-2 py-1 rounded border border-slate-800 bg-[#0b1017] text-[10px] font-mono-tabular text-slate-300 hover:border-[#76b900] hover:text-[#76b900] transition-colors cursor-pointer"
                    title={`Chèn lệnh: ${item.snippet}`}
                  >
                    + {item.label}
                  </button>
                ))}
              </div>

              <textarea
                id="jetbot-code-editor"
                value={codeText}
                onChange={(e) => onCodeTextChange(e.target.value)}
                spellCheck={false}
                rows={10}
                className="w-full p-3 rounded-lg border border-slate-800 bg-[#0b1017] text-slate-100 text-xs font-mono-tabular leading-relaxed focus:outline-none focus:border-[#76b900] resize-y studio-scroll"
              />
            </div>

            {/* Live Motor & Sensor Readout while running script */}
            <div className="grid grid-cols-4 gap-1.5 px-2.5 py-2 rounded-lg border border-slate-800 bg-[#0b1017] text-[11px] font-mono-tabular text-slate-300">
              <div>L: {Math.round(telemetry.leftPwm * 100)}%</div>
              <div>R: {Math.round(telemetry.rightPwm * 100)}%</div>
              <div>Cản: {telemetry.frontClearance.toFixed(2)}m</div>
              <div>Làn: {telemetry.trackError.toFixed(2)}m</div>
            </div>

            {/* Execution Console */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Kết quả chạy</span>
                <span className="font-mono-tabular text-[#76b900]">
                  {isScriptRunning
                    ? scriptActiveLine
                      ? `Đang chạy dòng ${scriptActiveLine}`
                      : 'Đang chạy...'
                    : 'Sẵn sàng'}
                </span>
              </div>

              <div className="h-[100px] p-2.5 rounded-lg border border-slate-800 bg-[#0b1017] overflow-y-auto studio-scroll text-[11px] font-mono-tabular space-y-1">
                {scriptError ? (
                  <p className="text-red-400">{scriptError}</p>
                ) : scriptLogs.length === 0 ? (
                  <p className="text-slate-500">
                    Nhấn "Chạy Code" hoặc nhập 1 dòng lệnh ở trên để điều khiển xe & động cơ...
                  </p>
                ) : (
                  scriptLogs.map((log, i) => (
                    <div key={`${i}-${log}`} className="text-slate-300">
                      {log}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
              <p className="text-slate-200 font-medium">Thư viện lệnh xe & động cơ:</p>
              <p className="font-mono-tabular text-slate-300">
                robot.left_motor.value = 0.6 · robot.right_motor.value = -0.5
              </p>
              <p className="font-mono-tabular text-slate-300">
                robot.forward(v) · backward(v) · left(v) · right(v) · set_motors(L, R)
              </p>
              <p className="font-mono-tabular text-[#76b900]">
                Cảm biến & OLED: front_distance(), track_error(), oled.text("...")
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
