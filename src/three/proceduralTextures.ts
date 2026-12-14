import * as THREE from 'three';

export function createLabFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Matte architectural slate tile background
  ctx.fillStyle = '#141b26';
  ctx.fillRect(0, 0, size, size);

  // Subtle surface grain
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const alpha = Math.random() * 0.035;
    ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Sub-grid (every 64px = 0.25m)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
  ctx.lineWidth = 1;
  for (let p = 0; p <= size; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major meter grid (every 256px = 1m)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= size; p += 256) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Crosshair ticks at meter intersections
  ctx.strokeStyle = 'rgba(118, 185, 0, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= size; x += 256) {
    for (let y = 0; y <= size; y += 256) {
      ctx.beginPath();
      ctx.moveTo(x - 8, y);
      ctx.lineTo(x + 8, y);
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x, y + 8);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 6);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createJetsonPcbTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 400;
  const ctx = canvas.getContext('2d')!;

  // Dark matte PCB solder mask
  ctx.fillStyle = '#0f2922';
  ctx.fillRect(0, 0, 512, 400);

  // Subtle copper trace lines
  ctx.strokeStyle = '#1a4a3d';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const y = 30 + i * 14;
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(180 + (i % 5) * 30, y);
    ctx.lineTo(220 + (i % 5) * 30, y + 18);
    ctx.lineTo(480, y + 18);
    ctx.stroke();
  }

  // Silkscreen markings
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 488, 376);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('NVIDIA JETSON NANO', 26, 46);
  ctx.font = '13px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('P3450 CARRIER · 40-PIN GPIO', 26, 68);
  ctx.fillText('MIPI CSI-2', 392, 365);

  // Gold fiducial pads
  ctx.fillStyle = '#eab308';
  [
    [24, 24],
    [488, 24],
    [24, 376],
    [488, 376],
  ].forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createMotorDriverTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#143357';
  ctx.fillRect(0, 0, 256, 192);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, 240, 176);

  // IC chips
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(54, 58, 60, 60);
  ctx.fillRect(142, 68, 48, 48);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('PCA9685 PWM', 22, 32);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('I2C 0x60 · TB6612', 22, 168);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createTireTreadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181b20';
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = '#252a32';
  for (let x = 0; x < 256; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 8, 0);
    ctx.lineTo(x + 14, 64);
    ctx.lineTo(x + 8, 128);
    ctx.lineTo(x, 128);
    ctx.lineTo(x + 6, 64);
    ctx.closePath();
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createConeStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, 128, 256);

  // Reflective white bands
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 82, 128, 34);
  ctx.fillRect(0, 148, 128, 28);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export interface OledDisplayHandle {
  texture: THREE.CanvasTexture;
  update: (
    modeLabel: string,
    leftPwm: number,
    rightPwm: number,
    batteryPct: number,
    customText?: string
  ) => void;
}

export function createOledDisplayTexture(maxAnisotropy: number): OledDisplayHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  let lastHash = '';

  const update = (
    modeLabel: string,
    leftPwm: number,
    rightPwm: number,
    batteryPct: number,
    customText?: string
  ) => {
    const l = Math.round(leftPwm * 100);
    const r = Math.round(rightPwm * 100);
    const bat = Math.round(batteryPct);
    const msg = customText ? customText.slice(0, 22) : '';
    const hash = `${modeLabel}|${l}|${r}|${bat}|${msg}`;
    if (hash === lastHash) return;
    lastHash = hash;

    ctx.fillStyle = '#030712';
    ctx.fillRect(0, 0, 256, 80);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 252, 76);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(msg || 'IP: 192.168.1.42', 10, 21);

    ctx.fillStyle = '#a3e635';
    ctx.font = '13px monospace';
    ctx.fillText(`MODE: ${modeLabel}`, 10, 42);

    ctx.fillStyle = '#e0f2fe';
    ctx.font = '13px monospace';
    ctx.fillText(`L:${l}% R:${r}%  BAT:${bat}%`, 10, 64);

    texture.needsUpdate = true;
  };

  update('MANUAL', 0, 0, 96);

  return { texture, update };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createCsiRibbonTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 256, 128);

  // Fine copper/silver conductor lines along length
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  for (let y = 8; y < 120; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Printed AWM cable markings like the real white cable in photo
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('AWM 20706  105C  60V  VW-1', 18, 68);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createWavesharePcbTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 448;
  const ctx = canvas.getContext('2d')!;

  // Matte black Waveshare solder mask
  ctx.fillStyle = '#12161c';
  ctx.fillRect(0, 0, 512, 448);

  // Subtle gold/copper trace bus
  ctx.strokeStyle = '#252d3a';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const y = 36 + i * 20;
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(220, y);
    ctx.lineTo(260, y + 12);
    ctx.lineTo(484, y + 12);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.52)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 492, 428);

  // Silkscreen labels matching real Waveshare JetBot expansion board
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('WAVESHARE JETBOT EXPANSION', 24, 38);

  ctx.font = 'bold 13px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('PCA9685 + TB6612FNG · I2C 0x60', 24, 60);
  ctx.fillText('MOTOR M1 (L)', 24, 412);
  ctx.fillText('MOTOR M2 (R)', 365, 412);
  ctx.fillText('ON / OFF', 90, 44);
  ctx.fillText('12.6V DC', 390, 44);
  ctx.fillText('OLED SSD1306', 202, 428);

  // Gold solder pads
  ctx.fillStyle = '#eab308';
  [
    [28, 28],
    [484, 28],
    [28, 420],
    [484, 420],
  ].forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createRplidarCapTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, size, size);

  // Concentric brushed mold rings
  ctx.strokeStyle = '#262c36';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 224, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 132, 0, Math.PI * 2);
  ctx.stroke();

  // Embossed dark-gray RPLIDAR wordmark like the user's photo
  ctx.fillStyle = '#3b424f';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RPLIDAR', size / 2, size / 2 - 10);

  ctx.fillStyle = '#4b5563';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('A1M8 · 360° LASER', size / 2, size / 2 + 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}
