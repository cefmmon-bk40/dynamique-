import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlsDeck } from './components/ControlsDeck';
import { ElevatorCanvas } from './components/ElevatorCanvas';
import { PfdSolverPanel } from './components/PfdSolverPanel';
import { TelemetryCharts } from './components/TelemetryCharts';
import {
  DEFAULT_DIRECT_PARAMS,
  DEFAULT_TRIP_PARAMS,
  DataSample,
  DirectParams,
  KinematicsState,
  SimulationMode,
  TdPreset,
  TripParams,
  VectorVisibility,
  computeDynamics,
  createInitialKinematics,
  evaluateTripPhase,
  formatFr,
  stepKinematics,
} from './physics/elevatorPhysics';

const MAX_SAMPLES = 450;
const SAMPLE_INTERVAL_S = 0.05;

export default function App() {
  const [mode, setMode] = useState<SimulationMode>('direct');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [directParams, setDirectParams] = useState<DirectParams>(DEFAULT_DIRECT_PARAMS);
  const [tripParams, setTripParams] = useState<TripParams>(DEFAULT_TRIP_PARAMS);
  const [activePresetId, setActivePresetId] = useState<string | null>('rest');

  const [vectors, setVectors] = useState<VectorVisibility>({
    T: true,
    P: true,
    Rn: true,
    a: true,
    labels: true,
  });

  const [kinematics, setKinematics] = useState<KinematicsState>(() =>
    createInitialKinematics(2, 0, DEFAULT_DIRECT_PARAMS.a)
  );

  const activeM = mode === 'direct' ? directParams.M : tripParams.M;
  const activem = mode === 'direct' ? directParams.m : tripParams.m;
  const activeg = mode === 'direct' ? directParams.g : tripParams.g;

  const tripPhaseInfo = useMemo(
    () => evaluateTripPhase(kinematics.t, tripParams),
    [kinematics.t, tripParams]
  );

  const effectiveAccel = useMemo(() => {
    if (mode === 'direct') {
      return kinematics.boundaryHit ? kinematics.a : directParams.a;
    }
    return tripPhaseInfo.phase === 'done' ? 0 : tripPhaseInfo.acceleration;
  }, [mode, kinematics.boundaryHit, kinematics.a, directParams.a, tripPhaseInfo]);

  const dynamics = useMemo(
    () => computeDynamics(activeM, activem, activeg, effectiveAccel),
    [activeM, activem, activeg, effectiveAccel]
  );

  const [samples, setSamples] = useState<DataSample[]>(() => {
    const initDyn = computeDynamics(
      DEFAULT_DIRECT_PARAMS.M,
      DEFAULT_DIRECT_PARAMS.m,
      DEFAULT_DIRECT_PARAMS.g,
      DEFAULT_DIRECT_PARAMS.a
    );
    return [
      {
        t: 0,
        z: 2,
        v: 0,
        a: DEFAULT_DIRECT_PARAMS.a,
        T: initDyn.tension,
        Rn: initDyn.reaction,
      },
    ];
  });

  const kinematicsRef = useRef(kinematics);
  kinematicsRef.current = kinematics;

  const lastSampleTimeRef = useRef(0);

  const resetSimulation = useCallback(
    (z = 2, v = 0, aOverride?: number) => {
      setIsRunning(false);
      const a0 =
        aOverride !== undefined
          ? aOverride
          : mode === 'direct'
            ? directParams.a
            : tripParams.a1;
      const initK = createInitialKinematics(z, v, a0);
      const initDyn = computeDynamics(activeM, activem, activeg, a0);
      kinematicsRef.current = initK;
      lastSampleTimeRef.current = 0;
      setKinematics(initK);
      setSamples([
        {
          t: 0,
          z: initK.z,
          v: initK.v,
          a: a0,
          T: initDyn.tension,
          Rn: initDyn.reaction,
        },
      ]);
    },
    [mode, directParams.a, tripParams.a1, activeM, activem, activeg]
  );

  const handleModeSwitch = (nextMode: SimulationMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setIsRunning(false);
    const nextM = nextMode === 'direct' ? directParams.M : tripParams.M;
    const nextm = nextMode === 'direct' ? directParams.m : tripParams.m;
    const nextg = nextMode === 'direct' ? directParams.g : tripParams.g;
    const nextA = nextMode === 'direct' ? directParams.a : tripParams.a1;
    const initK = createInitialKinematics(2, 0, nextA);
    const initDyn = computeDynamics(nextM, nextm, nextg, nextA);
    kinematicsRef.current = initK;
    lastSampleTimeRef.current = 0;
    setKinematics(initK);
    setSamples([
      {
        t: 0,
        z: initK.z,
        v: initK.v,
        a: nextA,
        T: initDyn.tension,
        Rn: initDyn.reaction,
      },
    ]);
  };

  const handleUpdateDirect = (patch: Partial<DirectParams>) => {
    setActivePresetId(null);
    setDirectParams((prev) => {
      const next = { ...prev, ...patch };
      if (patch.a !== undefined && !isRunning) {
        setKinematics((k) => ({ ...k, a: next.a, boundaryHit: null }));
      }
      return next;
    });
  };

  const handleUpdateTrip = (patch: Partial<TripParams>) => {
    setTripParams((prev) => ({ ...prev, ...patch }));
  };

  const handleApplyPreset = (preset: TdPreset) => {
    setActivePresetId(preset.id);
    const resolvedA = preset.a === 'minus-g' ? -directParams.g : preset.a;
    setDirectParams((prev) => ({ ...prev, a: Number(resolvedA.toFixed(2)) }));
    const startZ = preset.initialZ ?? 10;
    const startV = preset.initialV ?? 0;
    resetSimulation(startZ, startV, resolvedA);
  };

  const handleToggleVector = (key: keyof VectorVisibility) => {
    setVectors((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleRun = () => {
    if (!isRunning && mode === 'trip' && tripPhaseInfo.phase === 'done') {
      // Restart completed 3-phase trip cleanly
      const initK = createInitialKinematics(2, 0, tripParams.a1);
      const initDyn = computeDynamics(tripParams.M, tripParams.m, tripParams.g, tripParams.a1);
      kinematicsRef.current = initK;
      lastSampleTimeRef.current = 0;
      setKinematics(initK);
      setSamples([
        {
          t: 0,
          z: initK.z,
          v: initK.v,
          a: tripParams.a1,
          T: initDyn.tension,
          Rn: initDyn.reaction,
        },
      ]);
      setIsRunning(true);
      return;
    }
    setIsRunning((prev) => !prev);
  };

  // Physics animation loop
  useEffect(() => {
    if (!isRunning) return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const rawDt = (now - lastTs) * 0.001;
      lastTs = now;
      const dt = Math.min(0.04, Math.max(0.001, rawDt));

      const currentK = kinematicsRef.current;

      let targetA = directParams.a;
      let tripFinished = false;

      if (mode === 'trip') {
        const phaseAtT = evaluateTripPhase(currentK.t, tripParams);
        if (phaseAtT.phase === 'done') {
          targetA = 0;
          tripFinished = true;
        } else {
          targetA = phaseAtT.acceleration;
        }
      }

      if (tripFinished) {
        setIsRunning(false);
        return;
      }

      const nextK = stepKinematics(currentK, dt, targetA, activeg);

      // Check if 3-phase trip finished on this step
      if (mode === 'trip') {
        const nextPhase = evaluateTripPhase(nextK.t, tripParams);
        if (nextPhase.phase === 'done') {
          nextK.a = 0;
          setIsRunning(false);
        }
      }

      kinematicsRef.current = nextK;
      setKinematics(nextK);

      if (nextK.t - lastSampleTimeRef.current >= SAMPLE_INTERVAL_S) {
        lastSampleTimeRef.current = nextK.t;
        const stepDyn = computeDynamics(activeM, activem, activeg, nextK.a);
        setSamples((prev) => {
          const nextSamples = [
            ...prev,
            {
              t: nextK.t,
              z: nextK.z,
              v: nextK.v,
              a: nextK.a,
              T: stepDyn.tension,
              Rn: stepDyn.reaction,
            },
          ];
          return nextSamples.length > MAX_SAMPLES
            ? nextSamples.slice(nextSamples.length - MAX_SAMPLES)
            : nextSamples;
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, mode, directParams.a, tripParams, activeM, activem, activeg]);

  const latestSample: DataSample =
    samples[samples.length - 1] ?? {
      t: kinematics.t,
      z: kinematics.z,
      v: kinematics.v,
      a: kinematics.a,
      T: dynamics.tension,
      Rn: dynamics.reaction,
    };

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col">
      {/* Top Laboratory Header */}
      <header className="border-b border-slate-800/90 bg-[#0B0F17]">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-50 whitespace-nowrap">
              Dynamique de l&apos;Ascenseur
            </h1>
            <span className="hidden md:inline text-xs text-slate-400">
              Laboratoire de Mécanique L1 · Référentiel Galiléen &amp; PFD
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-xs font-mono text-slate-400 hidden sm:block">
              t = <span className="text-slate-100 font-semibold">{formatFr(kinematics.t, 2)} s</span>
            </div>

            {/* Mode Switch */}
            <div
              role="tablist"
              aria-label="Mode de simulation"
              className="inline-flex items-center p-1 rounded-lg border border-slate-800 bg-[#07090E]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'direct'}
                onClick={() => handleModeSwitch('direct')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'direct'
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Mode A · Contrôle Direct
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'trip'}
                onClick={() => handleModeSwitch('trip')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'trip'
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Mode B · Trajet Complet TD
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Laboratory Workspace */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-4 space-y-4">
        {/* Top 3-Column / Responsive Laboratory Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          {/* Left Column: Simulation Controls (Mode A / Mode B) */}
          <div className="xl:col-span-3 order-2 xl:order-1">
            <ControlsDeck
              mode={mode}
              isRunning={isRunning}
              onToggleRun={handleToggleRun}
              onReset={() => resetSimulation(2, 0)}
              directParams={directParams}
              onUpdateDirect={handleUpdateDirect}
              onApplyPreset={handleApplyPreset}
              activePresetId={activePresetId}
              tripParams={tripParams}
              onUpdateTrip={handleUpdateTrip}
              tripPhaseInfo={tripPhaseInfo}
            />
          </div>

          {/* Center Column: Interactive 2D Elevator Canvas */}
          <div className="xl:col-span-5 order-1 xl:order-2">
            <ElevatorCanvas
              kinematics={kinematics}
              dynamics={dynamics}
              M={activeM}
              m={activem}
              g={activeg}
              vectors={vectors}
              onToggleVector={handleToggleVector}
              isRunning={isRunning}
            />
          </div>

          {/* Right Column: Live PFD Solver & Force Balance */}
          <div className="xl:col-span-4 order-3">
            <PfdSolverPanel
              M={activeM}
              m={activem}
              g={activeg}
              kinematics={kinematics}
              dynamics={dynamics}
            />
          </div>
        </div>

        {/* Bottom Module: Real-Time Kinematics & Dynamics Graphs */}
        <TelemetryCharts samples={samples} latest={latestSample} />
      </main>
    </div>
  );
}
