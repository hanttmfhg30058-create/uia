import { useEffect, useRef } from 'react';
import { BotMode, JetBotTelemetry } from '../types/jetbot';

interface CameraPovFeedProps {
  telemetry: JetBotTelemetry;
  mode: BotMode;
}

export function CameraPovFeed({ telemetry, mode }: CameraPovFeedProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    // Sky / Lab ceiling gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.44);
    skyGrad.addColorStop(0, '#090e15');
    skyGrad.addColorStop(1, '#141d2b');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h * 0.44);

    // Lab floor perspective gradient
    const floorGrad = ctx.createLinearGradient(0, h * 0.44, 0, h);
    floorGrad.addColorStop(0, '#161f2c');
    floorGrad.addColorStop(1, '#0e141e');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, h * 0.44, w, h * 0.56);

    // Perspective grid lines on floor
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    const horizonY = h * 0.44;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * 10, horizonY);
      ctx.lineTo(w / 2 + i * 52, h);
      ctx.stroke();
    }
    for (let row = 1; row <= 5; row++) {
      const y = horizonY + Math.pow(row / 5, 1.7) * (h - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Horizon line
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();

    // Render lane guide ribbon if detected
    const lane = telemetry.detections.find((d) => d.kind === 'lane');
    if (lane) {
      const cx = (lane.screenX * 0.5 + 0.5) * w;
      ctx.strokeStyle = mode === 'line_following' ? '#f59e0b' : 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w / 2, h);
      ctx.quadraticCurveTo(w / 2 + (cx - w / 2) * 0.4, h * 0.72, cx, horizonY + 14);
      ctx.stroke();
    }

    // Render bounding boxes for obstacles & targets
    telemetry.detections.forEach((det) => {
      if (det.kind === 'lane') return;
      const cx = (det.screenX * 0.5 + 0.5) * w;
      const cy = (det.screenY * 0.5 + 0.5) * h;
      const bw = Math.max(22, det.boxW * w);
      const bh = Math.max(24, det.boxH * h);
      const bx = cx - bw / 2;
      const by = cy - bh / 2;

      const isTarget = det.kind === 'target';
      const isDanger = !isTarget && det.distance < 0.9;
      const stroke = isTarget ? '#76b900' : isDanger ? '#ef4444' : '#f59e0b';

      // Simple object silhouette inside bounding box
      ctx.fillStyle = isTarget ? 'rgba(118, 185, 0, 0.22)' : 'rgba(245, 158, 11, 0.16)';
      ctx.fillRect(bx, by, bw, bh);

      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, bw, bh);

      // Label tag above box
      ctx.fillStyle = stroke;
      ctx.font = '600 9px "IBM Plex Mono", monospace';
      ctx.fillText(`${det.label} ${det.confidence}%`, Math.max(4, bx), Math.max(10, by - 3));
    });

    // Crosshair & steering vector arrow at bottom center
    ctx.strokeStyle = 'rgba(118, 185, 0, 0.85)';
    ctx.lineWidth = 2;
    const steerX = w / 2 + (telemetry.leftPwm - telemetry.rightPwm) * 32;
    ctx.beginPath();
    ctx.moveTo(w / 2, h - 6);
    ctx.lineTo(steerX, h - 24);
    ctx.stroke();

    ctx.fillStyle = '#76b900';
    ctx.beginPath();
    ctx.arc(steerX, h - 24, 3, 0, Math.PI * 2);
    ctx.fill();
  }, [telemetry, mode]);

  return (
    <div className="rounded-lg border border-slate-800 bg-[#0b1017] overflow-hidden">
      <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-800 text-[11px] text-slate-400">
        <span className="font-medium text-slate-200">Góc nhìn Camera IMX219 (160°)</span>
        <span className="font-mono-tabular">224×224 · 30 FPS</span>
      </div>
      <canvas
        ref={canvasRef}
        width={260}
        height={132}
        className="w-full h-[118px] block"
        aria-label="Mô phỏng góc nhìn camera IMX219 của JetBot"
      />
    </div>
  );
}
