import React, { useEffect, useRef, useState } from 'react';
import { DataSample, SHAFT_MAX_M, formatFr } from '../physics/elevatorPhysics';

interface TelemetryChartsProps {
  samples: DataSample[];
  latest: DataSample;
}

interface ChartCardProps {
  title: string;
  readout: React.ReactNode;
  samples: DataSample[];
  renderSeries: (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    samples: DataSample[],
    hoverIndex: number | null
  ) => void;
  formatTooltip: (sample: DataSample) => string;
}

const SingleChartCard: React.FC<ChartCardProps> = ({
  title,
  readout,
  samples,
  renderSeries,
  formatTooltip,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const draw = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(120, Math.floor(rect.height));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderSeries(ctx, w, h, samples, hoverIdx);
    };

    const observer = new ResizeObserver(draw);
    observer.observe(wrap);
    draw();

    return () => observer.disconnect();
  }, [samples, hoverIdx, renderSeries]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (samples.length < 2 || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const padL = 44;
    const padR = 12;
    const plotW = Math.max(10, rect.width - padL - padR);
    const relX = (e.clientX - rect.left - padL) / plotW;
    if (relX < 0 || relX > 1) {
      setHoverIdx(null);
      return;
    }
    const idx = Math.min(samples.length - 1, Math.max(0, Math.round(relX * (samples.length - 1))));
    setHoverIdx(idx);
  };

  const hoveredSample = hoverIdx !== null && samples[hoverIdx] ? samples[hoverIdx] : null;

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#0B0F17] p-3 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="text-xs font-semibold text-slate-200 whitespace-nowrap">{title}</h3>
        <div className="text-xs font-mono tabular-nums">{readout}</div>
      </div>

      <div ref={wrapRef} className="relative h-[128px] w-full">
        <canvas
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
          className="block w-full h-full cursor-crosshair"
        />
        {hoveredSample && (
          <div className="pointer-events-none absolute top-1 right-2 rounded border border-slate-700 bg-[#07090E]/95 px-2 py-0.5 text-[10.5px] font-mono text-slate-200">
            {formatTooltip(hoveredSample)}
          </div>
        )}
      </div>
    </div>
  );
};

function drawGridAndAxes(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  yMin: number,
  yMax: number,
  tStart: number,
  tEnd: number,
  unit: string
) {
  const padL = 44;
  const padR = 12;
  const padT = 10;
  const padB = 22;
  const plotW = Math.max(10, w - padL - padR);
  const plotH = Math.max(10, h - padT - padB);

  ctx.fillStyle = '#07090E';
  ctx.fillRect(0, 0, w, h);

  // Horizontal grid lines (4 divisions)
  ctx.font = '500 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const y = padT + plotH * (1 - frac);
    const val = yMin + (yMax - yMin) * frac;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    const label = Math.abs(val) >= 1000 ? `${(val / 1000).toFixed(1)}k` : val.toFixed(1);
    ctx.fillText(label, padL - 6, y);
  }

  // Time axis labels
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#64748B';
  ctx.fillText(`${formatFr(tStart, 1)}s`, padL, padT + plotH + 5);
  ctx.fillText(`${formatFr((tStart + tEnd) / 2, 1)}s`, padL + plotW / 2, padT + plotH + 5);
  ctx.fillText(`${formatFr(tEnd, 1)}s`, padL + plotW - 10, padT + plotH + 5);

  return { padL, padR, padT, padB, plotW, plotH };
}

function drawLineTrace(
  ctx: CanvasRenderingContext2D,
  samples: DataSample[],
  padL: number,
  padT: number,
  plotW: number,
  plotH: number,
  yMin: number,
  yMax: number,
  accessor: (s: DataSample) => number,
  color: string,
  hoverIndex: number | null
) {
  if (samples.length === 0) return;

  const span = Math.max(1e-3, yMax - yMin);
  const toX = (idx: number) =>
    samples.length <= 1 ? padL : padL + (idx / (samples.length - 1)) * plotW;
  const toY = (val: number) => padT + plotH * (1 - (val - yMin) / span);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  samples.forEach((s, i) => {
    const x = toX(i);
    const y = toY(accessor(s));
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Current endpoint dot
  const lastIdx = samples.length - 1;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(toX(lastIdx), toY(accessor(samples[lastIdx])), 3, 0, Math.PI * 2);
  ctx.fill();

  if (hoverIndex !== null && samples[hoverIndex]) {
    const hx = toX(hoverIndex);
    const hy = toY(accessor(samples[hoverIndex]));
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx, padT);
    ctx.lineTo(hx, padT + plotH);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(hx, hy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export const TelemetryCharts: React.FC<TelemetryChartsProps> = ({ samples, latest }) => {
  const tStart = samples.length > 0 ? samples[0].t : 0;
  const tEnd = samples.length > 1 ? samples[samples.length - 1].t : tStart + 10;

  return (
    <section
      aria-label="Graphiques cinématiques et dynamiques en temps réel"
      className="grid grid-cols-1 lg:grid-cols-3 gap-4"
    >
      {/* 1. Position z(t) */}
      <SingleChartCard
        title="Position z(t) (m)"
        samples={samples}
        readout={<span className="text-slate-100">{formatFr(latest.z, 2)} m</span>}
        formatTooltip={(s) => `t=${formatFr(s.t, 2)}s · z=${formatFr(s.z, 2)}m`}
        renderSeries={(ctx, w, h, data, hoverIdx) => {
          const { padL, padT, plotW, plotH } = drawGridAndAxes(
            ctx,
            w,
            h,
            0,
            SHAFT_MAX_M,
            tStart,
            tEnd,
            'm'
          );
          drawLineTrace(ctx, data, padL, padT, plotW, plotH, 0, SHAFT_MAX_M, (s) => s.z, '#38BDF8', hoverIdx);
        }}
      />

      {/* 2. Vitesse v(t) */}
      <SingleChartCard
        title="Vitesse v(t) (m/s)"
        samples={samples}
        readout={
          <span className="text-cyan-300">
            {latest.v >= 0 ? '+' : ''}
            {formatFr(latest.v, 2)} m/s
          </span>
        }
        formatTooltip={(s) => `t=${formatFr(s.t, 2)}s · v=${formatFr(s.v, 2)}m/s`}
        renderSeries={(ctx, w, h, data, hoverIdx) => {
          const maxAbsV = Math.max(
            6,
            ...data.map((s) => Math.abs(s.v) * 1.15)
          );
          const yMin = -Math.ceil(maxAbsV);
          const yMax = Math.ceil(maxAbsV);
          const { padL, padT, plotW, plotH } = drawGridAndAxes(
            ctx,
            w,
            h,
            yMin,
            yMax,
            tStart,
            tEnd,
            'm/s'
          );
          // Zero line highlight
          const zeroY = padT + plotH * 0.5;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(padL, zeroY);
          ctx.lineTo(padL + plotW, zeroY);
          ctx.stroke();
          ctx.setLineDash([]);

          drawLineTrace(ctx, data, padL, padT, plotW, plotH, yMin, yMax, (s) => s.v, '#06B6D4', hoverIdx);
        }}
      />

      {/* 3. Tension T(t) & Réaction Rn(t) */}
      <SingleChartCard
        title="Tension T(t) & Réaction Rn(t) (N)"
        samples={samples}
        readout={
          <div className="flex items-center gap-2.5">
            <span className="text-emerald-400">T:{formatFr(latest.T, 0)}N</span>
            <span className="text-amber-400">Rn:{formatFr(latest.Rn, 0)}N</span>
          </div>
        }
        formatTooltip={(s) =>
          `t=${formatFr(s.t, 2)}s · T=${formatFr(s.T, 0)}N · Rn=${formatFr(s.Rn, 0)}N`
        }
        renderSeries={(ctx, w, h, data, hoverIdx) => {
          const maxForce = Math.max(
            2000,
            ...data.map((s) => Math.max(s.T, s.Rn) * 1.15)
          );
          const yMax = Math.ceil(maxForce / 1000) * 1000;
          const { padL, padT, plotW, plotH } = drawGridAndAxes(
            ctx,
            w,
            h,
            0,
            yMax,
            tStart,
            tEnd,
            'N'
          );
          drawLineTrace(ctx, data, padL, padT, plotW, plotH, 0, yMax, (s) => s.T, '#10B981', hoverIdx);
          drawLineTrace(ctx, data, padL, padT, plotW, plotH, 0, yMax, (s) => s.Rn, '#F59E0B', hoverIdx);
        }}
      />
    </section>
  );
};
