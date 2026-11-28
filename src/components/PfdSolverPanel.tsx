import React from 'react';
import {
  DynamicsResult,
  KinematicsState,
  formatFr,
} from '../physics/elevatorPhysics';

interface PfdSolverPanelProps {
  M: number;
  m: number;
  g: number;
  kinematics: KinematicsState;
  dynamics: DynamicsResult;
}

export const PfdSolverPanel: React.FC<PfdSolverPanelProps> = ({
  M,
  m,
  g,
  kinematics,
  dynamics,
}) => {
  const a = kinematics.a;
  const effectiveG = g + a;

  const interpStyles: Record<
    DynamicsResult['interpretation']['category'],
    { border: string; bg: string; text: string; glyph: string }
  > = {
    heaviness: {
      border: 'border-amber-500/50',
      bg: 'bg-amber-500/10',
      text: 'text-amber-300',
      glyph: '▲',
    },
    normal: {
      border: 'border-emerald-500/40',
      bg: 'bg-emerald-500/10',
      text: 'text-emerald-300',
      glyph: '●',
    },
    lightness: {
      border: 'border-cyan-500/45',
      bg: 'bg-cyan-500/10',
      text: 'text-cyan-300',
      glyph: '▼',
    },
    weightless: {
      border: 'border-rose-500/60',
      bg: 'bg-rose-500/15',
      text: 'text-rose-300',
      glyph: '✖',
    },
  };

  const style = interpStyles[dynamics.interpretation.category];

  return (
    <section
      aria-label="Résolution et bilan des forces par le Principe Fondamental de la Dynamique"
      className="flex flex-col rounded-xl border border-slate-800/90 bg-[#0B0F17] overflow-hidden h-full"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800/90 bg-[#0F1521]">
        <h2 className="text-sm font-semibold tracking-tight text-slate-100">
          Résolution &amp; Bilan des Forces
        </h2>
        <span className="text-xs font-mono text-slate-400">Méthodologie PFD</span>
      </div>

      <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
        <div className="space-y-3">
          {/* Référentiel */}
          <div className="rounded-lg border border-slate-800 bg-[#0F1521]/70 p-3">
            <div className="text-xs font-semibold text-slate-300 mb-1">Référentiel &amp; Repère</div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Référentiel : Terrestre supposé galiléen, Axe{' '}
              <span className="font-mono text-cyan-300">(Oz)</span> vertical orienté vers le{' '}
              <span className="font-semibold text-slate-100">HAUT</span>.
            </p>
          </div>

          {/* Système 1: Cabine + Personne */}
          <div className="rounded-lg border border-slate-800 bg-[#0F1521]/70 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-400">
                Système 1 : &#123;Cabine + Personne&#125;
              </span>
              <span className="text-xs font-mono text-slate-400">
                M + m = {dynamics.totalMass} kg
              </span>
            </div>

            <div className="text-xs font-mono text-slate-300 bg-[#07090E] rounded-md border border-slate-800/80 p-2.5 space-y-1.5">
              <div>PFD (Oz) : T - (M + m)g = (M + m)a</div>
              <div className="text-slate-200">
                ⇒ T = (M + m)(g + a)
              </div>
              <div className="text-slate-400 text-[11px]">
                T = ({M} + {m}) × ({formatFr(g, 2)} {a >= 0 ? '+' : '-'} {formatFr(Math.abs(a), 2)})
                {' = '}
                {dynamics.totalMass} × ({formatFr(effectiveG, 2)})
              </div>
              <div className="pt-1 border-t border-slate-800/80 flex items-baseline justify-between">
                <span className="text-slate-400 text-[11px]">
                  Poids total P = {formatFr(dynamics.totalWeight, 1)} N
                </span>
                <span data-testid="pfd-tension" className="text-sm font-bold text-emerald-400">
                  T = {formatFr(dynamics.tension, 1)} N
                </span>
              </div>
              {dynamics.isFreeFall && (
                <div className="text-[11px] text-rose-400">
                  Câble détendu (T ≥ 0 N imposé par la liaison unilatérale)
                </div>
              )}
            </div>
          </div>

          {/* Système 2: Personne seule */}
          <div className="rounded-lg border border-slate-800 bg-[#0F1521]/70 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-400">
                Système 2 : &#123;Personne seule&#125;
              </span>
              <span className="text-xs font-mono text-slate-400">m = {m} kg</span>
            </div>

            <div className="text-xs font-mono text-slate-300 bg-[#07090E] rounded-md border border-slate-800/80 p-2.5 space-y-1.5">
              <div>PFD (Oz) : Rn - mg = ma</div>
              <div className="text-slate-200">⇒ Rn = m(g + a)</div>
              <div className="text-slate-400 text-[11px]">
                Rn = {m} × ({formatFr(g, 2)} {a >= 0 ? '+' : '-'} {formatFr(Math.abs(a), 2)})
                {' = '}
                {m} × ({formatFr(effectiveG, 2)})
              </div>
              <div className="pt-1 border-t border-slate-800/80 flex items-baseline justify-between">
                <span className="text-slate-400 text-[11px]">
                  Poids réel mg = {formatFr(dynamics.personWeight, 1)} N
                </span>
                <span data-testid="pfd-reaction" className="text-sm font-bold text-amber-400">
                  Rn = {formatFr(dynamics.reaction, 1)} N
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Masse apparente (Rn / g)</span>
                <span className="text-amber-300 font-semibold">
                  {formatFr(dynamics.apparentMassKg, 2)} kg
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Physical Interpretation Tag */}
        <div
          data-testid="physical-interpretation"
          className={`rounded-lg border p-3.5 ${style.border} ${style.bg}`}
        >
          <div className="text-[11px] text-slate-400 mb-1">Interprétation physique</div>
          <div className={`flex items-center gap-2 text-sm font-semibold ${style.text}`}>
            <span aria-hidden="true">{style.glyph}</span>
            <span>{dynamics.interpretation.label}</span>
          </div>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
            {dynamics.interpretation.detail}
          </p>
        </div>
      </div>
    </section>
  );
};
