import { Camera, Compass, Eye, EyeOff, Layers, Navigation, PanelRightClose, PanelRightOpen, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { JetBotViewport } from './components/JetBotViewport';
import { SideWorkspace } from './components/SideWorkspace';
import { TopBar } from './components/TopBar';
import { JETBOT_COMPONENTS } from './data/jetbotComponents';
import { SAMPLE_JETBOT_SCRIPTS } from './data/sampleScripts';
import {
  BotMode,
  CameraPreset,
  DockTab,
  JetBotComponentId,
  JetBotComponentSpec,
  JetBotTelemetry,
  ManualInputState,
  ScriptMotorCommand,
} from './types/jetbot';
import { executeJetBotScript } from './utils/jetbotScriptRunner';

const INITIAL_TELEMETRY: JetBotTelemetry = {
  x: 0,
  z: 0,
  headingRad: 0,
  linearSpeed: 0,
  angularSpeed: 0,
  leftPwm: 0,
  rightPwm: 0,
  frontClearance: 4.5,
  leftClearance: 4.5,
  rightClearance: 4.5,
  trackError: 0,
  targetDistance: 2.2,
  aiDecision: 'Sẵn sàng',
  distanceTraveled: 0,
  batteryPct: 96,
  detections: [],
};

const INITIAL_MANUAL_INPUT: ManualInputState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  brake: false,
  pwmOverrideActive: false,
  leftPwmSlider: 0,
  rightPwmSlider: 0,
};

const IDLE_SCRIPT_CMD: ScriptMotorCommand = {
  leftPwm: 0,
  rightPwm: 0,
  label: 'Code: Dừng',
};

const CAMERA_MODES: { id: CameraPreset; label: string; hint: string }[] = [
  { id: 'chase', label: 'Đi theo xe', hint: 'Camera bám theo sau xe (Phím 1)' },
  { id: 'pov', label: 'POV', hint: 'Góc nhìn thứ nhất từ camera IMX219 trên mũi xe (Phím 2)' },
  { id: 'top', label: 'Từ cao xuống', hint: 'Quan sát toàn sân từ trên cao (Phím 3)' },
  { id: 'orbit', label: 'Tự do', hint: 'Xoay, thu phóng và di chuyển góc nhìn tự do (Phím 4)' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<DockTab>('explode');
  const [isPanelHidden, setIsPanelHidden] = useState<boolean>(false);
  const [isStatusHidden, setIsStatusHidden] = useState<boolean>(false);
  const [selectedComponent, setSelectedComponent] = useState<JetBotComponentId>('rplidar');
  const [explodeFactor, setExplodeFactor] = useState<number>(0);
  const [mode, setMode] = useState<BotMode>('manual');
  const [aiSpeedScale, setAiSpeedScale] = useState<number>(1.0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('orbit');
  const [manualInput, setManualInput] = useState<ManualInputState>(INITIAL_MANUAL_INPUT);
  const [telemetry, setTelemetry] = useState<JetBotTelemetry>(INITIAL_TELEMETRY);
  const [resetToken, setResetToken] = useState<number>(0);
  const [expandedPhoto, setExpandedPhoto] = useState<JetBotComponentSpec | null>(null);

  // Code Runner state
  const [codeText, setCodeText] = useState<string>(SAMPLE_JETBOT_SCRIPTS[0].code);
  const [isScriptRunning, setIsScriptRunning] = useState<boolean>(false);
  const [scriptActiveLine, setScriptActiveLine] = useState<number | null>(null);
  const [scriptLogs, setScriptLogs] = useState<string[]>([]);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [scriptCommand, setScriptCommand] = useState<ScriptMotorCommand>(IDLE_SCRIPT_CMD);

  const telemetryRef = useRef<JetBotTelemetry>(INITIAL_TELEMETRY);
  const scriptAbortRef = useRef<AbortController | null>(null);

  const handleTelemetryUpdate = useCallback((t: JetBotTelemetry) => {
    telemetryRef.current = t;
    setTelemetry(t);
  }, []);

  const stopRunningScript = useCallback(() => {
    if (scriptAbortRef.current) {
      scriptAbortRef.current.abort();
      scriptAbortRef.current = null;
    }
    setIsScriptRunning(false);
    setScriptActiveLine(null);
    setScriptCommand(IDLE_SCRIPT_CMD);
  }, []);

  const runScriptSource = useCallback(
    (source: string, keepMotorAliveAfterFinish: boolean) => {
      stopRunningScript();
      const controller = new AbortController();
      scriptAbortRef.current = controller;

      setExplodeFactor(0);
      setIsPaused(false);
      setMode('script');
      setScriptError(null);
      setScriptLogs((prev) =>
        keepMotorAliveAfterFinish
          ? [...prev.slice(-20), `>>> ${source}`]
          : ['> Bắt đầu thực thi chương trình...']
      );
      setIsScriptRunning(true);

      executeJetBotScript(source, {
        getTelemetry: () => telemetryRef.current,
        setMotorCommand: (cmd) => setScriptCommand(cmd),
        onLog: (line) => setScriptLogs((prev) => [...prev.slice(-24), line]),
        onActiveLine: (ln) => setScriptActiveLine(ln),
        signal: controller.signal,
      })
        .then(() => {
          if (!controller.signal.aborted && !keepMotorAliveAfterFinish) {
            setScriptLogs((prev) => [...prev.slice(-24), '> Kết thúc chương trình.']);
          }
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') {
            setScriptLogs((prev) => [...prev.slice(-24), '> Đã dừng thực thi bởi người dùng.']);
            return;
          }
          const msg = err instanceof Error ? err.message : 'Lỗi thực thi mã nguồn.';
          setScriptError(msg);
        })
        .finally(() => {
          if (scriptAbortRef.current === controller) {
            scriptAbortRef.current = null;
            setIsScriptRunning(false);
            setScriptActiveLine(null);
            if (!keepMotorAliveAfterFinish) {
              setScriptCommand(IDLE_SCRIPT_CMD);
            }
          }
        });
    },
    [stopRunningScript]
  );

  const handleRunScript = useCallback(() => {
    runScriptSource(codeText, false);
  }, [codeText, runScriptSource]);

  const handleRunQuickCommand = useCallback(
    (cmd: string) => {
      runScriptSource(cmd, true);
    },
    [runScriptSource]
  );

  useEffect(() => {
    return () => {
      scriptAbortRef.current?.abort();
    };
  }, []);

  // Clicking any 3D part highlights it, opens Tách bộ phận tab, and shows its real photo & info
  const handleSelectComponentFrom3D = useCallback((id: JetBotComponentId) => {
    setSelectedComponent(id);
    setActiveTab('explode');
    setIsPanelHidden(false);
    setIsStatusHidden(false);
  }, []);

  const handleSelectTab = useCallback((tab: DockTab) => {
    setActiveTab(tab);
    setIsPanelHidden(false);
    if (tab === 'functions' || tab === 'controls' || tab === 'code') {
      setExplodeFactor(0);
    }
  }, []);

  const handleModeChange = useCallback(
    (nextMode: BotMode) => {
      if (nextMode !== 'script') {
        stopRunningScript();
      }
      setMode(nextMode);
      setIsPaused(false);
      setExplodeFactor(0);
      if (nextMode !== 'manual') {
        setManualInput((prev) => ({ ...prev, pwmOverrideActive: false }));
      }
    },
    [stopRunningScript]
  );

  const handleResetBot = useCallback(() => {
    stopRunningScript();
    setResetToken((n) => n + 1);
    setManualInput(INITIAL_MANUAL_INPUT);
    setIsPaused(false);
    if (mode === 'script') {
      setMode('manual');
    }
  }, [mode, stopRunningScript]);

  const handleUpdateManualButton = useCallback(
    (key: 'forward' | 'backward' | 'left' | 'right' | 'brake', pressed: boolean) => {
      if (pressed && mode !== 'manual') {
        stopRunningScript();
        setMode('manual');
      }
      setManualInput((prev) => ({
        ...prev,
        pwmOverrideActive: false,
        [key]: pressed,
      }));
    },
    [mode, stopRunningScript]
  );

  const handleUpdatePwmSliders = useCallback(
    (left: number, right: number, active: boolean) => {
      if (mode !== 'manual') {
        stopRunningScript();
        setMode('manual');
      }
      setManualInput((prev) => ({
        ...prev,
        pwmOverrideActive: active,
        leftPwmSlider: left,
        rightPwmSlider: right,
      }));
    },
    [mode, stopRunningScript]
  );

  // Global keyboard bindings: WASD / Arrows for driving, Space for brake, H to hide/show side panel
  useEffect(() => {
    const mapKey = (
      code: string
    ): 'forward' | 'backward' | 'left' | 'right' | 'brake' | null => {
      switch (code) {
        case 'KeyW':
        case 'ArrowUp':
          return 'forward';
        case 'KeyS':
        case 'ArrowDown':
          return 'backward';
        case 'KeyA':
        case 'ArrowLeft':
          return 'left';
        case 'KeyD':
        case 'ArrowRight':
          return 'right';
        case 'Space':
          return 'brake';
        default:
          return null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Escape' && expandedPhoto) {
        setExpandedPhoto(null);
        return;
      }

      if (e.code === 'KeyH') {
        setIsPanelHidden((c) => !c);
        return;
      }

      if (e.code === 'KeyF') {
        setIsStatusHidden((s) => !s);
        return;
      }

      if (e.code === 'Digit1') {
        setCameraPreset('chase');
        return;
      }
      if (e.code === 'Digit2') {
        setCameraPreset('pov');
        return;
      }
      if (e.code === 'Digit3') {
        setCameraPreset('top');
        return;
      }
      if (e.code === 'Digit4') {
        setCameraPreset('orbit');
        return;
      }
      if (e.code === 'KeyC') {
        setCameraPreset((curr) => {
          const order: CameraPreset[] = ['chase', 'pov', 'top', 'orbit'];
          const idx = order.indexOf(curr);
          return order[(idx + 1) % order.length];
        });
        return;
      }

      const action = mapKey(e.code);
      if (!action) return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) {
        e.preventDefault();
      }
      if (scriptAbortRef.current) {
        stopRunningScript();
      }
      setMode((curr) => (curr !== 'manual' ? 'manual' : curr));
      setManualInput((prev) => {
        if (prev[action] && !prev.pwmOverrideActive) return prev;
        return { ...prev, pwmOverrideActive: false, [action]: true };
      });
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const action = mapKey(e.code);
      if (!action) return;
      setManualInput((prev) => {
        if (!prev[action]) return prev;
        return { ...prev, [action]: false };
      });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [expandedPhoto, stopRunningScript]);

  const activeSpec =
    JETBOT_COMPONENTS.find((c) => c.id === selectedComponent) ?? JETBOT_COMPONENTS[0];

  return (
    <div className="relative w-screen h-screen flex flex-col bg-[#0b1017] overflow-hidden select-none">
      {!isStatusHidden && (
        <TopBar activeTab={activeTab} onSelectTab={handleSelectTab} onResetBot={handleResetBot} />
      )}

      {/* Non-overlapping Split Workspace: 3D Robot Viewport (Left) + Docked Panel (Right) */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 min-w-0">
        {/* Unobstructed 3D Robot Canvas */}
        <main className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
          <JetBotViewport
            mode={mode}
            explodeFactor={explodeFactor}
            selectedComponent={selectedComponent}
            cameraPreset={cameraPreset}
            aiSpeedScale={aiSpeedScale}
            manualInput={manualInput}
            scriptCommand={scriptCommand}
            resetToken={resetToken}
            isPaused={isPaused}
            onSelectComponent={handleSelectComponentFrom3D}
            onTelemetry={handleTelemetryUpdate}
            onCameraPresetChange={setCameraPreset}
          />

          {/* Quiet corner title & selected part indicator (hidden when status bar is hidden) */}
          {!isStatusHidden && (
            <div className="pointer-events-none absolute top-4 left-5 z-10 max-w-xs">
              <h1 className="text-sm font-semibold text-white tracking-tight">
                Mô phỏng Robot JetBot (CMU 10A)
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Đang chọn: <span className="text-[#76b900] font-medium">{activeSpec.shortName}</span> · Nhấn chi tiết 3D để xem ảnh thật
              </p>
            </div>
          )}

          {/* Corner controls: Quick Explode Toggle, Hide Panel, & Hide Status Bars */}
          <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
            {!isStatusHidden && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setExplodeFactor((v) => (v > 0.5 ? 0 : 1.0));
                    setActiveTab('explode');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    explodeFactor > 0.1
                      ? 'bg-[#76b900] border-[#76b900] text-[#0b1017] font-semibold'
                      : 'bg-[#101722] border-slate-800 text-slate-200 hover:border-slate-600'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{explodeFactor > 0.1 ? 'Lắp lại' : 'Tách bộ phận'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsPanelHidden((h) => !h)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-[#101722] text-xs font-medium text-slate-200 hover:border-slate-600 transition-colors cursor-pointer whitespace-nowrap"
                  title="Ẩn/Hiện bảng điều khiển bên phải (Phím H)"
                >
                  {isPanelHidden ? (
                    <>
                      <PanelRightOpen className="w-3.5 h-3.5 text-[#76b900]" aria-hidden="true" />
                      <span>Mở bảng (H)</span>
                    </>
                  ) : (
                    <>
                      <PanelRightClose className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      <span>Ẩn bảng (H)</span>
                    </>
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setIsStatusHidden((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-[#101722] text-xs font-medium text-slate-200 hover:border-[#76b900] transition-colors cursor-pointer whitespace-nowrap"
              title="Ẩn/Hiện toàn bộ thanh trạng thái để nhìn rõ màn hình 3D (Phím F)"
            >
              {isStatusHidden ? (
                <>
                  <Eye className="w-3.5 h-3.5 text-[#76b900]" aria-hidden="true" />
                  <span>Hiện thanh trạng thái (F)</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span>Ẩn thanh trạng thái (F)</span>
                </>
              )}
            </button>
          </div>

          {/* Bottom-left Camera Mode Selector (Đi theo xe · POV · Từ cao xuống · Tự do) */}
          {!isStatusHidden && (
            <div
              role="group"
              aria-label="Chế độ camera 3D"
              className="absolute bottom-4 left-4 z-10 flex flex-wrap items-center gap-1 p-1 rounded-lg border border-slate-800 bg-[#101722]"
            >
              <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-400 whitespace-nowrap">
                <Camera className="w-3.5 h-3.5 text-[#76b900]" aria-hidden="true" />
                <span>Camera:</span>
              </span>
              {CAMERA_MODES.map((cam) => {
                const isActive = cameraPreset === cam.id;
                return (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => setCameraPreset(cam.id)}
                    title={cam.hint}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-[#76b900] text-[#0b1017] font-semibold'
                        : 'text-slate-300 hover:text-white hover:bg-[#182232]'
                    }`}
                  >
                    {cam.id === 'chase' && <Navigation className="w-3 h-3" aria-hidden="true" />}
                    {cam.id === 'pov' && <Eye className="w-3 h-3" aria-hidden="true" />}
                    {cam.id === 'top' && <Layers className="w-3 h-3" aria-hidden="true" />}
                    {cam.id === 'orbit' && <Compass className="w-3 h-3" aria-hidden="true" />}
                    <span>{cam.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </main>

        {/* Non-overlapping Docked Right Panel */}
        {!isPanelHidden && !isStatusHidden && (
          <SideWorkspace
            activeTab={activeTab}
            onSelectTab={handleSelectTab}
            selectedComponent={selectedComponent}
            onSelectComponent={setSelectedComponent}
            explodeFactor={explodeFactor}
            onExplodeChange={setExplodeFactor}
            onExpandPhoto={setExpandedPhoto}
            mode={mode}
            onModeChange={handleModeChange}
            aiSpeedScale={aiSpeedScale}
            onAiSpeedScaleChange={setAiSpeedScale}
            isPaused={isPaused}
            onTogglePause={() => setIsPaused((p) => !p)}
            cameraPreset={cameraPreset}
            onCameraPresetChange={setCameraPreset}
            manualInput={manualInput}
            onUpdateManualButton={handleUpdateManualButton}
            onUpdatePwmSliders={handleUpdatePwmSliders}
            codeText={codeText}
            onCodeTextChange={setCodeText}
            isScriptRunning={isScriptRunning}
            scriptActiveLine={scriptActiveLine}
            scriptLogs={scriptLogs}
            scriptError={scriptError}
            onRunScript={handleRunScript}
            onStopScript={stopRunningScript}
            onRunQuickCommand={handleRunQuickCommand}
            telemetry={telemetry}
          />
        )}
      </div>

      {/* Real Photo Lightbox Modal */}
      {expandedPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Ảnh thực tế ${expandedPhoto.name}`}
          onClick={() => setExpandedPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full rounded-xl border border-slate-700 bg-[#101722] overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-white">{expandedPhoto.name}</h2>
                <p className="text-xs text-[#76b900]">{expandedPhoto.category}</p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedPhoto(null)}
                aria-label="Đóng ảnh phóng to"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={expandedPhoto.imageUrl}
              alt={`Ảnh thực tế bộ phận ${expandedPhoto.name}`}
              referrerPolicy="no-referrer"
              className="w-full max-h-[65vh] object-contain bg-[#0b1017]"
            />
            <div className="p-4 text-xs text-slate-300 leading-relaxed border-t border-slate-800">
              <p className="font-medium text-white mb-1">{expandedPhoto.photoCaption}</p>
              <p>{expandedPhoto.role}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
