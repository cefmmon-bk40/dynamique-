import React, { useEffect, useRef } from 'react';
import {
  CABIN_HEIGHT_M,
  DynamicsResult,
  KinematicsState,
  SHAFT_MAX_M,
  SHAFT_MIN_M,
  VectorVisibility,
  formatFr,
} from '../physics/elevatorPhysics';

interface ElevatorCanvasProps {
  kinematics: KinematicsState;
  dynamics: DynamicsResult;
  M: number;
  m: number;
  g: number;
  vectors: VectorVisibility;
  onToggleVector: (key: keyof VectorVisibility) => void;
  isRunning: boolean;
}

interface RenderSnapshot {
  kinematics: KinematicsState;
  dynamics: DynamicsResult;
  M: number;
  m: number;
  g: number;
  vectors: VectorVisibility;
  isRunning: boolean;
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lineWidth = 3,
  headSize = 10,
  glow = true
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;

  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
  }

  // Shaft stops slightly before tip so arrowhead stays crisp
  const shaftEndX = x2 - Math.cos(angle) * (headSize * 0.65);
  const shaftEndY = y2 - Math.sin(angle) * (headSize * 0.65);

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headSize * Math.cos(angle - Math.PI / 6),
    y2 - headSize * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    x2 - headSize * Math.cos(angle + Math.PI / 6),
    y2 - headSize * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawVectorLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  subtext: string | null,
  x: number,
  y: number,
  color: string,
  align: 'left' | 'right' = 'left'
) {
  ctx.save();
  ctx.font = '600 12px "JetBrains Mono", monospace';
  const mainW = ctx.measureText(text).width;
  ctx.font = '500 10.5px "JetBrains Mono", monospace';
  const subW = subtext ? ctx.measureText(subtext).width : 0;
  const boxW = Math.max(mainW, subW) + 14;
  const boxH = subtext ? 34 : 22;

  const bx = align === 'left' ? x : x - boxW;
  const by = y - boxH / 2;

  ctx.fillStyle = 'rgba(7, 9, 14, 0.88)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 5);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillText(text, bx + 7, by + 4);

  if (subtext) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillText(subtext, bx + 7, by + 18);
  }
  ctx.restore();
}

export const ElevatorCanvas: React.FC<ElevatorCanvasProps> = ({
  kinematics,
  dynamics,
  M,
  m,
  g,
  vectors,
  onToggleVector,
  isRunning,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<RenderSnapshot>({
    kinematics,
    dynamics,
    M,
    m,
    g,
    vectors,
    isRunning,
  });

  stateRef.current = {
    kinematics,
    dynamics,
    M,
    m,
    g,
    vectors,
    isRunning,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(300, Math.floor(rect.width));
      height = Math.max(420, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    const render = (nowMs: number) => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawScene(ctx, width, height, stateRef.current, nowMs * 0.001);
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  const toggleItems: Array<{
    key: keyof VectorVisibility;
    label: string;
    colorClass: string;
    activeClass: string;
  }> = [
    {
      key: 'T',
      label: 'T (Tension)',
      colorClass: 'text-emerald-400',
      activeClass: 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300',
    },
    {
      key: 'P',
      label: 'P (Poids)',
      colorClass: 'text-rose-400',
      activeClass: 'border-rose-500/50 bg-rose-500/10 text-rose-300',
    },
    {
      key: 'Rn',
      label: 'Rn (Réaction)',
      colorClass: 'text-amber-400',
      activeClass: 'border-amber-500/50 bg-amber-500/10 text-amber-300',
    },
    {
      key: 'a',
      label: 'a (Accél.)',
      colorClass: 'text-cyan-400',
      activeClass: 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300',
    },
    {
      key: 'labels',
      label: 'Étiquettes',
      colorClass: 'text-slate-300',
      activeClass: 'border-slate-500/60 bg-slate-800 text-slate-100',
    },
  ];

  return (
    <section
      aria-label="Simulation 2D de la cage d'ascenseur"
      className="flex flex-col rounded-xl border border-slate-800/90 bg-[#0B0F17] overflow-hidden h-full"
    >
      {/* Top Vector Toggle Toolbar & Live Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800/90 bg-[#0F1521]">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold tracking-tight text-slate-100 whitespace-nowrap">
            Cage d&apos;Ascenseur (Oz ↑)
          </h2>
          <span className="hidden sm:inline text-xs font-mono text-slate-400">
            0 m – 30 m
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Visibilité des vecteurs">
          {toggleItems.map((item) => {
            const active = vectors[item.key];
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleVector(item.key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? item.activeClass
                    : 'border-slate-800 bg-slate-900/60 text-slate-500 hover:text-slate-300 hover:border-slate-700'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Scale & Kinematic Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-slate-800/70 border-b border-slate-800/90">
        <div className="bg-[#0B0F17] px-3 py-2">
          <div className="text-[11px] text-slate-400">Altitude z(t)</div>
          <div className="text-sm font-mono font-semibold text-slate-100">
            {formatFr(kinematics.z, 2)} <span className="text-xs text-slate-400 font-normal">m</span>
          </div>
        </div>
        <div className="bg-[#0B0F17] px-3 py-2">
          <div className="text-[11px] text-slate-400">Vitesse v(t)</div>
          <div className="text-sm font-mono font-semibold text-slate-100">
            {kinematics.v >= 0 ? '+' : ''}
            {formatFr(kinematics.v, 2)} <span className="text-xs text-slate-400 font-normal">m/s</span>
          </div>
        </div>
        <div className="bg-[#0B0F17] px-3 py-2">
          <div className="text-[11px] text-slate-400">Pèse-personne (N)</div>
          <div
            data-testid="scale-newtons"
            className="text-sm font-mono font-semibold text-amber-400"
          >
            {formatFr(dynamics.reaction, 1)} <span className="text-xs text-amber-400/70 font-normal">N</span>
          </div>
        </div>
        <div className="bg-[#0B0F17] px-3 py-2">
          <div className="text-[11px] text-slate-400">Masse apparente (Rn/g)</div>
          <div
            data-testid="scale-kg"
            className="text-sm font-mono font-semibold text-amber-300"
          >
            {formatFr(dynamics.apparentMassKg, 1)}{' '}
            <span className="text-xs text-amber-300/70 font-normal">kg</span>
          </div>
        </div>
      </div>

      {/* Free-fall / Cable Rupture Non-Overlapping Alert Strip */}
      {dynamics.isFreeFall && (
        <div
          data-testid="weightless-badge"
          role="status"
          className="flex items-center justify-center gap-2 border-b border-rose-500/40 bg-rose-950/75 px-3 py-1.5 text-xs font-mono font-semibold tracking-wide text-rose-200"
        >
          <span aria-hidden="true">▲</span>
          <span>APESANTEUR / RUPTURE CÂBLE — T = 0 N · Rn = 0 N</span>
        </div>
      )}

      {/* Canvas Stage */}
      <div
        ref={containerRef}
        className="relative flex-1 min-h-[410px] w-full bg-[#07090E]"
      >
        <canvas
          ref={canvasRef}
          data-testid="elevator-canvas"
          aria-label={`Simulation visuelle de l'ascenseur à z = ${formatFr(kinematics.z, 2)} mètres`}
          className="block w-full h-full"
        />

        {/* Boundary Indicator */}
        {kinematics.boundaryHit && (
          <div className="pointer-events-none absolute bottom-3 right-3 rounded-md border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-[11px] font-mono text-slate-300">
            {kinematics.boundaryHit === 'bottom'
              ? 'Butée basse (z = 0,00 m)'
              : `Butée haute (z = ${formatFr(MAX_CABIN_Z_M_DISPLAY, 1)} m)`}
          </div>
        )}
      </div>
    </section>
  );
};

const MAX_CABIN_Z_M_DISPLAY = SHAFT_MAX_M - CABIN_HEIGHT_M;

function drawScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  snap: RenderSnapshot,
  timeSec: number
) {
  const { kinematics, dynamics, M, m, g, vectors } = snap;

  // Background fill
  ctx.fillStyle = '#07090E';
  ctx.fillRect(0, 0, width, height);

  // Layout geometry
  const topHeaderH = 66; // Machine room & pulley space
  const bottomPad = 24;
  const shaftLeft = Math.max(82, width * 0.22);
  const shaftRight = Math.min(width - 82, width * 0.78);
  const shaftW = Math.max(150, shaftRight - shaftLeft);
  const shaftCenterX = (shaftLeft + shaftRight) / 2;

  const shaftTopY = topHeaderH;
  const shaftBottomY = height - bottomPad;
  const shaftPixelH = Math.max(200, shaftBottomY - shaftTopY);

  const pxPerMeter = shaftPixelH / (SHAFT_MAX_M - SHAFT_MIN_M);
  const zToY = (zMeters: number) => shaftBottomY - (zMeters - SHAFT_MIN_M) * pxPerMeter;

  // Subtle background grid inside shaft
  ctx.save();
  ctx.fillStyle = '#0B101A';
  ctx.fillRect(shaftLeft, shaftTopY, shaftW, shaftPixelH);

  // Horizontal altitude lines & ruler ticks (0m to 30m)
  for (let meter = 0; meter <= SHAFT_MAX_M; meter += 1) {
    const y = zToY(meter);
    const isMajor = meter % 5 === 0;

    ctx.strokeStyle = isMajor ? 'rgba(148, 163, 184, 0.22)' : 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = isMajor ? 1 : 0.75;
    if (isMajor) {
      ctx.setLineDash([4, 4]);
    } else {
      ctx.setLineDash([]);
    }
    ctx.beginPath();
    ctx.moveTo(shaftLeft, y);
    ctx.lineTo(shaftRight, y);
    ctx.stroke();

    // Left ruler tick
    ctx.setLineDash([]);
    ctx.strokeStyle = isMajor ? '#64748B' : '#334155';
    ctx.lineWidth = isMajor ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(shaftLeft - (isMajor ? 9 : 5), y);
    ctx.lineTo(shaftLeft, y);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${meter} m`, shaftLeft - 12, y);
    }
  }
  ctx.restore();

  // Oz vertical reference axis on far left
  ctx.save();
  const ozX = Math.max(20, shaftLeft - 62);
  drawArrow(ctx, ozX, shaftBottomY, ozX, shaftTopY + 4, '#64748B', 1.5, 7, false);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('z (+)', ozX, shaftTopY - 4);
  ctx.restore();

  // Shaft walls & steel guide rails
  ctx.save();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(shaftLeft, shaftTopY, shaftW, shaftPixelH);

  // Inner guide rails
  const railInset = 10;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(shaftLeft + railInset, shaftTopY);
  ctx.lineTo(shaftLeft + railInset, shaftBottomY);
  ctx.moveTo(shaftRight - railInset, shaftTopY);
  ctx.lineTo(shaftRight - railInset, shaftBottomY);
  ctx.stroke();
  ctx.restore();

  // Bottom damper springs at z = 0m
  ctx.save();
  const springXs = [shaftCenterX - shaftW * 0.22, shaftCenterX + shaftW * 0.22];
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  for (const sx of springXs) {
    ctx.beginPath();
    ctx.moveTo(sx - 8, shaftBottomY);
    ctx.lineTo(sx + 8, shaftBottomY);
    ctx.moveTo(sx, shaftBottomY);
    ctx.lineTo(sx - 5, shaftBottomY - 4);
    ctx.lineTo(sx + 5, shaftBottomY - 8);
    ctx.lineTo(sx, shaftBottomY - 12);
    ctx.stroke();
  }
  ctx.restore();

  // Top Machine Room & Pulley Motor
  const pulleyRadius = 20;
  const pulleyX = shaftCenterX;
  const pulleyY = shaftTopY - 24;

  ctx.save();
  // Machine room platform beam
  ctx.fillStyle = '#141B29';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(shaftLeft - 8, shaftTopY - 54, shaftW + 16, 54, 6);
  ctx.fill();
  ctx.stroke();

  // Motor housing beside pulley
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#475569';
  ctx.beginPath();
  ctx.roundRect(pulleyX + pulleyRadius + 10, pulleyY - 16, 48, 32, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MOTEUR', pulleyX + pulleyRadius + 34, pulleyY);

  // Pulley support bracket
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pulleyX - 18, shaftTopY);
  ctx.lineTo(pulleyX, pulleyY);
  ctx.lineTo(pulleyX + 18, shaftTopY);
  ctx.stroke();

  // Rotating Pulley Wheel (rotation angle proportional to z)
  const wheelAngle = (kinematics.z / 0.4) * Math.PI * 0.5;
  ctx.beginPath();
  ctx.arc(pulleyX, pulleyY, pulleyRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.strokeStyle = dynamics.isFreeFall ? '#F43F5E' : '#94A3B8';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Spokes
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const ang = wheelAngle + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(pulleyX, pulleyY);
    ctx.lineTo(
      pulleyX + Math.cos(ang) * (pulleyRadius - 3),
      pulleyY + Math.sin(ang) * (pulleyRadius - 3)
    );
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(pulleyX, pulleyY, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#CBD5E1';
  ctx.fill();
  ctx.restore();

  // Cabin geometry (keep readable minimum pixel height so person + scale + labels are crystal clear)
  const cabinBottomY = zToY(kinematics.z);
  const cabinH = Math.max(76, CABIN_HEIGHT_M * pxPerMeter);
  const cabinTopY = cabinBottomY - cabinH;
  const cabinW = Math.min(180, shaftW - 36);
  const cabinLeft = shaftCenterX - cabinW / 2;
  const cabinRight = shaftCenterX + cabinW / 2;
  const cabinCenterY = (cabinTopY + cabinBottomY) / 2;

  // Steel Cable (from pulley bottom/center down to cabin roof anchor)
  const cableStartY = pulleyY + pulleyRadius;
  const cableEndY = cabinTopY - 6;
  ctx.save();
  if (dynamics.isFreeFall) {
    // Slack / wavy cable when T = 0 N
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const cy = cableStartY + (cableEndY - cableStartY) * frac;
      const envelope = Math.sin(frac * Math.PI);
      const wave = Math.sin(frac * 14 - timeSec * 10) * 10 * envelope;
      const cx = shaftCenterX + wave;
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // Taut steel cable with subtle emerald glow proportional to tension
    const tensionRatio = Math.min(1, dynamics.tension / 18000);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2.6;
    if (dynamics.tension > 0) {
      ctx.shadowColor = '#10B981';
      ctx.shadowBlur = 4 + tensionRatio * 8;
    }
    ctx.beginPath();
    ctx.moveTo(shaftCenterX, cableStartY);
    ctx.lineTo(shaftCenterX, cableEndY);
    ctx.stroke();
  }
  ctx.restore();

  // Cabin Body (Mass M)
  ctx.save();
  // Roof attachment shackle
  ctx.fillStyle = '#475569';
  ctx.fillRect(shaftCenterX - 10, cabinTopY - 7, 20, 7);

  // Outer cabin chassis
  ctx.fillStyle = '#131C2E';
  ctx.strokeStyle = dynamics.isFreeFall ? '#F43F5E' : '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cabinLeft, cabinTopY, cabinW, cabinH, 5);
  ctx.fill();
  ctx.stroke();

  // Interior cutaway window
  const wallPad = 7;
  ctx.fillStyle = '#0B111E';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(
    cabinLeft + wallPad,
    cabinTopY + wallPad,
    cabinW - wallPad * 2,
    cabinH - wallPad * 2 - 4,
    3
  );
  ctx.fill();
  ctx.stroke();

  // Cabin mass label inside top corner of cabin
  ctx.fillStyle = '#64748B';
  ctx.font = '500 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`M=${M}kg`, cabinLeft + 11, cabinTopY + 10);

  // Floor base inside cabin
  const cabinFloorY = cabinBottomY - 9;

  // Digital Weighing Scale (Pèse-personne) on cabin floor
  const scaleW = Math.min(68, cabinW * 0.48);
  const scaleH = 9;
  const scaleX = shaftCenterX - scaleW / 2;
  const scaleY = cabinFloorY - scaleH;

  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = dynamics.isFreeFall ? '#F43F5E' : '#F59E0B';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(scaleX, scaleY, scaleW, scaleH, 2);
  ctx.fill();
  ctx.stroke();

  // Small LED display strip on the scale front
  ctx.fillStyle = dynamics.isFreeFall ? '#F43F5E' : '#F59E0B';
  ctx.fillRect(shaftCenterX - 12, scaleY + 3, 24, 3);

  // Person (Mass m) standing on (or floating slightly above) the scale
  if (m > 0) {
    const floatPx = kinematics.personFloatOffset * Math.max(24, pxPerMeter * 1.4);
    // Subtle knee bend compression when Rn > P
    const loadRatio = dynamics.personWeight > 0 ? dynamics.reaction / dynamics.personWeight : 1;
    const squatPx = loadRatio > 1 ? Math.min(4, (loadRatio - 1) * 3.5) : 0;

    const feetY = scaleY - floatPx;
    const personH = Math.min(cabinH * 0.64, 52) - squatPx;
    const headR = Math.max(5.5, personH * 0.14);
    const shoulderY = feetY - personH * 0.68;
    const hipY = feetY - personH * 0.34;
    const headY = shoulderY - headR - 3;

    ctx.strokeStyle = dynamics.isFreeFall ? '#FDE68A' : '#E2E8F0';
    ctx.fillStyle = dynamics.isFreeFall ? '#FDE68A' : '#E2E8F0';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Head
    ctx.beginPath();
    ctx.arc(shaftCenterX, headY, headR, 0, Math.PI * 2);
    ctx.fill();

    // Torso
    ctx.beginPath();
    ctx.moveTo(shaftCenterX, shoulderY);
    ctx.lineTo(shaftCenterX, hipY);
    ctx.stroke();

    // Arms (raised slightly when floating in weightlessness!)
    const armOffset = dynamics.isFreeFall ? -9 : 8;
    ctx.beginPath();
    ctx.moveTo(shaftCenterX - 10, shoulderY + armOffset);
    ctx.lineTo(shaftCenterX, shoulderY + 2);
    ctx.lineTo(shaftCenterX + 10, shoulderY + armOffset);
    ctx.stroke();

    // Legs
    const kneeBend = squatPx > 1 ? 3 : 0;
    ctx.beginPath();
    ctx.moveTo(shaftCenterX - 7, feetY);
    ctx.lineTo(shaftCenterX - 5 - kneeBend, (hipY + feetY) / 2);
    ctx.lineTo(shaftCenterX, hipY);
    ctx.lineTo(shaftCenterX + 5 + kneeBend, (hipY + feetY) / 2);
    ctx.lineTo(shaftCenterX + 7, feetY);
    ctx.stroke();

    // Person mass label
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(`m=${m}kg`, cabinRight - 11, cabinTopY + 10);
  } else {
    ctx.fillStyle = '#64748B';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Cabine à vide (m = 0)', shaftCenterX, cabinCenterY);
  }

  // Live digital readout callout beside the scale on cabin floor
  const scaleReadoutX = cabinRight + 10;
  const scaleReadoutY = scaleY - 12;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = dynamics.isFreeFall ? 'rgba(244, 63, 94, 0.5)' : 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(scaleReadoutX, scaleReadoutY, 108, 34, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = dynamics.isFreeFall ? '#FDA4AF' : '#FBBF24';
  ctx.font = '600 10.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${formatFr(dynamics.reaction, 1)} N`, scaleReadoutX + 7, scaleReadoutY + 4);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 10px "JetBrains Mono", monospace';
  ctx.fillText(`${formatFr(dynamics.apparentMassKg, 1)} kg app.`, scaleReadoutX + 7, scaleReadoutY + 18);

  // Connector line from scale to readout
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(scaleX + scaleW, scaleY + 4);
  ctx.lineTo(scaleReadoutX, scaleY + 4);
  ctx.stroke();
  ctx.restore();

  // Dynamic Scaled Vectors
  // Scale force vectors proportionally (reference ~ 8000 N -> ~70 px, bounded so arrows stay inside canvas)
  const forceScale = (N: number) => {
    if (N <= 0.1) return 0;
    return Math.min(115, Math.max(18, (N / 10000) * 78));
  };

  // 1. T (Tension du câble - Emerald Green) pointing UP from cabin roof
  if (vectors.T) {
    const tLen = forceScale(dynamics.tension);
    if (tLen > 0) {
      const tipY = Math.max(shaftTopY + 10, cabinTopY - 7 - tLen);
      drawArrow(ctx, shaftCenterX, cabinTopY - 7, shaftCenterX, tipY, '#10B981', 3.2, 10, true);
      if (vectors.labels) {
        drawVectorLabel(
          ctx,
          'T',
          `${formatFr(dynamics.tension, 0)} N`,
          shaftCenterX + 12,
          (cabinTopY - 7 + tipY) / 2,
          '#10B981',
          'left'
        );
      }
    } else if (vectors.labels) {
      drawVectorLabel(
        ctx,
        'T = 0 N',
        'câble détendu',
        shaftCenterX + 12,
        Math.max(shaftTopY + 22, cabinTopY - 22),
        '#F43F5E',
        'left'
      );
    }
  }

  // 2. P (Poids total = (M+m)g - Coral Red) pointing DOWN from center of mass
  if (vectors.P) {
    const pLen = forceScale(dynamics.totalWeight);
    const tipY = Math.min(height - 10, cabinCenterY + pLen);
    drawArrow(ctx, shaftCenterX - 18, cabinCenterY, shaftCenterX - 18, tipY, '#F43F5E', 3.2, 10, true);
    if (vectors.labels) {
      drawVectorLabel(
        ctx,
        'P',
        `${formatFr(dynamics.totalWeight, 0)} N`,
        shaftCenterX - 28,
        Math.min(height - 24, cabinCenterY + pLen * 0.6),
        '#F43F5E',
        'right'
      );
    }
  }

  // 3. Rn (Réaction normale - Amber Gold) pointing UP on the person from the scale
  if (vectors.Rn && m > 0) {
    // Scale Rn slightly relative to person weight so it's clearly visible next to P & T
    const rnLen =
      dynamics.reaction <= 0.1
        ? 0
        : Math.min(82, Math.max(16, (dynamics.reaction / Math.max(300, m * g)) * 42));
    if (rnLen > 0) {
      const startY = scaleY;
      const tipY = startY - rnLen;
      drawArrow(ctx, shaftCenterX + 20, startY, shaftCenterX + 20, tipY, '#F59E0B', 2.8, 9, true);
      if (vectors.labels) {
        drawVectorLabel(
          ctx,
          'Rn',
          `${formatFr(dynamics.reaction, 0)} N`,
          shaftCenterX + 30,
          (startY + tipY) / 2,
          '#F59E0B',
          'left'
        );
      }
    } else if (vectors.labels) {
      drawVectorLabel(ctx, 'Rn = 0 N', null, shaftCenterX + 28, scaleY - 14, '#F59E0B', 'left');
    }
  }

  // 4. a (Vecteur accélération - Cyan) drawn beside the cabin
  if (vectors.a) {
    const ax = cabinLeft - 24;
    const activeA = kinematics.a;
    if (Math.abs(activeA) >= 0.05) {
      const aLen = Math.min(80, Math.max(18, Math.abs(activeA) * 7.5));
      const tipY = activeA > 0 ? cabinCenterY - aLen : cabinCenterY + aLen;
      drawArrow(ctx, ax, cabinCenterY, ax, tipY, '#06B6D4', 3, 9, true);
      if (vectors.labels) {
        drawVectorLabel(
          ctx,
          'a',
          `${activeA > 0 ? '+' : ''}${formatFr(activeA, 2)} m/s²`,
          ax - 10,
          (cabinCenterY + tipY) / 2,
          '#06B6D4',
          'right'
        );
      }
    } else {
      ctx.save();
      ctx.fillStyle = '#06B6D4';
      ctx.beginPath();
      ctx.arc(ax, cabinCenterY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (vectors.labels) {
        drawVectorLabel(ctx, 'a = 0', 'MRU / Repos', ax - 10, cabinCenterY, '#06B6D4', 'right');
      }
    }
  }
}
