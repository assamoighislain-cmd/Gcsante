import { Patient, PatientCounterConfig } from '../types/gcsante';

const CURRENT_YEAR = String(new Date().getFullYear());

export const DEFAULT_PATIENT_COUNTER_CONFIG: PatientCounterConfig = {
  prefix: 'PAT',
  year: CURRENT_YEAR,
  nextNumber: null,
  padLength: 4,
};

export function sanitizePatientCounterConfig(
  raw: unknown
): PatientCounterConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PATIENT_COUNTER_CONFIG };
  }
  const obj = raw as Partial<PatientCounterConfig>;
  const cleanPrefix =
    typeof obj.prefix === 'string'
      ? obj.prefix
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 8)
      : '';
  const cleanYear =
    typeof obj.year === 'string' && /^\d{4}$/.test(obj.year.trim())
      ? obj.year.trim()
      : CURRENT_YEAR;
  const rawPad = Number(obj.padLength);
  const cleanPad =
    Number.isFinite(rawPad) && rawPad >= 2 && rawPad <= 8
      ? Math.floor(rawPad)
      : 4;
  let cleanNext: number | null = null;
  if (obj.nextNumber !== null && obj.nextNumber !== undefined) {
    const parsed = Number(obj.nextNumber);
    if (Number.isFinite(parsed) && parsed >= 1) {
      cleanNext = Math.floor(parsed);
    }
  }
  return {
    prefix: cleanPrefix || 'PAT',
    year: cleanYear,
    nextNumber: cleanNext,
    padLength: cleanPad,
  };
}

export function formatPatientId(
  prefix: string,
  year: string,
  num: number,
  padLength: number
): string {
  const safeNum = Math.max(1, Math.floor(num));
  const safePad = Math.max(2, Math.min(8, Math.floor(padLength)));
  return `${prefix}-${year}-${String(safeNum).padStart(safePad, '0')}`;
}

export function extractPatientSequenceNumber(
  patientId: string,
  prefix: string,
  year: string
): number | null {
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedYear = year.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = patientId.match(
    new RegExp(`^${escapedPrefix}-${escapedYear}-(\\d+)$`, 'i')
  );
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) && n >= 1 ? n : null;
}

export function computeMaxExistingPatientNumber(
  patients: Pick<Patient, 'id'>[],
  config: PatientCounterConfig
): number {
  let maxNum = 0;
  for (const p of patients) {
    const seq = extractPatientSequenceNumber(p.id, config.prefix, config.year);
    if (seq !== null && seq > maxNum) {
      maxNum = seq;
    }
  }
  return maxNum > 0 ? maxNum : 100;
}

export interface ResolvedNextPatientId {
  nextId: string;
  nextNumber: number;
  requestedId: string;
  requestedNumber: number;
  hasCollision: boolean;
  isManual: boolean;
}

export function resolveNextPatientId(
  patients: Pick<Patient, 'id'>[],
  rawConfig?: PatientCounterConfig
): ResolvedNextPatientId {
  const config = sanitizePatientCounterConfig(rawConfig);
  const existingIds = new Set(patients.map((p) => p.id.toUpperCase()));
  const isManual = config.nextNumber !== null;
  const requestedNumber = isManual
    ? (config.nextNumber as number)
    : computeMaxExistingPatientNumber(patients, config) + 1;
  const requestedId = formatPatientId(
    config.prefix,
    config.year,
    requestedNumber,
    config.padLength
  );

  let candidateNumber = requestedNumber;
  let candidateId = requestedId;
  while (existingIds.has(candidateId.toUpperCase())) {
    candidateNumber += 1;
    candidateId = formatPatientId(
      config.prefix,
      config.year,
      candidateNumber,
      config.padLength
    );
  }

  return {
    nextId: candidateId,
    nextNumber: candidateNumber,
    requestedId,
    requestedNumber,
    hasCollision: candidateNumber !== requestedNumber,
    isManual,
  };
}
