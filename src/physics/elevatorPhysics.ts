export type SimulationMode = 'direct' | 'trip';

export type GravityOption = 9.8 | 9.81 | 10;

export interface VectorVisibility {
  T: boolean;
  P: boolean;
  Rn: boolean;
  a: boolean;
  labels: boolean;
}

export interface DirectParams {
  M: number; // Cabin mass (kg) 300 - 1500
  m: number; // Person mass (kg) 0 - 150
  g: GravityOption; // Gravity (m/s^2)
  a: number; // Algebraic acceleration along +Oz (m/s^2) -12 to +8
}

export interface TripParams {
  M: number;
  m: number;
  g: GravityOption;
  a1: number; // Phase 1 acceleration (m/s^2)
  t1: number; // Phase 1 duration (s)
  t2: number; // Phase 2 MRU duration (s)
  a3: number; // Phase 3 braking acceleration (m/s^2)
  t3: number; // Phase 3 duration (s)
}

export type TripPhaseId = 1 | 2 | 3 | 'done';

export interface TripPhaseInfo {
  phase: TripPhaseId;
  label: string;
  acceleration: number;
  phaseElapsed: number;
  phaseDuration: number;
  totalDuration: number;
}

export type InterpretationCategory = 'heaviness' | 'normal' | 'lightness' | 'weightless';

export interface InterpretationState {
  category: InterpretationCategory;
  label: string;
  detail: string;
}

export interface DynamicsResult {
  totalMass: number;
  totalWeight: number; // (M + m) * g in N
  personWeight: number; // m * g in N
  tensionTheoretical: number; // (M + m) * (g + a)
  tension: number; // Clamped >= 0 N (cable cannot push)
  reactionTheoretical: number; // m * (g + a)
  reaction: number; // Clamped >= 0 N (scale cannot pull down)
  apparentMassKg: number; // Rn / g
  isFreeFall: boolean; // a <= -g
  interpretation: InterpretationState;
}

export interface KinematicsState {
  t: number; // elapsed time (s)
  z: number; // altitude in shaft (m)
  v: number; // algebraic velocity along +Oz (m/s)
  a: number; // active acceleration along +Oz (m/s^2)
  personFloatOffset: number; // visual height above scale in meters when a <= -g
  boundaryHit: 'bottom' | 'top' | null;
}

export interface DataSample {
  t: number;
  z: number;
  v: number;
  a: number;
  T: number;
  Rn: number;
}

export interface TdPreset {
  id: string;
  label: string;
  shortDesc: string;
  a: number | 'minus-g';
  initialV?: number;
  initialZ?: number;
}

export const SHAFT_MIN_M = 0;
export const SHAFT_MAX_M = 30;
export const CABIN_HEIGHT_M = 2.8;
export const MAX_CABIN_Z_M = SHAFT_MAX_M - CABIN_HEIGHT_M; // Top of shaft limits roof

export const TD_PRESETS: TdPreset[] = [
  {
    id: 'rest',
    label: 'Repos / MRU (a = 0)',
    shortDesc: 'Équilibre ou vitesse constante',
    a: 0,
    initialV: 0,
  },
  {
    id: 'up-accel',
    label: 'Montée accélérée (+2 m/s²)',
    shortDesc: 'Démarrage vers le haut',
    a: 2,
    initialV: 0,
    initialZ: 2,
  },
  {
    id: 'up-brake',
    label: 'Freinage en montée (-2 m/s²)',
    shortDesc: 'Arrêt en montant (v > 0, a < 0)',
    a: -2,
    initialV: 6,
    initialZ: 10,
  },
  {
    id: 'down-accel',
    label: 'Descente accélérée (-3 m/s²)',
    shortDesc: 'Démarrage vers le bas',
    a: -3,
    initialV: 0,
    initialZ: 24,
  },
  {
    id: 'free-fall',
    label: 'Chute libre (a = -g)',
    shortDesc: 'Rupture du câble, apesanteur',
    a: 'minus-g',
    initialV: 0,
    initialZ: 22,
  },
];

export const DEFAULT_DIRECT_PARAMS: DirectParams = {
  M: 600,
  m: 70,
  g: 9.81,
  a: 0,
};

export const DEFAULT_TRIP_PARAMS: TripParams = {
  M: 600,
  m: 70,
  g: 9.81,
  a1: 1.5,
  t1: 3.0,
  t2: 3.0,
  a3: -1.5,
  t3: 3.0,
};

export function createInitialKinematics(z = 2, v = 0, a = 0): KinematicsState {
  return {
    t: 0,
    z: clamp(z, SHAFT_MIN_M, MAX_CABIN_Z_M),
    v,
    a,
    personFloatOffset: 0,
    boundaryHit: null,
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function computeDynamics(M: number, m: number, g: number, a: number): DynamicsResult {
  const totalMass = M + m;
  const totalWeight = totalMass * g;
  const personWeight = m * g;
  const effectiveG = g + a;
  const isFreeFall = effectiveG <= 1e-6;

  const tensionTheoretical = totalMass * effectiveG;
  const reactionTheoretical = m * effectiveG;

  const tension = isFreeFall ? 0 : Math.max(0, tensionTheoretical);
  const reaction = isFreeFall ? 0 : Math.max(0, reactionTheoretical);
  const apparentMassKg = g > 0 ? reaction / g : 0;

  const interpretation = getPhysicalInterpretation(reaction, personWeight, isFreeFall, a, m);

  return {
    totalMass,
    totalWeight,
    personWeight,
    tensionTheoretical,
    tension,
    reactionTheoretical,
    reaction,
    apparentMassKg,
    isFreeFall,
    interpretation,
  };
}

export function getPhysicalInterpretation(
  reaction: number,
  personWeight: number,
  isFreeFall: boolean,
  a: number,
  m: number
): InterpretationState {
  if (isFreeFall) {
    return {
      category: 'weightless',
      label: 'Apesanteur (Rn = 0)',
      detail: 'a ≤ -g : le câble se détend (T = 0 N) et la personne quitte le pèse-personne.',
    };
  }

  // When person mass is 0, classify based on acceleration sign (effective g vs g)
  const delta = m > 0 ? reaction - personWeight : a;
  const threshold = m > 0 ? 0.05 : 1e-4;

  if (Math.abs(delta) <= threshold) {
    return {
      category: 'normal',
      label: 'Poids normal (Rn = P)',
      detail: 'a = 0 : équilibre statique ou MRU, le poids apparent est égal au poids réel.',
    };
  }

  if (delta > threshold) {
    return {
      category: 'heaviness',
      label: 'Sensation de lourdeur (Rn > P)',
      detail: 'a > 0 : la réaction normale du sol dépasse le poids réel mg.',
    };
  }

  return {
    category: 'lightness',
    label: 'Sensation de légèreté (Rn < P)',
    detail: '-g < a < 0 : la réaction normale est inférieure au poids réel mg.',
  };
}

export function evaluateTripPhase(t: number, trip: TripParams): TripPhaseInfo {
  const t1 = Math.max(0.1, trip.t1);
  const t2 = Math.max(0, trip.t2);
  const t3 = Math.max(0.1, trip.t3);
  const totalDuration = t1 + t2 + t3;

  if (t < t1) {
    return {
      phase: 1,
      label: 'Phase 1 : Démarrage',
      acceleration: trip.a1,
      phaseElapsed: t,
      phaseDuration: t1,
      totalDuration,
    };
  }

  if (t < t1 + t2) {
    return {
      phase: 2,
      label: 'Phase 2 : Vitesse constante (MRU)',
      acceleration: 0,
      phaseElapsed: t - t1,
      phaseDuration: t2,
      totalDuration,
    };
  }

  if (t < totalDuration) {
    return {
      phase: 3,
      label: 'Phase 3 : Freinage',
      acceleration: trip.a3,
      phaseElapsed: t - (t1 + t2),
      phaseDuration: t3,
      totalDuration,
    };
  }

  return {
    phase: 'done',
    label: 'Trajet terminé',
    acceleration: 0,
    phaseElapsed: totalDuration,
    phaseDuration: totalDuration,
    totalDuration,
  };
}

export function computeTripSummary(trip: TripParams): {
  totalDuration: number;
  vCruise: number;
  vEnd: number;
  z1: number;
  z2: number;
  z3: number;
  totalDisplacement: number;
} {
  const t1 = Math.max(0.1, trip.t1);
  const t2 = Math.max(0, trip.t2);
  const t3 = Math.max(0.1, trip.t3);

  const vCruise = trip.a1 * t1;
  const vEnd = vCruise + trip.a3 * t3;

  const z1 = 0.5 * trip.a1 * t1 * t1;
  const z2 = vCruise * t2;
  const z3 = vCruise * t3 + 0.5 * trip.a3 * t3 * t3;

  return {
    totalDuration: t1 + t2 + t3,
    vCruise,
    vEnd,
    z1,
    z2,
    z3,
    totalDisplacement: z1 + z2 + z3,
  };
}

export function stepKinematics(
  prev: KinematicsState,
  dt: number,
  targetAcceleration: number,
  g: number
): KinematicsState {
  if (dt <= 0) return prev;

  let nextZ = prev.z + prev.v * dt + 0.5 * targetAcceleration * dt * dt;
  let nextV = prev.v + targetAcceleration * dt;
  let boundaryHit: 'bottom' | 'top' | null = null;
  let activeA = targetAcceleration;

  if (nextZ <= SHAFT_MIN_M) {
    nextZ = SHAFT_MIN_M;
    if (nextV < 0) nextV = 0;
    if (targetAcceleration < 0) activeA = 0;
    boundaryHit = 'bottom';
  } else if (nextZ >= MAX_CABIN_Z_M) {
    nextZ = MAX_CABIN_Z_M;
    if (nextV > 0) nextV = 0;
    if (targetAcceleration > 0) activeA = 0;
    boundaryHit = 'top';
  }

  // Smoothly animate floating person inside cabin when in free fall (a <= -g)
  const isFreeFall = g + activeA <= 1e-6 && boundaryHit === null;
  const targetFloat = isFreeFall ? 0.34 : 0;
  const floatRate = isFreeFall ? 2.4 : 4.5;
  const nextFloat =
    prev.personFloatOffset +
    (targetFloat - prev.personFloatOffset) * Math.min(1, dt * floatRate);

  return {
    t: prev.t + dt,
    z: nextZ,
    v: nextV,
    a: activeA,
    personFloatOffset: nextFloat,
    boundaryHit,
  };
}

export function formatFr(value: number, decimals = 2): string {
  const safe = Math.abs(value) < 1e-9 ? 0 : value;
  return safe.toFixed(decimals);
}
