import React from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import {
  DirectParams,
  GravityOption,
  SimulationMode,
  TD_PRESETS,
  TdPreset,
  TripPhaseInfo,
  TripParams,
  computeTripSummary,
  formatFr,
} from '../physics/elevatorPhysics';

interface ControlsDeckProps {
  mode: SimulationMode;
  isRunning: boolean;
  onToggleRun: () => void;
  onReset: () => void;
  directParams: DirectParams;
  onUpdateDirect: (patch: Partial<DirectParams>) => void;
  onApplyPreset: (preset: TdPreset) => void;
  activePresetId: string | null;
  tripParams: TripParams;
  onUpdateTrip: (patch: Partial<TripParams>) => void;
  tripPhaseInfo: TripPhaseInfo;
}

const GRAVITY_OPTIONS: GravityOption[] = [9.8, 9.81, 10];

export const ControlsDeck: React.FC<ControlsDeckProps> = ({
  mode,
  isRunning,
  onToggleRun,
  onReset,
  directParams,
  onUpdateDirect,
  onApplyPreset,
  activePresetId,
  tripParams,
  onUpdateTrip,
  tripPhaseInfo,
}) => {
  const tripSummary = computeTripSummary(tripParams);
  const currentM = mode === 'direct' ? directParams.M : tripParams.M;
  const currentm = mode === 'direct' ? directParams.m : tripParams.m;
  const currentg = mode === 'direct' ? directParams.g : tripParams.g;

  const handleMassUpdate = (patch: { M?: number; m?: number; g?: GravityOption }) => {
    if (mode === 'direct') {
      onUpdateDirect(patch);
    } else {
      onUpdateTrip(patch);
    }
  };

  return (
    <section
      aria-label="Panneau de contrôle et paramètres"
      className="flex flex-col rounded-xl border border-slate-800/90 bg-[#0B0F17] overflow-hidden"
    >
      {/* Playback Bar */}
      <div className="px-4 py-2.5 border-b border-slate-800/90 bg-[#0F1521] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-slate-100 whitespace-nowrap">
            {mode === 'direct' ? 'Paramètres & Commandes' : 'Trajet Complet TD (3 Phases)'}
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleRun}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isRunning
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Démarrer</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onReset}
            aria-label="Réinitialiser la simulation"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:border-slate-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Réinitialiser</span>
          </button>
        </div>
      </div>

      <div className="p-3.5 space-y-3.5">
        {/* Shared System Parameters: M, m, g */}
        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="slider-cabin-mass" className="font-medium text-slate-300">
                Masse cabine M
              </label>
              <span className="font-mono font-semibold text-slate-100">{currentM} kg</span>
            </div>
            <input
              id="slider-cabin-mass"
              type="range"
              min={300}
              max={1500}
              step={10}
              value={currentM}
              onChange={(e) => handleMassUpdate({ M: Number(e.target.value) })}
              className="lab-slider w-full"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-0.5">
              <span>300 kg</span>
              <span>900 kg</span>
              <span>1500 kg</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="slider-person-mass" className="font-medium text-slate-300">
                Masse personne m
              </label>
              <span className="font-mono font-semibold text-slate-100">{currentm} kg</span>
            </div>
            <input
              id="slider-person-mass"
              type="range"
              min={0}
              max={150}
              step={1}
              value={currentm}
              onChange={(e) => handleMassUpdate({ m: Number(e.target.value) })}
              className="lab-slider w-full"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-0.5">
              <span>0 kg</span>
              <span>75 kg</span>
              <span>150 kg</span>
            </div>
          </div>

          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">Intensité de pesanteur g</span>
              <span className="font-mono text-cyan-300">{currentg} m/s²</span>
            </div>
            <div
              className="grid grid-cols-3 gap-1 p-0.5 rounded-lg border border-slate-800 bg-[#07090E]"
              role="group"
              aria-label="Choix de la gravité g"
            >
              {GRAVITY_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={currentg === opt}
                  onClick={() => handleMassUpdate({ g: opt })}
                  className={`py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    currentg === opt
                      ? 'bg-slate-800 text-cyan-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt} m/s²
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mode A: Contrôle Direct */}
        {mode === 'direct' ? (
          <div className="space-y-4 pt-4 border-t border-slate-800/80">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="slider-acceleration" className="font-medium text-cyan-300">
                  Accélération algébrique a (Oz ↑)
                </label>
                <span className="font-mono font-semibold text-cyan-300">
                  {directParams.a > 0 ? '+' : ''}
                  {formatFr(directParams.a, 2)} m/s²
                </span>
              </div>
              <input
                id="slider-acceleration"
                type="range"
                min={-12}
                max={8}
                step={0.1}
                value={directParams.a}
                onChange={(e) => onUpdateDirect({ a: Number(e.target.value) })}
                className="lab-slider w-full"
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-0.5">
                <span>-12 m/s²</span>
                <span>-g ({formatFr(-directParams.g, 2)})</span>
                <span>0</span>
                <span>+8 m/s²</span>
              </div>
            </div>

            {/* TD Presets */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-300">Cas classiques de TD</div>
              <div className="grid grid-cols-1 gap-1.5">
                {TD_PRESETS.map((preset) => {
                  const isActive = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onApplyPreset(preset)}
                      className={`flex flex-col items-start w-full text-left px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        isActive
                          ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-200'
                          : 'border-slate-800/90 bg-[#0F1521] text-slate-200 hover:border-slate-700 hover:bg-slate-800/60'
                      }`}
                    >
                      <span className="font-medium leading-snug">{preset.label}</span>
                      <span className="text-[10.5px] text-slate-400 leading-tight">
                        {preset.shortDesc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* Mode B: Trajet Complet TD (3 Phases) */
          <div className="space-y-4 pt-4 border-t border-slate-800/80">
            {/* Live Phase Indicator */}
            <div className="rounded-lg border border-slate-800 bg-[#0F1521] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">État du trajet</span>
                <span
                  data-testid="trip-phase-indicator"
                  className="text-xs font-mono font-semibold text-cyan-300"
                >
                  {tripPhaseInfo.label}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[1, 2, 3].map((pNum) => {
                  const isCurrent = tripPhaseInfo.phase === pNum;
                  const isDone =
                    tripPhaseInfo.phase === 'done' ||
                    (typeof tripPhaseInfo.phase === 'number' && tripPhaseInfo.phase > pNum);
                  return (
                    <div
                      key={pNum}
                      className={`px-2 py-1.5 rounded border text-center text-[11px] font-mono transition-colors ${
                        isCurrent
                          ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200 font-semibold'
                          : isDone
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : 'border-slate-800 bg-[#07090E] text-slate-500'
                      }`}
                    >
                      Phase {pNum}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Phase 1, 2, 3 Parameter Inputs */}
            <div className="space-y-2.5">
              {/* Phase 1 */}
              <div className="rounded-lg border border-slate-800/80 bg-[#0F1521]/70 p-2.5">
                <div className="text-xs font-medium text-slate-200 mb-2">
                  Phase 1 : Démarrage
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="trip-a1"
                      className="block text-[11px] text-slate-400 mb-1"
                    >
                      Accélération a₁ (m/s²)
                    </label>
                    <input
                      id="trip-a1"
                      type="number"
                      min={-12}
                      max={8}
                      step={0.1}
                      value={tripParams.a1}
                      onChange={(e) => onUpdateTrip({ a1: Number(e.target.value) })}
                      className="w-full rounded-md border border-slate-700 bg-[#07090E] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="trip-t1"
                      className="block text-[11px] text-slate-400 mb-1"
                    >
                      Durée t₁ (s)
                    </label>
                    <input
                      id="trip-t1"
                      type="number"
                      min={0.5}
                      max={15}
                      step={0.5}
                      value={tripParams.t1}
                      onChange={(e) =>
                        onUpdateTrip({ t1: Math.max(0.5, Number(e.target.value)) })
                      }
                      className="w-full rounded-md border border-slate-700 bg-[#07090E] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>
              </div>

              {/* Phase 2 */}
              <div className="rounded-lg border border-slate-800/80 bg-[#0F1521]/70 p-2.5">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-slate-200">
                    Phase 2 : Vitesse constante (MRU)
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">a₂ = 0 m/s²</span>
                </div>
                <div>
                  <label htmlFor="trip-t2" className="block text-[11px] text-slate-400 mb-1">
                    Durée t₂ (s)
                  </label>
                  <input
                    id="trip-t2"
                    type="number"
                    min={0}
                    max={20}
                    step={0.5}
                    value={tripParams.t2}
                    onChange={(e) =>
                      onUpdateTrip({ t2: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full rounded-md border border-slate-700 bg-[#07090E] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              {/* Phase 3 */}
              <div className="rounded-lg border border-slate-800/80 bg-[#0F1521]/70 p-2.5">
                <div className="text-xs font-medium text-slate-200 mb-2">
                  Phase 3 : Freinage jusqu&apos;à l&apos;arrêt
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="trip-a3"
                      className="block text-[11px] text-slate-400 mb-1"
                    >
                      Accélération a₃ (m/s²)
                    </label>
                    <input
                      id="trip-a3"
                      type="number"
                      min={-12}
                      max={8}
                      step={0.1}
                      value={tripParams.a3}
                      onChange={(e) => onUpdateTrip({ a3: Number(e.target.value) })}
                      className="w-full rounded-md border border-slate-700 bg-[#07090E] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="trip-t3"
                      className="block text-[11px] text-slate-400 mb-1"
                    >
                      Durée t₃ (s)
                    </label>
                    <input
                      id="trip-t3"
                      type="number"
                      min={0.5}
                      max={15}
                      step={0.5}
                      value={tripParams.t3}
                      onChange={(e) =>
                        onUpdateTrip({ t3: Math.max(0.5, Number(e.target.value)) })
                      }
                      className="w-full rounded-md border border-slate-700 bg-[#07090E] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Trip Analytical Preview */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400 pt-1">
              <span>Durée totale : {formatFr(tripSummary.totalDuration, 1)} s</span>
              <span>v_MRU : {formatFr(tripSummary.vCruise, 2)} m/s</span>
              <span
                className={
                  Math.abs(tripSummary.vEnd) < 0.05 ? 'text-emerald-400' : 'text-amber-400'
                }
              >
                v_final : {formatFr(tripSummary.vEnd, 2)} m/s
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
