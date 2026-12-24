import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  FileText,
  Layers,
  Pill,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  Admission,
  AdmissionDepartment,
  AdmissionServiceStay,
  DocumentHeaderConfig,
  HospitalService,
  Invoice,
  Patient,
  PharmacyInvoice,
  Practitioner,
} from '../types/gcsante';
import { formatCFA, INITIAL_HOSPITAL_SERVICES } from '../data/initialData';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';
import { HospitalServicesModal } from './HospitalServicesModal';

interface AdmissionsModuleProps {
  admissions: Admission[];
  patients: Patient[];
  practitioners: Practitioner[];
  invoices: Invoice[];
  pharmacyInvoices: PharmacyInvoice[];
  documentHeaderConfig: DocumentHeaderConfig;
  hospitalServices?: HospitalService[];
  onAddHospitalService?: (service: HospitalService) => void;
  onUpdateHospitalService?: (
    service: HospitalService,
    previousName?: string
  ) => void;
  onDeleteHospitalService?: (serviceId: string) => void;
  preselectedPatientId?: string | null;
  onClearPreselectedPatient?: () => void;
  onAddAdmission: (admission: Admission) => void;
  onUpdateAdmission: (admission: Admission) => void;
  onUpdateAdmissionStatus: (
    admissionId: string,
    status: Admission['status'],
    dischargeDateTime?: string
  ) => void;
  onOpenCashier?: (
    module: 'billing_cashier' | 'pharmacy',
    subTab: 'facturation' | 'caisse',
    patientId: string
  ) => void;
}

interface PatientFinancialClearance {
  unpaidMedicalInvoices: Invoice[];
  unpaidPharmacyInvoices: PharmacyInvoice[];
  draftPharmacyInvoices: PharmacyInvoice[];
  medicalDueTotal: number;
  pharmacyDueTotal: number;
  draftPharmacyTotal: number;
  totalDue: number;
  hasBlockingDebt: boolean;
  hasDrafts: boolean;
  isClear: boolean;
}

function getPatientFinancialClearance(
  patientId: string,
  invoices: Invoice[],
  pharmacyInvoices: PharmacyInvoice[]
): PatientFinancialClearance {
  const unpaidMedicalInvoices = invoices.filter(
    (inv) => inv.patientId === patientId && inv.status === 'En attente caisse'
  );
  const unpaidPharmacyInvoices = pharmacyInvoices.filter(
    (inv) =>
      inv.patientId === patientId &&
      inv.status === 'En attente Caisse Pharmacie'
  );
  const draftPharmacyInvoices = pharmacyInvoices.filter(
    (inv) => inv.patientId === patientId && inv.status === 'Non validée'
  );

  const medicalDueTotal = unpaidMedicalInvoices.reduce(
    (sum, inv) => sum + (Number(inv.patientPayable) || 0),
    0
  );
  const pharmacyDueTotal = unpaidPharmacyInvoices.reduce(
    (sum, inv) => sum + (Number(inv.patientPayable) || 0),
    0
  );
  const draftPharmacyTotal = draftPharmacyInvoices.reduce(
    (sum, inv) => sum + (Number(inv.patientPayable) || 0),
    0
  );
  const totalDue = medicalDueTotal + pharmacyDueTotal;
  const hasBlockingDebt =
    totalDue > 0 ||
    unpaidMedicalInvoices.length > 0 ||
    unpaidPharmacyInvoices.length > 0;
  const hasDrafts = draftPharmacyInvoices.length > 0;

  return {
    unpaidMedicalInvoices,
    unpaidPharmacyInvoices,
    draftPharmacyInvoices,
    medicalDueTotal,
    pharmacyDueTotal,
    draftPharmacyTotal,
    totalDue,
    hasBlockingDebt,
    hasDrafts,
    isClear: !hasBlockingDebt && !hasDrafts,
  };
}

const FALLBACK_DEPARTMENTS: AdmissionDepartment[] =
  INITIAL_HOSPITAL_SERVICES.map((s) => s.name);

function getTodayDateString(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function getCurrentTimeString(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function parseLocalDate(dateStr?: string): Date | null {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function diffCalendarDays(startStr?: string, endStr?: string): number {
  const start = parseLocalDate(startStr);
  const end = parseLocalDate(endStr);
  if (!start || !end) return 1;
  const ms = end.getTime() - start.getTime();
  const raw = Math.round(ms / 86_400_000);
  if (raw < 0) return 0;
  return raw === 0 ? 1 : raw;
}

function parseDischargeParts(dischargeDate?: string): {
  exitDate?: string;
  exitTime?: string;
} {
  if (!dischargeDate) return {};
  const trimmed = dischargeDate.trim();
  const match = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/.exec(trimmed);
  if (!match) return {};
  return {
    exitDate: match[1],
    exitTime: match[2] || '11:00',
  };
}

function getAdmissionServiceStays(admission: Admission): AdmissionServiceStay[] {
  if (Array.isArray(admission.serviceStays) && admission.serviceStays.length > 0) {
    return admission.serviceStays;
  }
  const { exitDate, exitTime } = parseDischargeParts(admission.dischargeDate);
  return [
    {
      id: `STAY-${admission.id}-1`,
      department: admission.department,
      roomBed: admission.roomBed,
      attendingDoctor: admission.attendingDoctor,
      entryDate: admission.admissionDate,
      entryTime: admission.admissionTime,
      exitDate,
      exitTime,
      status: admission.status,
    },
  ];
}

function getStayDurationInfo(stay: AdmissionServiceStay): {
  days: number;
  ongoing: boolean;
} {
  if (stay.exitDate) {
    return {
      days: diffCalendarDays(stay.entryDate, stay.exitDate),
      ongoing: false,
    };
  }
  return {
    days: diffCalendarDays(stay.entryDate, getTodayDateString()),
    ongoing: stay.status === 'En cours',
  };
}

function formatDayLabel(days: number): string {
  return `${days} jour${days > 1 ? 's' : ''}`;
}

function getAdmissionSummary(admission: Admission) {
  const stays = getAdmissionServiceStays(admission);
  const sortedByEntry = [...stays].sort((a, b) =>
    `${a.entryDate} ${a.entryTime}`.localeCompare(`${b.entryDate} ${b.entryTime}`)
  );
  const earliest = sortedByEntry[0];
  const entryDate = earliest?.entryDate || admission.admissionDate;
  const entryTime = earliest?.entryTime || admission.admissionTime;

  const hasOngoingStay = stays.some((s) => s.status === 'En cours' || !s.exitDate);
  const exitedStays = stays
    .filter((s) => Boolean(s.exitDate))
    .sort((a, b) =>
      `${b.exitDate || ''} ${b.exitTime || ''}`.localeCompare(
        `${a.exitDate || ''} ${a.exitTime || ''}`
      )
    );
  const latestExit = !hasOngoingStay ? exitedStays[0] : undefined;
  const fallbackDischarge = parseDischargeParts(admission.dischargeDate);

  const exitDate =
    latestExit?.exitDate ||
    (!hasOngoingStay ? fallbackDischarge.exitDate : undefined);
  const exitTime =
    latestExit?.exitTime ||
    (!hasOngoingStay ? fallbackDischarge.exitTime : undefined);

  const totalDays = exitDate
    ? diffCalendarDays(entryDate, exitDate)
    : diffCalendarDays(entryDate, getTodayDateString());

  const sumServiceDays = stays.reduce(
    (acc, stay) => acc + getStayDurationInfo(stay).days,
    0
  );

  const distinctDepartments = Array.from(new Set(stays.map((s) => s.department)));

  return {
    stays,
    entryDate,
    entryTime,
    exitDate,
    exitTime,
    hasOngoingStay,
    totalDays,
    sumServiceDays,
    distinctDepartments,
  };
}

function syncAdmissionFromStays(
  admission: Admission,
  stays: AdmissionServiceStay[]
): Admission {
  const sortedByEntry = [...stays].sort((a, b) =>
    `${a.entryDate} ${a.entryTime}`.localeCompare(`${b.entryDate} ${b.entryTime}`)
  );
  const firstStay = sortedByEntry[0];
  const lastStay = sortedByEntry[sortedByEntry.length - 1];
  const hasOngoing = stays.some((s) => s.status === 'En cours');
  const exitedStays = stays
    .filter((s) => Boolean(s.exitDate))
    .sort((a, b) =>
      `${b.exitDate || ''} ${b.exitTime || ''}`.localeCompare(
        `${a.exitDate || ''} ${a.exitTime || ''}`
      )
    );
  const latestExit = exitedStays[0];

  const derivedStatus: Admission['status'] = hasOngoing
    ? 'En cours'
    : stays.every((s) => s.status === 'Transféré')
    ? 'Transféré'
    : 'Sortie validée';

  const derivedDischarge =
    !hasOngoing && latestExit?.exitDate
      ? `${latestExit.exitDate} ${latestExit.exitTime || '11:00'}`
      : undefined;

  return {
    ...admission,
    admissionDate: firstStay?.entryDate || admission.admissionDate,
    admissionTime: firstStay?.entryTime || admission.admissionTime,
    department: lastStay?.department || admission.department,
    roomBed: lastStay?.roomBed || admission.roomBed,
    attendingDoctor: lastStay?.attendingDoctor || admission.attendingDoctor,
    status: derivedStatus,
    dischargeDate: derivedDischarge,
    serviceStays: stays,
  };
}

interface DraftServiceStay {
  key: string;
  department: AdmissionDepartment;
  roomBed: string;
  attendingDoctor: string;
  entryDate: string;
  entryTime: string;
  exitDate: string;
  exitTime: string;
  status: 'En cours' | 'Sortie validée' | 'Transféré';
  notes: string;
}

export const AdmissionsModule: React.FC<AdmissionsModuleProps> = ({
  admissions,
  patients,
  practitioners,
  invoices,
  pharmacyInvoices,
  documentHeaderConfig,
  hospitalServices = INITIAL_HOSPITAL_SERVICES,
  onAddHospitalService,
  onUpdateHospitalService,
  onDeleteHospitalService,
  preselectedPatientId,
  onClearPreselectedPatient,
  onAddAdmission,
  onUpdateAdmission,
  onUpdateAdmissionStatus,
  onOpenCashier,
}) => {
  const [showServicesModal, setShowServicesModal] = useState(false);

  const availableDepartments = useMemo(() => {
    const names = hospitalServices
      .filter((s) => s.active !== false)
      .map((s) => s.name.trim())
      .filter(Boolean);
    const list = names.length > 0 ? names : FALLBACK_DEPARTMENTS;
    const set = new Set<string>(list);
    for (const adm of admissions) {
      if (adm.department?.trim()) set.add(adm.department.trim());
    }
    return Array.from(set);
  }, [hospitalServices, admissions]);
  const activePractitioners = practitioners.filter((p) => p.active !== false);
  const defaultDoctorName =
    activePractitioners[0]?.name || practitioners[0]?.name || '';

  const [selectedAdmissionId, setSelectedAdmissionId] = useState<string>(
    admissions[0]?.id || ''
  );
  const [statusFilter, setStatusFilter] = useState<'ALL' | Admission['status']>(
    'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewAdmissionModal, setShowNewAdmissionModal] = useState(false);

  // Add / Edit single service stay modal on an existing admission
  const [showStayModal, setShowStayModal] = useState(false);
  const [editingStayId, setEditingStayId] = useState<string | null>(null);
  const [stayDepartment, setStayDepartment] =
    useState<AdmissionDepartment>('Médecine Générale');
  const [stayRoomBed, setStayRoomBed] = useState('');
  const [stayDoctor, setStayDoctor] = useState(defaultDoctorName);
  const [stayEntryDate, setStayEntryDate] = useState(getTodayDateString());
  const [stayEntryTime, setStayEntryTime] = useState(getCurrentTimeString());
  const [stayExitDate, setStayExitDate] = useState('');
  const [stayExitTime, setStayExitTime] = useState('');
  const [stayStatus, setStayStatus] =
    useState<AdmissionServiceStay['status']>('En cours');
  const [stayNotes, setStayNotes] = useState('');
  const [stayFormError, setStayFormError] = useState<string | null>(null);
  const [pendingDeleteStayId, setPendingDeleteStayId] = useState<string | null>(
    null
  );

  // Global discharge modal
  const [showDischargeModal, setShowDischargeModal] = useState(false);
  const [dischargeDateInput, setDischargeDateInput] = useState(
    getTodayDateString()
  );
  const [dischargeTimeInput, setDischargeTimeInput] = useState(
    getCurrentTimeString()
  );
  const [dischargeError, setDischargeError] = useState<string | null>(null);

  // Feedback banner
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form states for new admission (supports 1 or more services sharing the same ID)
  const [patientId, setPatientId] = useState<string>('');
  const [admType, setAdmType] = useState<Admission['type']>('Hospitalisation');
  const [draftStays, setDraftStays] = useState<DraftServiceStay[]>(() => [
    {
      key: 'draft-1',
      department: '',
      roomBed: '',
      attendingDoctor: '',
      entryDate: getTodayDateString(),
      entryTime: getCurrentTimeString(),
      exitDate: '',
      exitTime: '',
      status: 'En cours',
      notes: '',
    },
  ]);
  const [reason, setReason] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [newAdmError, setNewAdmError] = useState<string | null>(null);

  const resetNewAdmissionForm = (preselectId = '') => {
    setPatientId(preselectId);
    setAdmType('Hospitalisation');
    setDraftStays([
      {
        key: `draft-${Date.now()}`,
        department: '',
        roomBed: '',
        attendingDoctor: '',
        entryDate: getTodayDateString(),
        entryTime: getCurrentTimeString(),
        exitDate: '',
        exitTime: '',
        status: 'En cours',
        notes: '',
      },
    ]);
    setReason('');
    setDiagnosis('');
    setNotes('');
    setNewAdmError(null);
  };

  useEffect(() => {
    if (preselectedPatientId) {
      resetNewAdmissionForm(preselectedPatientId);
      setShowNewAdmissionModal(true);
      if (onClearPreselectedPatient) {
        onClearPreselectedPatient();
      }
    }
  }, [preselectedPatientId, onClearPreselectedPatient]);

  const showTempFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const summariesById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getAdmissionSummary>>();
    for (const adm of admissions) {
      map.set(adm.id, getAdmissionSummary(adm));
    }
    return map;
  }, [admissions]);

  const kpis = useMemo(() => {
    let ongoing = 0;
    let discharged = 0;
    let totalDaysAll = 0;
    for (const adm of admissions) {
      const summary = summariesById.get(adm.id);
      if (adm.status === 'En cours') ongoing += 1;
      if (adm.status === 'Sortie validée') discharged += 1;
      totalDaysAll += summary?.totalDays || 1;
    }
    return { total: admissions.length, ongoing, discharged, totalDaysAll };
  }, [admissions, summariesById]);

  const filteredAdmissions = admissions.filter((adm) => {
    const summary = summariesById.get(adm.id);
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      adm.patientName.toLowerCase().includes(q) ||
      adm.id.toLowerCase().includes(q) ||
      adm.roomBed.toLowerCase().includes(q) ||
      (summary?.stays.some(
        (s) =>
          s.department.toLowerCase().includes(q) ||
          s.roomBed.toLowerCase().includes(q)
      ) ??
        false);
    const matchesStatus = statusFilter === 'ALL' || adm.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const clearanceByPatientId = useMemo(() => {
    const map = new Map<string, PatientFinancialClearance>();
    for (const adm of admissions) {
      if (!map.has(adm.patientId)) {
        map.set(
          adm.patientId,
          getPatientFinancialClearance(adm.patientId, invoices, pharmacyInvoices)
        );
      }
    }
    return map;
  }, [admissions, invoices, pharmacyInvoices]);

  const selectedAdmission =
    admissions.find((a) => a.id === selectedAdmissionId) ||
    filteredAdmissions[0] ||
    null;

  const selectedSummary = selectedAdmission
    ? summariesById.get(selectedAdmission.id) ||
      getAdmissionSummary(selectedAdmission)
    : null;

  const selectedClearance = selectedAdmission
    ? clearanceByPatientId.get(selectedAdmission.patientId) ||
      getPatientFinancialClearance(
        selectedAdmission.patientId,
        invoices,
        pharmacyInvoices
      )
    : null;

  const handlePrintAdmissionSheet = () => {
    window.print();
  };

  const handleOpenNewAdmissionModal = () => {
    resetNewAdmissionForm('');
    setShowNewAdmissionModal(true);
  };

  const handleAddDraftStay = () => {
    const last = draftStays[draftStays.length - 1];
    setDraftStays((prev) => [
      ...prev,
      {
        key: `draft-${Date.now()}-${prev.length}`,
        department:
          last?.department === 'Urgences' ? 'Médecine Générale' : 'Cardiologie',
        roomBed: '',
        attendingDoctor: last?.attendingDoctor || defaultDoctorName,
        entryDate: last?.exitDate || last?.entryDate || getTodayDateString(),
        entryTime: last?.exitTime || getCurrentTimeString(),
        exitDate: '',
        exitTime: '',
        status: 'En cours',
        notes: '',
      },
    ]);
  };

  const handleUpdateDraftStay = (
    key: string,
    patch: Partial<DraftServiceStay>
  ) => {
    setDraftStays((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row))
    );
  };

  const handleRemoveDraftStay = (key: string) => {
    setDraftStays((prev) =>
      prev.length > 1 ? prev.filter((row) => row.key !== key) : prev
    );
  };

  const handleCreateAdmission = (e: React.FormEvent) => {
    e.preventDefault();
    setNewAdmError(null);
    const pat = patients.find((p) => p.id === patientId);
    if (!pat || !reason.trim()) {
      setNewAdmError('Veuillez sélectionner un patient et indiquer le motif.');
      return;
    }

    for (const row of draftStays) {
      if (!row.department.trim()) {
        setNewAdmError('Veuillez sélectionner un service médical.');
        return;
      }
      if (!row.entryDate) {
        setNewAdmError('Chaque service doit avoir une date d’entrée.');
        return;
      }
      if (row.exitDate && row.exitDate < row.entryDate) {
        setNewAdmError(
          `La date de sortie du service « ${row.department} » ne peut pas être antérieure à sa date d’entrée.`
        );
        return;
      }
    }

    const nextNum = 892 + admissions.length;
    const newId = `ADM-2026-0${nextNum}`;
    const builtStays: AdmissionServiceStay[] = draftStays.map((row, idx) => ({
      id: `STAY-${nextNum}-${idx + 1}`,
      department: row.department,
      roomBed: row.roomBed.trim() || 'À préciser',
      attendingDoctor: row.attendingDoctor || '',
      entryDate: row.entryDate,
      entryTime: row.entryTime || '08:00',
      exitDate: row.exitDate || undefined,
      exitTime: row.exitDate ? row.exitTime || '11:00' : undefined,
      status: row.exitDate
        ? row.status === 'En cours'
          ? 'Sortie validée'
          : row.status
        : 'En cours',
      notes: row.notes.trim() || undefined,
    }));

    const baseAdm: Admission = {
      id: newId,
      patientId: pat.id,
      patientName: pat.fullName,
      patientBirthDate: pat.birthDate,
      patientGender: pat.gender,
      bloodGroup: pat.bloodGroup,
      admissionDate: builtStays[0].entryDate,
      admissionTime: builtStays[0].entryTime,
      type: admType,
      department: builtStays[builtStays.length - 1].department,
      roomBed: builtStays[builtStays.length - 1].roomBed,
      attendingDoctor: builtStays[builtStays.length - 1].attendingDoctor,
      reason: reason.trim(),
      diagnosis: diagnosis.trim() || 'Bilan diagnostique initial en cours',
      vitalsOnEntry: {
        bp: pat.vitals.bp,
        pulse: pat.vitals.heartRate,
        temp: pat.vitals.temperature,
        spo2: pat.vitals.spo2,
        weight: pat.vitals.weight,
      },
      insuranceInfo: `${pat.insuranceProvider} (Pol. ${pat.insuranceNumber} · ${pat.coverageRate}%)`,
      emergencyContact: `${pat.emergencyContactName} — ${pat.emergencyContactPhone}`,
      status: 'En cours',
      serviceStays: builtStays,
      notes:
        notes.trim() ||
        'Surveillance clinique des constantes toutes les 6 heures. Bilan biologique d’entrée prescrit.',
    };

    const synced = syncAdmissionFromStays(baseAdm, builtStays);
    onAddAdmission(synced);
    setSelectedAdmissionId(synced.id);
    setShowNewAdmissionModal(false);
    setReason('');
    setDiagnosis('');
    setNotes('');
    showTempFeedback(
      `Admission ${synced.id} créée avec ${builtStays.length} service${
        builtStays.length > 1 ? 's' : ''
      }.`
    );
  };

  // Existing admission service stay modal handlers
  const openAddStayModal = () => {
    if (!selectedAdmission || !selectedSummary) return;
    const lastStay = selectedSummary.stays[selectedSummary.stays.length - 1];
    setEditingStayId(null);
    setStayDepartment(
      lastStay?.department === 'Urgences' ? 'Médecine Générale' : 'Cardiologie'
    );
    setStayRoomBed('');
    setStayDoctor(lastStay?.attendingDoctor || defaultDoctorName);
    setStayEntryDate(lastStay?.exitDate || getTodayDateString());
    setStayEntryTime(lastStay?.exitTime || getCurrentTimeString());
    setStayExitDate('');
    setStayExitTime('');
    setStayStatus('En cours');
    setStayNotes('');
    setStayFormError(null);
    setPendingDeleteStayId(null);
    setShowStayModal(true);
  };

  const openEditStayModal = (stay: AdmissionServiceStay) => {
    setEditingStayId(stay.id);
    setStayDepartment(stay.department);
    setStayRoomBed(stay.roomBed);
    setStayDoctor(stay.attendingDoctor);
    setStayEntryDate(stay.entryDate);
    setStayEntryTime(stay.entryTime);
    setStayExitDate(stay.exitDate || '');
    setStayExitTime(stay.exitTime || '');
    setStayStatus(stay.status);
    setStayNotes(stay.notes || '');
    setStayFormError(null);
    setPendingDeleteStayId(null);
    setShowStayModal(true);
  };

  const handleSaveStay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdmission || !selectedSummary) return;
    setStayFormError(null);

    if (!stayEntryDate) {
      setStayFormError('Veuillez renseigner la date d’entrée dans ce service.');
      return;
    }
    if (stayExitDate && stayExitDate < stayEntryDate) {
      setStayFormError(
        'La date de sortie ne peut pas être antérieure à la date d’entrée.'
      );
      return;
    }

    const resolvedStatus: AdmissionServiceStay['status'] = stayExitDate
      ? stayStatus === 'En cours'
        ? 'Sortie validée'
        : stayStatus
      : stayStatus === 'Sortie validée'
      ? 'Sortie validée'
      : 'En cours';

    const resolvedExitDate =
      stayExitDate ||
      (resolvedStatus === 'Sortie validée' ? getTodayDateString() : undefined);
    const resolvedExitTime = resolvedExitDate
      ? stayExitTime || '11:00'
      : undefined;

    let nextStays: AdmissionServiceStay[];
    if (editingStayId) {
      nextStays = selectedSummary.stays.map((s) =>
        s.id === editingStayId
          ? {
              ...s,
              department: stayDepartment,
              roomBed: stayRoomBed.trim() || 'À préciser',
              attendingDoctor: stayDoctor || s.attendingDoctor,
              entryDate: stayEntryDate,
              entryTime: stayEntryTime || '08:00',
              exitDate: resolvedExitDate,
              exitTime: resolvedExitTime,
              status: resolvedStatus,
              notes: stayNotes.trim() || undefined,
            }
          : s
      );
    } else {
      const newStay: AdmissionServiceStay = {
        id: `STAY-${selectedAdmission.id}-${Date.now()}`,
        department: stayDepartment,
        roomBed: stayRoomBed.trim() || 'À préciser',
        attendingDoctor: stayDoctor || defaultDoctorName,
        entryDate: stayEntryDate,
        entryTime: stayEntryTime || '08:00',
        exitDate: resolvedExitDate,
        exitTime: resolvedExitTime,
        status: resolvedStatus,
        notes: stayNotes.trim() || undefined,
      };
      nextStays = [...selectedSummary.stays, newStay];
    }

    const synced = syncAdmissionFromStays(selectedAdmission, nextStays);
    if (
      synced.status === 'Sortie validée' &&
      selectedClearance &&
      !selectedClearance.isClear
    ) {
      setStayFormError(
        selectedClearance.hasBlockingDebt
          ? `Sortie bloquée : ce patient doit encore ${formatCFA(
              selectedClearance.totalDue
            )} (factures en attente caisse). Réglez les factures avant de clôturer le dernier service.`
          : `Sortie bloquée : ${selectedClearance.draftPharmacyInvoices.length} facture(s) pharmacie non validée(s) doivent être vérifiées (payées ou annulées) avant la sortie.`
      );
      return;
    }

    onUpdateAdmission(synced);
    setShowStayModal(false);
    showTempFeedback(
      editingStayId
        ? `Le passage en ${stayDepartment} a été mis à jour (${synced.id}).`
        : `Service ${stayDepartment} ajouté à l’admission ${synced.id}.`
    );
  };

  const handleDeleteStay = (stayId: string) => {
    if (!selectedAdmission || !selectedSummary) return;
    if (selectedSummary.stays.length <= 1) return;
    const nextStays = selectedSummary.stays.filter((s) => s.id !== stayId);
    const synced = syncAdmissionFromStays(selectedAdmission, nextStays);
    onUpdateAdmission(synced);
    setPendingDeleteStayId(null);
    showTempFeedback(`Passage retiré de l’admission ${synced.id}.`);
  };

  const openDischargeModal = () => {
    if (!selectedAdmission || !selectedSummary) return;
    setDischargeDateInput(getTodayDateString());
    setDischargeTimeInput(getCurrentTimeString());
    setDischargeError(null);
    setShowDischargeModal(true);
  };

  const handleConfirmDischarge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdmission || !selectedSummary || !selectedClearance) return;
    if (!selectedClearance.isClear) {
      setDischargeError(
        selectedClearance.hasBlockingDebt
          ? `Impossible de valider la sortie : solde impayé de ${formatCFA(
              selectedClearance.totalDue
            )}.`
          : `Impossible de valider la sortie : ${selectedClearance.draftPharmacyInvoices.length} facture(s) pharmacie non validée(s) en attente.`
      );
      return;
    }
    if (!dischargeDateInput) {
      setDischargeError('Veuillez saisir la date de sortie.');
      return;
    }
    if (dischargeDateInput < selectedSummary.entryDate) {
      setDischargeError(
        `La date de sortie ne peut pas être antérieure à la date d’entrée (${selectedSummary.entryDate}).`
      );
      return;
    }
    onUpdateAdmissionStatus(
      selectedAdmission.id,
      'Sortie validée',
      `${dischargeDateInput} ${dischargeTimeInput || '11:00'}`
    );
    setShowDischargeModal(false);
    showTempFeedback(
      `Sortie validée pour ${selectedAdmission.id} le ${dischargeDateInput} à ${
        dischargeTimeInput || '11:00'
      }.`
    );
  };

  // Live preview total days inside New Admission modal
  const draftTotalDays = useMemo(() => {
    if (draftStays.length === 0) return 0;
    const sorted = [...draftStays]
      .filter((s) => Boolean(s.entryDate))
      .sort((a, b) => a.entryDate.localeCompare(b.entryDate));
    const earliest = sorted[0]?.entryDate;
    if (!earliest) return 0;
    const allExited = draftStays.every((s) => Boolean(s.exitDate));
    const endDate = allExited
      ? [...draftStays]
          .map((s) => s.exitDate)
          .sort()
          .pop() || earliest
      : getTodayDateString();
    return diffCalendarDays(earliest, endDate);
  }, [draftStays]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Gestion des Admissions & Séjours Multi-Services
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Un même numéro d’admission peut regrouper un ou plusieurs services, avec suivi des dates d’entrée/sortie et calcul automatique du nombre de jours total.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onAddHospitalService && onUpdateHospitalService && (
            <button
              type="button"
              onClick={() => setShowServicesModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Building2 className="w-4 h-4 text-teal-700" />
              Gérer les services ({hospitalServices.length})
            </button>
          )}
          {selectedAdmission && (
            <button
              onClick={handlePrintAdmissionSheet}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-teal-700" />
              Imprimer la fiche d’admission
            </button>
          )}
          <button
            onClick={handleOpenNewAdmissionModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nouvelle admission
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div className="px-4 py-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-4 text-xs text-teal-950 print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="font-medium">{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="font-semibold cursor-pointer hover:underline"
          >
            Fermer
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-500 block">
            Total admissions
          </span>
          <span className="text-xl font-bold text-slate-900 tabular-nums">
            {kpis.total}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-500 block">
            Séjours en cours
          </span>
          <span className="text-xl font-bold text-amber-700 tabular-nums">
            {kpis.ongoing}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-500 block">
            Sorties validées
          </span>
          <span className="text-xl font-bold text-emerald-700 tabular-nums">
            {kpis.discharged}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-500 block">
            Cumul jours d’admission
          </span>
          <span className="text-xl font-bold text-teal-800 tabular-nums">
            {formatDayLabel(kpis.totalDaysAll)}
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par patient, N° ADM-2026..., service ou lit..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(['ALL', 'En cours', 'Sortie validée'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'ALL' ? `Toutes (${admissions.length})` : st}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split View: Admissions List (4 cols) + Official Printable Admission Sheet (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Admissions List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden print:hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Registre des Entrées ({filteredAdmissions.length})
            </span>
            <BedDouble className="w-4 h-4 text-slate-400" />
          </div>

          <div className="divide-y divide-slate-200 max-h-[720px] overflow-y-auto">
            {filteredAdmissions.map((adm) => {
              const summary =
                summariesById.get(adm.id) || getAdmissionSummary(adm);
              const isSelected = selectedAdmission?.id === adm.id;
              return (
                <button
                  key={adm.id}
                  type="button"
                  onClick={() => {
                    setSelectedAdmissionId(adm.id);
                    setPendingDeleteStayId(null);
                  }}
                  className={`w-full text-left p-4 transition-colors cursor-pointer space-y-2 ${
                    isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-teal-800 tabular-nums">
                      {adm.id}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        adm.status === 'En cours'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {adm.status}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {adm.patientName}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>{adm.type}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                        <Layers className="w-3 h-3 text-teal-700" />
                        {summary.stays.length} service
                        {summary.stays.length > 1 ? 's' : ''}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {summary.distinctDepartments.join(' → ')}
                    </p>
                  </div>

                  <div className="pt-1.5 border-t border-slate-200/70 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                    <div className="text-slate-600 space-y-0.5">
                      <div>Entrée : {summary.entryDate}</div>
                      <div>
                        Sortie :{' '}
                        <span
                          className={
                            summary.exitDate
                              ? 'text-slate-700'
                              : 'text-amber-700 font-sans font-medium'
                          }
                        >
                          {summary.exitDate || 'En cours'}
                        </span>
                      </div>
                    </div>
                    <div className="text-right space-y-1">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-teal-50 border border-teal-200 text-teal-900 font-semibold font-sans">
                        <Clock className="w-3 h-3" />
                        {formatDayLabel(summary.totalDays)}
                      </span>
                      {adm.status === 'En cours' &&
                        (() => {
                          const clr = clearanceByPatientId.get(adm.patientId);
                          if (!clr) return null;
                          if (clr.hasBlockingDebt) {
                            return (
                              <div className="text-[10px] font-sans font-semibold text-rose-700">
                                Dû : {formatCFA(clr.totalDue)}
                              </div>
                            );
                          }
                          if (clr.hasDrafts) {
                            return (
                              <div className="text-[10px] font-sans font-semibold text-amber-700">
                                Brouillon pharma
                              </div>
                            );
                          }
                          return (
                            <div className="text-[10px] font-sans font-medium text-emerald-700">
                              Solde : 0 FCFA
                            </div>
                          );
                        })()}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Printable Official Admission Sheet Preview */}
        <div className="lg:col-span-8 space-y-4">
          {selectedAdmission && selectedSummary ? (
            <>
              {/* Action bar above printable sheet */}
              <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <FileText className="w-4 h-4 text-teal-700" />
                  <span>
                    Dossier d’admission :{' '}
                    <strong className="text-slate-900 font-mono">
                      {selectedAdmission.id}
                    </strong>
                    {' · '}
                    <strong className="text-teal-800">
                      {formatDayLabel(selectedSummary.totalDays)} au total
                    </strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={openAddStayModal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter un service
                  </button>
                  {selectedAdmission.status === 'En cours' && (
                    <button
                      type="button"
                      onClick={openDischargeModal}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        selectedClearance && !selectedClearance.isClear
                          ? 'text-rose-800 bg-rose-50 border-rose-200 hover:bg-rose-100'
                          : 'text-emerald-800 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {selectedClearance && !selectedClearance.isClear ? (
                        <ShieldAlert className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      Valider la sortie
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handlePrintAdmissionSheet}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Imprimer la Fiche
                  </button>
                </div>
              </div>

              {/* Financial clearance status bar (before discharge) */}
              {selectedAdmission.status === 'En cours' && selectedClearance && (
                <div
                  className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs print:hidden ${
                    selectedClearance.hasBlockingDebt
                      ? 'bg-rose-50 border-rose-200 text-rose-950'
                      : selectedClearance.hasDrafts
                      ? 'bg-amber-50 border-amber-200 text-amber-950'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {selectedClearance.hasBlockingDebt ? (
                      <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                    ) : selectedClearance.hasDrafts ? (
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      {selectedClearance.hasBlockingDebt ? (
                        <>
                          <span className="font-bold block">
                            Sortie bloquée — Solde impayé :{' '}
                            {formatCFA(selectedClearance.totalDue)}
                          </span>
                          <span className="text-[11px] text-rose-900 block">
                            {selectedClearance.unpaidMedicalInvoices.length > 0 &&
                              `Bureau d’entrée : ${
                                selectedClearance.unpaidMedicalInvoices.length
                              } facture(s) (${formatCFA(
                                selectedClearance.medicalDueTotal
                              )})`}
                            {selectedClearance.unpaidMedicalInvoices.length > 0 &&
                              selectedClearance.unpaidPharmacyInvoices.length > 0 &&
                              ' · '}
                            {selectedClearance.unpaidPharmacyInvoices.length > 0 &&
                              `Pharmacie : ${
                                selectedClearance.unpaidPharmacyInvoices.length
                              } facture(s) (${formatCFA(
                                selectedClearance.pharmacyDueTotal
                              )})`}
                            {selectedClearance.draftPharmacyInvoices.length > 0 &&
                              ` · ${selectedClearance.draftPharmacyInvoices.length} facture(s) pharmacie non validée(s)`}
                          </span>
                        </>
                      ) : selectedClearance.hasDrafts ? (
                        <>
                          <span className="font-bold block">
                            Vérification requise avant sortie —{' '}
                            {selectedClearance.draftPharmacyInvoices.length}{' '}
                            facture(s) pharmacie non validée(s) (
                            {formatCFA(selectedClearance.draftPharmacyTotal)})
                          </span>
                          <span className="text-[11px] text-amber-900 block">
                            Veuillez valider/encaisser ou annuler ce brouillon pharmacie avant d’autoriser la sortie.
                          </span>
                        </>
                      ) : (
                        <span className="font-semibold block">
                          Solde réglé (0 FCFA dû) — Aucune facture en attente en caisse ni à la pharmacie. Sortie autorisée.
                        </span>
                      )}
                    </div>
                  </div>

                  {onOpenCashier && !selectedClearance.isClear && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {selectedClearance.unpaidMedicalInvoices.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenCashier(
                              'billing_cashier',
                              'caisse',
                              selectedAdmission.patientId
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold bg-white border border-rose-300 text-rose-800 hover:bg-rose-100 rounded-md cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Caisse Actes
                        </button>
                      )}
                      {(selectedClearance.unpaidPharmacyInvoices.length > 0 ||
                        selectedClearance.draftPharmacyInvoices.length > 0) && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenCashier(
                              'pharmacy',
                              selectedClearance.unpaidPharmacyInvoices.length > 0
                                ? 'caisse'
                                : 'facturation',
                              selectedAdmission.patientId
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold bg-white border border-rose-300 text-rose-800 hover:bg-rose-100 rounded-md cursor-pointer"
                        >
                          <Pill className="w-3.5 h-3.5" />
                          {selectedClearance.unpaidPharmacyInvoices.length > 0
                            ? 'Caisse Pharmacie'
                            : 'Facturation Pharmacie'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Official Printable Document Container (#printable-document) */}
              <div
                id="printable-document"
                className="bg-white border border-slate-300 rounded-xl p-6 sm:p-8 space-y-6 text-slate-900"
              >
                {/* Official Configurable Clinic Letterhead */}
                <PrintableDocumentHeader
                  config={documentHeaderConfig}
                  serviceSubtitle={documentHeaderConfig.admissionHeaderNote}
                  documentTitle={`FICHE D’ADMISSION N° ${selectedAdmission.id}`}
                  documentDateLabel={`Entrée : ${selectedSummary.entryDate} à ${selectedSummary.entryTime}`}
                  documentExtraLine={
                    <span>
                      Sortie :{' '}
                      <strong>
                        {selectedSummary.exitDate
                          ? `${selectedSummary.exitDate} à ${
                              selectedSummary.exitTime || '11:00'
                            }`
                          : 'En cours'}
                      </strong>{' '}
                      · Total :{' '}
                      <strong>
                        {formatDayLabel(selectedSummary.totalDays)}
                      </strong>
                    </span>
                  }
                />

                {/* Duration Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 border border-teal-200 bg-teal-50/60 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-teal-200 text-xs">
                  <div className="p-3">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-teal-800">
                      N° Admission unique
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      {selectedAdmission.id}
                    </span>
                  </div>
                  <div className="p-3">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-teal-800">
                      Date d’entrée
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      {selectedSummary.entryDate}{' '}
                      <span className="text-[11px] font-normal text-slate-600">
                        {selectedSummary.entryTime}
                      </span>
                    </span>
                  </div>
                  <div className="p-3">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-teal-800">
                      Date de sortie
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      {selectedSummary.exitDate ? (
                        <>
                          {selectedSummary.exitDate}{' '}
                          <span className="text-[11px] font-normal text-slate-600">
                            {selectedSummary.exitTime || '11:00'}
                          </span>
                        </>
                      ) : (
                        <span className="text-amber-700 font-sans">
                          Séjour en cours
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="p-3">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-teal-800">
                      Nombre de jours total
                    </span>
                    <span className="font-bold text-teal-900 text-sm">
                      {formatDayLabel(selectedSummary.totalDays)}
                      {selectedSummary.hasOngoingStay && (
                        <span className="text-[10px] font-normal text-amber-700 ml-1">
                          (en cours)
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {/* Section 1: Identification du Patient */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
                    1. Identification du Patient & Couverture Sociale
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1 text-xs">
                    <div>
                      <span className="block text-slate-500">Nom & Prénoms</span>
                      <span className="font-bold text-slate-900 text-sm">
                        {selectedAdmission.patientName}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">
                        N° Dossier Patient
                      </span>
                      <span className="font-mono font-semibold text-slate-900">
                        {selectedAdmission.patientId}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">
                        Date de naissance / Sexe
                      </span>
                      <span className="font-mono text-slate-900">
                        {selectedAdmission.patientBirthDate} (
                        {selectedAdmission.patientGender})
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">
                        Groupe Sanguin / Rhésus
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {selectedAdmission.bloodGroup}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
                    <div>
                      <span className="block text-slate-500">
                        Prise en charge / Assurance
                      </span>
                      <span className="font-medium text-slate-900">
                        {selectedAdmission.insuranceInfo}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">
                        Personne à prévenir en cas d’urgence
                      </span>
                      <span className="font-medium text-slate-900">
                        {selectedAdmission.emergencyContact}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Section 2: Parcours Multi-Services sous le même numéro d'admission */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      2. Services Associés ({selectedSummary.stays.length}) — N°{' '}
                      {selectedAdmission.id}
                    </h3>
                    <button
                      type="button"
                      onClick={openAddStayModal}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-900 cursor-pointer print:hidden"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Ajouter un service sur cette admission
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-semibold text-slate-600 uppercase tracking-wider">
                          <th className="py-2 px-3">Service & Lit</th>
                          <th className="py-2 px-3">Médecin référent</th>
                          <th className="py-2 px-3">Entrée</th>
                          <th className="py-2 px-3">Sortie</th>
                          <th className="py-2 px-3 text-right">Durée</th>
                          <th className="py-2 px-3">Statut</th>
                          <th className="py-2 px-3 text-right print:hidden">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {selectedSummary.stays.map((stay) => {
                          const dur = getStayDurationInfo(stay);
                          const isDeleting = pendingDeleteStayId === stay.id;
                          return (
                            <tr key={stay.id} className="align-top">
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-slate-900">
                                  {stay.department}
                                </div>
                                <div className="text-[11px] font-mono text-teal-800">
                                  {stay.roomBed}
                                </div>
                                {stay.notes && (
                                  <div className="text-[11px] text-slate-500 mt-0.5 max-w-[200px]">
                                    {stay.notes}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-slate-800">
                                {stay.attendingDoctor}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                                <div className="text-slate-900">
                                  {stay.entryDate}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {stay.entryTime}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                                {stay.exitDate ? (
                                  <>
                                    <div className="text-slate-900">
                                      {stay.exitDate}
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                      {stay.exitTime || '11:00'}
                                    </div>
                                  </>
                                ) : (
                                  <span className="font-sans text-[11px] font-medium text-amber-700">
                                    En cours
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap text-slate-900">
                                {formatDayLabel(dur.days)}
                                {dur.ongoing && (
                                  <div className="text-[10px] font-normal text-amber-700">
                                    provisoire
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                    stay.status === 'En cours'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : stay.status === 'Transféré'
                                      ? 'bg-sky-50 text-sky-800 border-sky-200'
                                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  }`}
                                >
                                  {stay.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap print:hidden">
                                {isDeleting ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteStay(stay.id)}
                                      className="px-2 py-1 text-[10px] font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded cursor-pointer"
                                    >
                                      Confirmer
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteStayId(null)}
                                      className="px-2 py-1 text-[10px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                                    >
                                      Annuler
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => openEditStayModal(stay)}
                                      title="Modifier ce service et ses dates"
                                      className="p-1.5 text-slate-600 hover:text-teal-800 hover:bg-teal-50 rounded cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    {selectedSummary.stays.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPendingDeleteStayId(stay.id)
                                        }
                                        title="Supprimer ce service"
                                        className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-50 border-t border-slate-200 text-xs font-semibold">
                          <td colSpan={4} className="py-2 px-3 text-slate-700">
                            Total de l’admission {selectedAdmission.id} (
                            {selectedSummary.entryDate} →{' '}
                            {selectedSummary.exitDate || 'en cours'})
                          </td>
                          <td className="py-2 px-3 text-right text-teal-900 tabular-nums whitespace-nowrap">
                            {formatDayLabel(selectedSummary.totalDays)}
                          </td>
                          <td colSpan={2} className="py-2 px-3 text-[11px] font-normal text-slate-500">
                            {selectedSummary.stays.length > 1 &&
                            selectedSummary.sumServiceDays !==
                              selectedSummary.totalDays
                              ? `Cumul passages : ${formatDayLabel(
                                  selectedSummary.sumServiceDays
                                )}`
                              : `${selectedSummary.stays.length} service${
                                  selectedSummary.stays.length > 1 ? 's' : ''
                                }`}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Section 3: Constantes Vitales à l'Entrée */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
                    3. Constantes Vitales relevées à l’admission
                  </h3>
                  <div className="grid grid-cols-5 border border-slate-300 rounded-lg divide-x divide-slate-300 text-xs font-mono tabular-nums">
                    <div className="p-2.5">
                      <span className="block text-[10px] font-sans text-slate-500">
                        Pression Artérielle
                      </span>
                      <span className="font-bold text-slate-900">
                        {selectedAdmission.vitalsOnEntry.bp}
                      </span>
                    </div>
                    <div className="p-2.5">
                      <span className="block text-[10px] font-sans text-slate-500">
                        Pouls
                      </span>
                      <span className="font-bold text-slate-900">
                        {selectedAdmission.vitalsOnEntry.pulse} bpm
                      </span>
                    </div>
                    <div className="p-2.5">
                      <span className="block text-[10px] font-sans text-slate-500">
                        Température
                      </span>
                      <span className="font-bold text-slate-900">
                        {selectedAdmission.vitalsOnEntry.temp.toFixed(1)} °C
                      </span>
                    </div>
                    <div className="p-2.5">
                      <span className="block text-[10px] font-sans text-slate-500">
                        SpO2
                      </span>
                      <span className="font-bold text-slate-900">
                        {selectedAdmission.vitalsOnEntry.spo2} %
                      </span>
                    </div>
                    <div className="p-2.5">
                      <span className="block text-[10px] font-sans text-slate-500">
                        Poids
                      </span>
                      <span className="font-bold text-slate-900">
                        {selectedAdmission.vitalsOnEntry.weight} kg
                      </span>
                    </div>
                  </div>
                </div>

                {/* Section 4: Motif d'admission & Protocole initial */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
                    4. Motif Clinique d’Admission & Conduite à Tenir
                  </h3>
                  <div className="text-xs space-y-2">
                    <div>
                      <span className="font-semibold text-slate-700">
                        Motif d’admission :{' '}
                      </span>
                      <span className="text-slate-900">
                        {selectedAdmission.reason}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">
                        Hypothèse diagnostique / Diagnostic retenu :{' '}
                      </span>
                      <span className="text-slate-900 font-medium">
                        {selectedAdmission.diagnosis}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">
                        Consignes médicales & surveillance :{' '}
                      </span>
                      <p className="text-slate-800 mt-0.5 leading-relaxed">
                        {selectedAdmission.notes}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 5: Signatures & Cachets Officiels */}
                <div className="pt-6 border-t border-slate-300 grid grid-cols-3 gap-6 text-xs">
                  <div className="border border-slate-300 rounded-lg p-3 h-28 flex flex-col justify-between">
                    <span className="font-semibold text-slate-700">
                      Visa Bureau des Admissions
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Cachet & Signature
                    </span>
                  </div>
                  <div className="border border-slate-300 rounded-lg p-3 h-28 flex flex-col justify-between">
                    <span className="font-semibold text-slate-700">
                      Médecin Référent ({selectedAdmission.attendingDoctor})
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Cachet & Signature
                    </span>
                  </div>
                  <div className="border border-slate-300 rounded-lg p-3 h-28 flex flex-col justify-between">
                    <span className="font-semibold text-slate-700">
                      Le Patient ou Accompagnant
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Lu et approuvé · Signature
                    </span>
                  </div>
                </div>

                {documentHeaderConfig.footerLegalNote && (
                  <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500">
                    {documentHeaderConfig.footerLegalNote}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
              Sélectionnez une admission ou créez-en une nouvelle.
            </div>
          )}
        </div>
      </div>

      {/* Modal: New Admission (supports 1 or more services with the same admission number) */}
      {showNewAdmissionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto print:hidden">
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full p-6 space-y-5 my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Enregistrer une Nouvelle Admission
                </h2>
                <p className="text-xs text-slate-500">
                  Ajoutez un ou plusieurs services sous le même numéro d’admission.
                </p>
              </div>
              <button
                onClick={() => setShowNewAdmissionModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAdmission} className="space-y-4">
              {newAdmError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                  {newAdmError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Patient à admettre *
                  </label>
                  <select
                    required
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">— Sélectionner un patient —</option>
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} ({p.id} · {p.insuranceProvider})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Type d’admission
                  </label>
                  <select
                    value={admType}
                    onChange={(e) =>
                      setAdmType(e.target.value as Admission['type'])
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  >
                    <option value="Hospitalisation">
                      Hospitalisation complète
                    </option>
                    <option value="Urgence">Admission d’Urgence</option>
                    <option value="Observation">
                      Mise en Observation (24h)
                    </option>
                    <option value="Ambulatoire">
                      Hôpital de Jour / Ambulatoire
                    </option>
                  </select>
                </div>
              </div>

              {/* Multi-Service Builder */}
              <div className="space-y-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">
                      Services de l’admission ({draftStays.length})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Total estimé :{' '}
                      <strong className="text-teal-800">
                        {formatDayLabel(draftTotalDays)}
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddDraftStay}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter un service
                  </button>
                </div>

                <div className="space-y-3">
                  {draftStays.map((row, idx) => {
                    const rowDays = row.exitDate
                      ? diffCalendarDays(row.entryDate, row.exitDate)
                      : diffCalendarDays(row.entryDate, getTodayDateString());
                    return (
                      <div
                        key={row.key}
                        className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-teal-800 uppercase tracking-wider">
                            Service #{idx + 1} · {formatDayLabel(rowDays)}
                            {!row.exitDate && ' (en cours)'}
                          </span>
                          {draftStays.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveDraftStay(row.key)}
                              className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:text-rose-800 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Retirer
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Service médical *
                            </label>
                            <select
                              required
                              value={row.department}
                              onChange={(e) =>
                                handleUpdateDraftStay(row.key, {
                                  department: e.target
                                    .value as AdmissionDepartment,
                                })
                              }
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                            >
                              <option value="">— Sélectionner un service —</option>
                              {Array.from(
                                new Set([
                                  ...availableDepartments,
                                  ...(row.department ? [row.department] : []),
                                ])
                              ).map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Pavillon · Chambre · Lit *
                            </label>
                            <input
                              type="text"
                              required
                              value={row.roomBed}
                              onChange={(e) =>
                                handleUpdateDraftStay(row.key, {
                                  roomBed: e.target.value,
                                })
                              }
                              placeholder="Ex: Pavillon B · Ch. 205 · Lit 2"
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Médecin référent
                            </label>
                            <select
                              value={row.attendingDoctor}
                              onChange={(e) =>
                                handleUpdateDraftStay(row.key, {
                                  attendingDoctor: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                            >
                              <option value="">— Sélectionner un médecin —</option>
                              {activePractitioners.length === 0 ? (
                                <option value="" disabled>
                                  Aucun docteur actif
                                </option>
                              ) : (
                                activePractitioners.map((prac) => (
                                  <option key={prac.id} value={prac.name}>
                                    {prac.name}
                                  </option>
                                ))
                              )}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Date d’entrée *
                            </label>
                            <input
                              type="date"
                              required
                              value={row.entryDate}
                              onChange={(e) =>
                                handleUpdateDraftStay(row.key, {
                                  entryDate: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Heure d’entrée
                            </label>
                            <input
                              type="time"
                              value={row.entryTime}
                              onChange={(e) =>
                                handleUpdateDraftStay(row.key, {
                                  entryTime: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Date de sortie
                            </label>
                            <input
                              type="date"
                              value={row.exitDate}
                              onChange={(e) =>
                                handleUpdateDraftStay(row.key, {
                                  exitDate: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Heure de sortie
                            </label>
                            <input
                              type="time"
                              value={row.exitTime}
                              disabled={!row.exitDate}
                              onChange={(e) =>
                                handleUpdateDraftStay(row.key, {
                                  exitTime: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md disabled:bg-slate-100 disabled:text-slate-400"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Motif clinique d’admission *
                </label>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ex: Syndrome fébrile aigu + déshydratation..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Diagnostic initial retenu
                </label>
                <input
                  type="text"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Ex: Paludisme grave / Pneumopathie..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Protocole de soins & consignes de surveillance
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Voie veineuse, perfusions, rythme de surveillance..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewAdmissionModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Valider l’admission & générer la fiche
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Service Stay on Existing Admission */}
      {showStayModal && selectedAdmission && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editingStayId
                    ? `Modifier le passage (${selectedAdmission.id})`
                    : `Ajouter un service à ${selectedAdmission.id}`}
                </h2>
                <p className="text-[11px] text-slate-500">
                  Patient : {selectedAdmission.patientName} · Même numéro d’admission conservé
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStayModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStay} className="space-y-4">
              {stayFormError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                  {stayFormError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Service *
                  </label>
                  <select
                    value={stayDepartment}
                    onChange={(e) =>
                      setStayDepartment(e.target.value as AdmissionDepartment)
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  >
                    {Array.from(
                      new Set([
                        ...availableDepartments,
                        ...(stayDepartment ? [stayDepartment] : []),
                      ])
                    ).map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Statut dans ce service
                  </label>
                  <select
                    value={stayStatus}
                    onChange={(e) =>
                      setStayStatus(
                        e.target.value as AdmissionServiceStay['status']
                      )
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  >
                    <option value="En cours">En cours</option>
                    <option value="Transféré">Transféré vers autre service</option>
                    <option value="Sortie validée">Sortie validée</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pavillon · Chambre · Lit *
                  </label>
                  <input
                    type="text"
                    required
                    value={stayRoomBed}
                    onChange={(e) => setStayRoomBed(e.target.value)}
                    placeholder="Ex: Pavillon C · Ch. 301 · Lit 1"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Médecin référent
                  </label>
                  <select
                    value={stayDoctor}
                    onChange={(e) => setStayDoctor(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  >
                    {activePractitioners.length === 0 ? (
                      <option value={stayDoctor}>{stayDoctor || 'Aucun docteur actif'}</option>
                    ) : (
                      activePractitioners.map((prac) => (
                        <option key={prac.id} value={prac.name}>
                          {prac.name}
                        </option>
                      ))
                    )}
                    {stayDoctor &&
                      !activePractitioners.some((p) => p.name === stayDoctor) && (
                        <option value={stayDoctor}>
                          {stayDoctor} (Inactif)
                        </option>
                      )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date d’entrée *
                  </label>
                  <input
                    type="date"
                    required
                    value={stayEntryDate}
                    onChange={(e) => setStayEntryDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Heure d’entrée
                  </label>
                  <input
                    type="time"
                    value={stayEntryTime}
                    onChange={(e) => setStayEntryTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date de sortie (optionnel si en cours)
                  </label>
                  <input
                    type="date"
                    value={stayExitDate}
                    onChange={(e) => setStayExitDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Heure de sortie
                  </label>
                  <input
                    type="time"
                    value={stayExitTime}
                    disabled={!stayExitDate}
                    onChange={(e) => setStayExitTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
              </div>

              <div className="px-3 py-2 bg-teal-50 border border-teal-200 rounded-lg flex items-center justify-between text-xs text-teal-900">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Calendar className="w-3.5 h-3.5 text-teal-700" />
                  Durée calculée pour ce service :
                </span>
                <strong>
                  {stayExitDate && stayExitDate < stayEntryDate
                    ? 'Dates invalides'
                    : formatDayLabel(
                        stayExitDate
                          ? diffCalendarDays(stayEntryDate, stayExitDate)
                          : diffCalendarDays(stayEntryDate, getTodayDateString())
                      )}
                  {!stayExitDate && ' (en cours)'}
                </strong>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Observation / motif du passage dans ce service
                </label>
                <textarea
                  rows={2}
                  value={stayNotes}
                  onChange={(e) => setStayNotes(e.target.value)}
                  placeholder="Ex: Transfert pour surveillance cardiologique continue..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowStayModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  {editingStayId
                    ? 'Enregistrer les modifications'
                    : 'Ajouter ce service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Validate Discharge Date & Time */}
      {showDischargeModal &&
        selectedAdmission &&
        selectedSummary &&
        selectedClearance && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 print:hidden">
            <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[92vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Valider la sortie — {selectedAdmission.id}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Vérification préalable du solde patient (Bureau d’entrée & Pharmacie).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDischargeModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleConfirmDischarge} className="space-y-4">
                {dischargeError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                    {dischargeError}
                  </div>
                )}

                <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                  <div>
                    Patient :{' '}
                    <strong className="text-slate-900">
                      {selectedAdmission.patientName} ({selectedAdmission.patientId})
                    </strong>
                  </div>
                  <div>
                    Entrée globale :{' '}
                    <strong className="font-mono text-slate-900">
                      {selectedSummary.entryDate} {selectedSummary.entryTime}
                    </strong>
                  </div>
                </div>

                {/* Financial Verification Block */}
                {selectedClearance.isClear ? (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-2.5 text-xs text-emerald-950">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">
                        Situation financière régularisée — 0 FCFA dû
                      </span>
                      <span className="text-[11px] text-emerald-800">
                        Toutes les factures d’actes médicaux et de pharmacie de ce patient sont réglées. La sortie peut être validée.
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg space-y-3 text-xs text-rose-950">
                    <div className="flex items-start gap-2.5">
                      <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold block">
                          {selectedClearance.hasBlockingDebt
                            ? `Sortie bloquée : le patient doit ${formatCFA(
                                selectedClearance.totalDue
                              )}`
                            : 'Sortie bloquée : facture(s) pharmacie non validée(s)'}
                        </span>
                        <span className="text-[11px] text-rose-900">
                          Veuillez solder ou annuler les factures ci-dessous avant de valider la sortie.
                        </span>
                      </div>
                    </div>

                    {selectedClearance.unpaidMedicalInvoices.length > 0 && (
                      <div className="bg-white border border-rose-200 rounded-md p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between font-semibold text-[11px] text-rose-900">
                          <span>
                            Bureau d’entrée — En attente caisse (
                            {selectedClearance.unpaidMedicalInvoices.length})
                          </span>
                          <span className="font-mono">
                            {formatCFA(selectedClearance.medicalDueTotal)}
                          </span>
                        </div>
                        <ul className="divide-y divide-rose-100 text-[11px]">
                          {selectedClearance.unpaidMedicalInvoices.map((inv) => (
                            <li
                              key={inv.id}
                              className="py-1 flex items-center justify-between gap-2"
                            >
                              <span className="font-mono text-slate-700">
                                {inv.id} · {inv.createdAt.slice(0, 10)}
                              </span>
                              <span className="font-mono font-semibold text-rose-800">
                                {formatCFA(inv.patientPayable)}
                              </span>
                            </li>
                          ))}
                        </ul>
                        {onOpenCashier && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowDischargeModal(false);
                              onOpenCashier(
                                'billing_cashier',
                                'caisse',
                                selectedAdmission.patientId
                              );
                            }}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-800 hover:underline cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Ouvrir la Caisse Bureau d’entrée →
                          </button>
                        )}
                      </div>
                    )}

                    {selectedClearance.unpaidPharmacyInvoices.length > 0 && (
                      <div className="bg-white border border-rose-200 rounded-md p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between font-semibold text-[11px] text-rose-900">
                          <span>
                            Pharmacie — En attente caisse (
                            {selectedClearance.unpaidPharmacyInvoices.length})
                          </span>
                          <span className="font-mono">
                            {formatCFA(selectedClearance.pharmacyDueTotal)}
                          </span>
                        </div>
                        <ul className="divide-y divide-rose-100 text-[11px]">
                          {selectedClearance.unpaidPharmacyInvoices.map((inv) => (
                            <li
                              key={inv.id}
                              className="py-1 flex items-center justify-between gap-2"
                            >
                              <span className="font-mono text-slate-700">
                                {inv.id} · {inv.createdAt.slice(0, 10)}
                              </span>
                              <span className="font-mono font-semibold text-rose-800">
                                {formatCFA(inv.patientPayable)}
                              </span>
                            </li>
                          ))}
                        </ul>
                        {onOpenCashier && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowDischargeModal(false);
                              onOpenCashier(
                                'pharmacy',
                                'caisse',
                                selectedAdmission.patientId
                              );
                            }}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-800 hover:underline cursor-pointer"
                          >
                            <Pill className="w-3.5 h-3.5" />
                            Ouvrir la Caisse Pharmacie →
                          </button>
                        )}
                      </div>
                    )}

                    {selectedClearance.draftPharmacyInvoices.length > 0 && (
                      <div className="bg-white border border-amber-200 rounded-md p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between font-semibold text-[11px] text-amber-900">
                          <span>
                            Pharmacie — Non validées / brouillons (
                            {selectedClearance.draftPharmacyInvoices.length})
                          </span>
                          <span className="font-mono">
                            {formatCFA(selectedClearance.draftPharmacyTotal)}
                          </span>
                        </div>
                        <ul className="divide-y divide-amber-100 text-[11px]">
                          {selectedClearance.draftPharmacyInvoices.map((inv) => (
                            <li
                              key={inv.id}
                              className="py-1 flex items-center justify-between gap-2"
                            >
                              <span className="font-mono text-slate-700">
                                {inv.id} · {inv.createdAt.slice(0, 10)}
                              </span>
                              <span className="font-mono font-semibold text-amber-800">
                                {formatCFA(inv.patientPayable)}
                              </span>
                            </li>
                          ))}
                        </ul>
                        {onOpenCashier && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowDischargeModal(false);
                              onOpenCashier(
                                'pharmacy',
                                'facturation',
                                selectedAdmission.patientId
                              );
                            }}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-800 hover:underline cursor-pointer"
                          >
                            <Pill className="w-3.5 h-3.5" />
                            Ouvrir Facturation Pharmacie →
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Date de sortie *
                    </label>
                    <input
                      type="date"
                      required
                      disabled={!selectedClearance.isClear}
                      value={dischargeDateInput}
                      onChange={(e) => setDischargeDateInput(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Heure de sortie
                    </label>
                    <input
                      type="time"
                      disabled={!selectedClearance.isClear}
                      value={dischargeTimeInput}
                      onChange={(e) => setDischargeTimeInput(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                </div>

                <div className="px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-xs text-emerald-900">
                  <span>Nombre total de jours à la sortie :</span>
                  <strong>
                    {dischargeDateInput &&
                    dischargeDateInput >= selectedSummary.entryDate
                      ? formatDayLabel(
                          diffCalendarDays(
                            selectedSummary.entryDate,
                            dischargeDateInput
                          )
                        )
                      : 'Date invalide'}
                  </strong>
                </div>

                <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowDischargeModal(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={!selectedClearance.isClear}
                    className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed"
                  >
                    {selectedClearance.isClear
                      ? 'Confirmer la sortie'
                      : 'Sortie bloquée (solde dû)'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      {onAddHospitalService && onUpdateHospitalService && (
        <HospitalServicesModal
          open={showServicesModal}
          onClose={() => setShowServicesModal(false)}
          services={hospitalServices}
          practitioners={practitioners}
          admissions={admissions}
          onAddService={onAddHospitalService}
          onUpdateService={onUpdateHospitalService}
          onDeleteService={onDeleteHospitalService}
        />
      )}
    </div>
  );
};
