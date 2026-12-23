import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BedDouble,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Edit3,
  FilePlus2,
  Hash,
  HeartPulse,
  History,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Admission,
  DocumentHeaderConfig,
  InsuranceChangeRecord,
  InsuranceProvider,
  NavigationTab,
  Patient,
  PatientCounterConfig,
  Practitioner,
  VitalSigns,
} from '../types/gcsante';
import { generatePatientBarcode } from '../data/initialData';
import {
  computeMaxExistingPatientNumber,
  DEFAULT_PATIENT_COUNTER_CONFIG,
  resolveNextPatientId,
  sanitizePatientCounterConfig,
} from '../utils/patientCounter';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';
import { printDocumentWithLayout } from '../utils/documentLayoutEngine';

interface PatientsModuleProps {
  patients: Patient[];
  admissions?: Admission[];
  insuranceProviders: InsuranceProvider[];
  practitioners: Practitioner[];
  documentHeaderConfig: DocumentHeaderConfig;
  patientCounterConfig?: PatientCounterConfig;
  onUpdatePatientCounterConfig?: (config: PatientCounterConfig) => void;
  activeUserName: string;
  onAddPatient: (patient: Patient) => void;
  onUpdatePatient: (patient: Patient) => void;
  onAddInsuranceProvider: (provider: InsuranceProvider) => void;
  onUpdateInsuranceProvider: (
    provider: InsuranceProvider,
    previousName?: string
  ) => void;
  onNavigateWithPatient: (tab: NavigationTab, patientId: string) => void;
}

function getNowLocalDateTimeInput(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function formatDateTimeDisplay(value: string): string {
  return value.replace('T', ' ').slice(0, 16);
}

function toDateTimeLocalInput(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
    return value.slice(0, 16);
  }
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(value)) {
    return value.replace(' ', 'T').slice(0, 16);
  }
  return getNowLocalDateTimeInput();
}

function computeBmi(weightKg: number, heightCm?: number): string | null {
  if (!weightKg || !heightCm || heightCm <= 0) return null;
  const hM = heightCm / 100;
  const bmi = weightKg / (hM * hM);
  if (!Number.isFinite(bmi) || bmi <= 0) return null;
  return bmi.toFixed(1);
}

function formatPatientAge(birthDate: string): string | null {
  if (!birthDate) return null;
  const match = birthDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const birthYear = Number(match[1]);
  const birthMonth = Number(match[2]) - 1;
  const birthDay = Number(match[3]);
  const birth = new Date(birthYear, birthMonth, birthDay);
  if (
    Number.isNaN(birth.getTime()) ||
    birth.getFullYear() !== birthYear ||
    birth.getMonth() !== birthMonth ||
    birth.getDate() !== birthDay
  ) {
    return null;
  }
  const today = new Date();
  const todayMid = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  if (birth > todayMid) return null;

  let years = todayMid.getFullYear() - birth.getFullYear();
  const monthDiff = todayMid.getMonth() - birth.getMonth();
  const dayDiff = todayMid.getDate() - birth.getDate();
  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
    years -= 1;
  }
  if (years >= 1) {
    return `${years} ${years > 1 ? 'ans' : 'an'}`;
  }
  let months =
    (todayMid.getFullYear() - birth.getFullYear()) * 12 +
    (todayMid.getMonth() - birth.getMonth());
  if (dayDiff < 0) {
    months -= 1;
  }
  if (months >= 1) {
    return `${months} mois`;
  }
  const days = Math.max(
    0,
    Math.floor((todayMid.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24))
  );
  return `${days} ${days > 1 ? 'jours' : 'jour'}`;
}

export const PatientsModule: React.FC<PatientsModuleProps> = ({
  patients,
  admissions = [],
  insuranceProviders,
  practitioners,
  documentHeaderConfig,
  patientCounterConfig = DEFAULT_PATIENT_COUNTER_CONFIG,
  onUpdatePatientCounterConfig,
  activeUserName,
  onAddPatient,
  onUpdatePatient,
  onAddInsuranceProvider,
  onUpdateInsuranceProvider,
  onNavigateWithPatient,
}) => {
  const nextPatientCounter = useMemo(
    () => resolveNextPatientId(patients, patientCounterConfig),
    [patients, patientCounterConfig]
  );
  const [showCounterModal, setShowCounterModal] = useState(false);
  const [counterPrefix, setCounterPrefix] = useState(
    patientCounterConfig.prefix
  );
  const [counterYear, setCounterYear] = useState(patientCounterConfig.year);
  const [counterNextNum, setCounterNextNum] = useState('');
  const [counterPadLength, setCounterPadLength] = useState(
    String(patientCounterConfig.padLength)
  );
  const [counterError, setCounterError] = useState<string | null>(null);
  const [counterNotice, setCounterNotice] = useState<string | null>(null);

  const draftCounterConfig = useMemo<PatientCounterConfig>(() => {
    const parsedNum = Number(counterNextNum.trim());
    return sanitizePatientCounterConfig({
      prefix: counterPrefix,
      year: counterYear,
      nextNumber:
        counterNextNum.trim() !== '' &&
        Number.isFinite(parsedNum) &&
        parsedNum >= 1
          ? Math.floor(parsedNum)
          : null,
      padLength: Number(counterPadLength) || 4,
    });
  }, [counterPrefix, counterYear, counterNextNum, counterPadLength]);

  const draftCounterPreview = useMemo(
    () => resolveNextPatientId(patients, draftCounterConfig),
    [patients, draftCounterConfig]
  );

  const maxExistingForDraft = useMemo(
    () => computeMaxExistingPatientNumber(patients, draftCounterConfig),
    [patients, draftCounterConfig]
  );

  const handleOpenCounterModal = () => {
    setCounterPrefix(patientCounterConfig.prefix);
    setCounterYear(patientCounterConfig.year);
    setCounterNextNum(
      patientCounterConfig.nextNumber !== null
        ? String(patientCounterConfig.nextNumber)
        : String(nextPatientCounter.nextNumber)
    );
    setCounterPadLength(String(patientCounterConfig.padLength));
    setCounterError(null);
    setShowCounterModal(true);
  };

  const handleSaveCounterConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdatePatientCounterConfig) return;
    if (!/^\d{4}$/.test(counterYear.trim())) {
      setCounterError('L’année doit comporter exactement 4 chiffres.');
      return;
    }
    const cleanedPrefix = counterPrefix
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (!cleanedPrefix) {
      setCounterError('Le préfixe est obligatoire (ex: PAT).');
      return;
    }
    const parsedNum = Number(counterNextNum.trim());
    if (
      counterNextNum.trim() === '' ||
      !Number.isFinite(parsedNum) ||
      !Number.isInteger(parsedNum) ||
      parsedNum < 1
    ) {
      setCounterError(
        'Veuillez saisir un numéro de compteur entier supérieur ou égal à 1.'
      );
      return;
    }
    const nextConfig = sanitizePatientCounterConfig({
      prefix: cleanedPrefix,
      year: counterYear.trim(),
      nextNumber: parsedNum,
      padLength: Number(counterPadLength) || 4,
    });
    const preview = resolveNextPatientId(patients, nextConfig);
    onUpdatePatientCounterConfig(nextConfig);
    setShowCounterModal(false);
    setCounterError(null);
    setCounterNotice(
      preview.hasCollision
        ? `Compteur imposé enregistré. Le n° ${preview.requestedId} existe déjà : le prochain dossier recevra automatiquement ${preview.nextId}.`
        : `Compteur imposé enregistré : le prochain dossier patient sera numéroté ${preview.nextId}.`
    );
  };

  const handleResetCounterAuto = () => {
    if (!onUpdatePatientCounterConfig) return;
    const autoConfig = sanitizePatientCounterConfig({
      prefix: counterPrefix,
      year: counterYear,
      nextNumber: null,
      padLength: Number(counterPadLength) || 4,
    });
    const preview = resolveNextPatientId(patients, autoConfig);
    onUpdatePatientCounterConfig(autoConfig);
    setShowCounterModal(false);
    setCounterError(null);
    setCounterNotice(
      `Compteur remis en mode automatique : le prochain dossier patient sera ${preview.nextId}.`
    );
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | Patient['status']>(
    'ALL'
  );
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    patients[0]?.id || ''
  );

  const activeProviders = useMemo(
    () => insuranceProviders.filter((ins) => ins.active),
    [insuranceProviders]
  );

  const isNoInsuranceProvider = (ins: { name: string; code?: string }) =>
    /sans\s+assurance/i.test(ins.name) ||
    (ins.code || '').trim().toUpperCase() === 'CASH';

  const defaultProvider =
    insuranceProviders.find(isNoInsuranceProvider) || {
      id: 'INS-DEFAULT',
      name: 'Sans assurance (Tarif direct)',
      defaultCoverageRate: 0,
      active: true,
    };

  // Modal state for new patient
  const [showNewPatientModal, setShowNewPatientModal] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newBirthDate, setNewBirthDate] = useState('1990-05-15');
  const [newGender, setNewGender] = useState<'F' | 'M'>('F');
  const [newBloodGroup, setNewBloodGroup] =
    useState<Patient['bloodGroup']>('O+');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newEmergencyName, setNewEmergencyName] = useState('');
  const [newEmergencyPhone, setNewEmergencyPhone] = useState('');
  const [newInsurance, setNewInsurance] = useState('');
  const [newInsuranceNum, setNewInsuranceNum] = useState('');
  const [newCoverageRate, setNewCoverageRate] = useState<number>(0);
  const [newAllergies, setNewAllergies] = useState('');
  const [newChronic, setNewChronic] = useState('');

  // Modal state for managing insurance providers (add / edit)
  const [showInsuranceManager, setShowInsuranceManager] = useState(false);
  const [editingProviderId, setEditingProviderId] = useState<string | null>(
    null
  );
  const [insName, setInsName] = useState('');
  const [insCode, setInsCode] = useState('');
  const [insRate, setInsRate] = useState<number>(80);
  const [insPhone, setInsPhone] = useState('');
  const [insEmail, setInsEmail] = useState('');
  const [insActive, setInsActive] = useState(true);
  const [insError, setInsError] = useState('');
  const [insSavedBanner, setInsSavedBanner] = useState('');

  // Modal state for changing a patient's insurance
  const [showChangeInsuranceModal, setShowChangeInsuranceModal] =
    useState(false);
  const [chgProvider, setChgProvider] = useState('');
  const [chgNumber, setChgNumber] = useState('');
  const [chgRate, setChgRate] = useState<number>(80);
  const [chgReason, setChgReason] = useState('');

  // Insurance history toggle
  const [showInsuranceHistory, setShowInsuranceHistory] = useState(false);

  // Modal state for editing patient allergies & medical background
  const [showAllergiesModal, setShowAllergiesModal] = useState(false);
  const [editAllergies, setEditAllergies] = useState<string[]>([]);
  const [allergyInput, setAllergyInput] = useState('');
  const [editChronicConditions, setEditChronicConditions] = useState<string[]>(
    []
  );
  const [chronicInput, setChronicInput] = useState('');

  // Modal state for editing full patient record (identity, status, contact, emergency)
  const [showEditPatientModal, setShowEditPatientModal] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editGender, setEditGender] = useState<'F' | 'M'>('F');
  const [editBloodGroup, setEditBloodGroup] =
    useState<Patient['bloodGroup']>('O+');
  const [editStatus, setEditStatus] = useState<Patient['status']>('Actif');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editEmergencyName, setEditEmergencyName] = useState('');
  const [editEmergencyPhone, setEditEmergencyPhone] = useState('');
  const [editPatientError, setEditPatientError] = useState('');

  // Print preview modal state
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printSections, setPrintSections] = useState({
    insurance: true,
    vitalsLatest: true,
    vitalsHistory: true,
    admissions: true,
    notes: true,
  });

  // Active practitioners for clinical note authoring
  const activePractitioners = useMemo(
    () => practitioners.filter((p) => p.active !== false),
    [practitioners]
  );

  // Clinical note form
  const [noteDoctor, setNoteDoctor] = useState(
    () => activePractitioners[0]?.name || practitioners[0]?.name || ''
  );
  const [noteSummary, setNoteSummary] = useState('');

  // Vitals sheet form & history
  const [editingVitals, setEditingVitals] = useState(false);
  const [editingVitalIndex, setEditingVitalIndex] = useState<number | null>(
    null
  );
  const [pendingDeleteVitalIndex, setPendingDeleteVitalIndex] = useState<
    number | null
  >(null);
  const [showVitalsHistory, setShowVitalsHistory] = useState(true);
  const [vitalsSavedMessage, setVitalsSavedMessage] = useState('');
  const [vBp, setVBp] = useState('');
  const [vHr, setVHr] = useState<string>('');
  const [vTemp, setVTemp] = useState<string>('');
  const [vSpo2, setVSpo2] = useState<string>('');
  const [vRespRate, setVRespRate] = useState<string>('');
  const [vWeight, setVWeight] = useState<string>('');
  const [vHeight, setVHeight] = useState<string>('');
  const [vGlucose, setVGlucose] = useState<string>('');
  const [vRecordedAt, setVRecordedAt] = useState<string>(
    getNowLocalDateTimeInput()
  );
  const [vRecordedBy, setVRecordedBy] = useState<string>(activeUserName);
  const [vNotes, setVNotes] = useState<string>('');

  const filteredPatients = patients.filter((p) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      p.fullName.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q) ||
      p.phone.includes(searchQuery) ||
      p.insuranceProvider.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const selectedPatient =
    patients.find((p) => p.id === selectedPatientId) ||
    filteredPatients[0] ||
    null;

  const ensureProviderInOptions = (currentName: string): InsuranceProvider[] => {
    const list = [...insuranceProviders];
    if (
      currentName &&
      !list.some((item) => item.name.toLowerCase() === currentName.toLowerCase())
    ) {
      list.push({
        id: 'LEGACY',
        name: currentName,
        defaultCoverageRate: 0,
        active: true,
      });
    }
    return list;
  };

  // Vitals sheet helpers
  const getPatientVitalsHistory = (p: Patient): VitalSigns[] =>
    Array.isArray(p.vitalsHistory) ? p.vitalsHistory : [p.vitals];

  const handleOpenVitalsEditor = (p: Patient) => {
    setEditingVitalIndex(null);
    setPendingDeleteVitalIndex(null);
    const hasValidVitals = Boolean(
      p.vitals && p.vitals.recordedAt !== 'Aucun relevé'
    );
    setVBp(hasValidVitals ? p.vitals.bp || '' : '');
    setVHr(
      hasValidVitals && p.vitals.heartRate ? String(p.vitals.heartRate) : ''
    );
    setVTemp(
      hasValidVitals && p.vitals.temperature
        ? String(p.vitals.temperature)
        : ''
    );
    setVSpo2(hasValidVitals && p.vitals.spo2 ? String(p.vitals.spo2) : '');
    setVRespRate(
      hasValidVitals && typeof p.vitals.respiratoryRate === 'number'
        ? String(p.vitals.respiratoryRate)
        : ''
    );
    setVWeight(
      hasValidVitals && p.vitals.weight ? String(p.vitals.weight) : ''
    );
    setVHeight(
      hasValidVitals && typeof p.vitals.height === 'number'
        ? String(p.vitals.height)
        : ''
    );
    setVGlucose(
      hasValidVitals && typeof p.vitals.bloodGlucose === 'number'
        ? String(p.vitals.bloodGlucose)
        : ''
    );
    setVRecordedAt(getNowLocalDateTimeInput());
    setVRecordedBy(activeUserName);
    setVNotes('');
    setVitalsSavedMessage('');
    setEditingVitals(true);
  };

  const handleEditVitalRecord = (entry: VitalSigns, index: number) => {
    setPendingDeleteVitalIndex(null);
    setEditingVitalIndex(index);
    setVBp(entry.bp && entry.bp !== '—' ? entry.bp : '');
    setVHr(entry.heartRate ? String(entry.heartRate) : '');
    setVTemp(entry.temperature ? String(entry.temperature) : '');
    setVSpo2(entry.spo2 ? String(entry.spo2) : '');
    setVRespRate(
      typeof entry.respiratoryRate === 'number'
        ? String(entry.respiratoryRate)
        : ''
    );
    setVWeight(entry.weight ? String(entry.weight) : '');
    setVHeight(typeof entry.height === 'number' ? String(entry.height) : '');
    setVGlucose(
      typeof entry.bloodGlucose === 'number' ? String(entry.bloodGlucose) : ''
    );
    setVRecordedAt(toDateTimeLocalInput(entry.recordedAt));
    setVRecordedBy(entry.recordedBy || activeUserName);
    setVNotes(entry.notes || '');
    setVitalsSavedMessage('');
    setEditingVitals(true);
  };

  const handleDeleteVitalRecord = (index: number) => {
    if (!selectedPatient) return;
    const existingHistory = getPatientVitalsHistory(selectedPatient);
    const nextHistory = existingHistory.filter((_, i) => i !== index);
    const emptyVitals: VitalSigns = {
      bp: '—',
      heartRate: 0,
      temperature: 0,
      spo2: 0,
      weight: 0,
      recordedAt: 'Aucun relevé',
    };
    onUpdatePatient({
      ...selectedPatient,
      vitals: nextHistory[0] || emptyVitals,
      vitalsHistory: nextHistory,
    });
    setPendingDeleteVitalIndex(null);
    if (editingVitalIndex === index) {
      setEditingVitals(false);
      setEditingVitalIndex(null);
    } else if (editingVitalIndex !== null && index < editingVitalIndex) {
      setEditingVitalIndex(editingVitalIndex - 1);
    }
    setVitalsSavedMessage('Relevé de constantes supprimé.');
  };

  const handleSaveVitals = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;

    const newEntry: VitalSigns = {
      bp: vBp.trim(),
      heartRate: Number(vHr) || 0,
      temperature: Number(vTemp) || 0,
      spo2: Number(vSpo2) || 0,
      weight: Number(vWeight) || 0,
      respiratoryRate: vRespRate.trim() ? Number(vRespRate) : undefined,
      height: vHeight.trim() ? Number(vHeight) : undefined,
      bloodGlucose: vGlucose.trim() ? Number(vGlucose) : undefined,
      recordedBy: vRecordedBy.trim() || activeUserName,
      notes: vNotes.trim() || undefined,
      recordedAt: formatDateTimeDisplay(
        vRecordedAt || getNowLocalDateTimeInput()
      ),
    };

    const existingHistory = getPatientVitalsHistory(selectedPatient);
    const isUpdate =
      editingVitalIndex !== null &&
      editingVitalIndex >= 0 &&
      editingVitalIndex < existingHistory.length;

    const nextHistory = isUpdate
      ? existingHistory.map((item, i) =>
          i === editingVitalIndex ? newEntry : item
        )
      : [newEntry, ...existingHistory];

    onUpdatePatient({
      ...selectedPatient,
      vitals: nextHistory[0] || newEntry,
      vitalsHistory: nextHistory,
    });
    setEditingVitals(false);
    setEditingVitalIndex(null);
    setShowVitalsHistory(true);
    setVitalsSavedMessage(
      isUpdate
        ? `Relevé de constantes du ${newEntry.recordedAt} modifié.`
        : `Relevé de constantes enregistré le ${newEntry.recordedAt}.`
    );
  };

  // Insurance manager helpers
  const resetInsuranceForm = () => {
    setEditingProviderId(null);
    setInsName('');
    setInsCode('');
    setInsRate(80);
    setInsPhone('');
    setInsEmail('');
    setInsActive(true);
    setInsError('');
  };

  const handleOpenInsuranceManager = (providerToEdit?: InsuranceProvider) => {
    setInsSavedBanner('');
    setInsError('');
    if (providerToEdit) {
      setEditingProviderId(providerToEdit.id);
      setInsName(providerToEdit.name);
      setInsCode(providerToEdit.code || '');
      setInsRate(providerToEdit.defaultCoverageRate);
      setInsPhone(providerToEdit.phone || '');
      setInsEmail(providerToEdit.email || '');
      setInsActive(providerToEdit.active);
    } else {
      resetInsuranceForm();
    }
    setShowInsuranceManager(true);
  };

  const handleSaveInsuranceProvider = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = insName.trim();
    if (!trimmedName) {
      setInsError('Veuillez saisir le nom de l’assurance.');
      return;
    }
    const duplicate = insuranceProviders.find(
      (ins) =>
        ins.name.toLowerCase() === trimmedName.toLowerCase() &&
        ins.id !== editingProviderId
    );
    if (duplicate) {
      setInsError('Une assurance avec ce nom existe déjà.');
      return;
    }
    const clampedRate = Math.max(0, Math.min(100, Number(insRate) || 0));

    if (editingProviderId) {
      const previous = insuranceProviders.find(
        (ins) => ins.id === editingProviderId
      );
      const updated: InsuranceProvider = {
        id: editingProviderId,
        name: trimmedName,
        code: insCode.trim() || undefined,
        defaultCoverageRate: clampedRate,
        phone: insPhone.trim() || undefined,
        email: insEmail.trim() || undefined,
        active: insActive,
      };
      onUpdateInsuranceProvider(updated, previous?.name);
      if (newInsurance === previous?.name) {
        setNewInsurance(updated.name);
      }
      if (chgProvider === previous?.name) {
        setChgProvider(updated.name);
      }
      setInsSavedBanner(`Assurance « ${updated.name} » modifiée.`);
    } else {
      const nextIdx = insuranceProviders.length + 1;
      const newProvider: InsuranceProvider = {
        id: `INS-${String(nextIdx).padStart(2, '0')}-${Date.now()
          .toString()
          .slice(-3)}`,
        name: trimmedName,
        code: insCode.trim() || undefined,
        defaultCoverageRate: clampedRate,
        phone: insPhone.trim() || undefined,
        email: insEmail.trim() || undefined,
        active: insActive,
      };
      onAddInsuranceProvider(newProvider);
      if (showNewPatientModal) {
        setNewInsurance(newProvider.name);
        setNewCoverageRate(newProvider.defaultCoverageRate);
      }
      if (showChangeInsuranceModal) {
        setChgProvider(newProvider.name);
        setChgRate(newProvider.defaultCoverageRate);
      }
      setInsSavedBanner(`Assurance « ${newProvider.name} » ajoutée au menu.`);
    }
    resetInsuranceForm();
  };

  // Change patient insurance helpers
  const handleOpenChangeInsurance = (p: Patient) => {
    setChgProvider(p.insuranceProvider || defaultProvider.name);
    setChgNumber(p.insuranceNumber === 'N/A' ? '' : p.insuranceNumber);
    setChgRate(p.coverageRate);
    setChgReason('');
    setShowChangeInsuranceModal(true);
  };

  const handleConfirmChangeInsurance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    const nextProvider = chgProvider.trim() || defaultProvider.name;
    const nextNumber = chgNumber.trim() || 'N/A';
    const nextRate = Math.max(0, Math.min(100, Number(chgRate) || 0));

    const changeRecord: InsuranceChangeRecord = {
      date: formatDateTimeDisplay(getNowLocalDateTimeInput()),
      previousProvider: selectedPatient.insuranceProvider,
      newProvider: nextProvider,
      previousCoverageRate: selectedPatient.coverageRate,
      newCoverageRate: nextRate,
      previousNumber: selectedPatient.insuranceNumber,
      newNumber: nextNumber,
      reason: chgReason.trim() || undefined,
      changedBy: activeUserName,
    };

    onUpdatePatient({
      ...selectedPatient,
      insuranceProvider: nextProvider,
      insuranceNumber: nextNumber,
      coverageRate: nextRate,
      insuranceHistory: [
        changeRecord,
        ...(selectedPatient.insuranceHistory || []),
      ],
    });
    setShowChangeInsuranceModal(false);
    setShowInsuranceHistory(true);
  };

  const handleAddClinicalNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !noteSummary.trim()) return;
    const prac =
      activePractitioners.find((p) => p.name === noteDoctor) ||
      activePractitioners[0] ||
      practitioners.find((p) => p.name === noteDoctor) ||
      practitioners[0];
    if (!prac) return;
    const today = new Date().toISOString().slice(0, 10);
    const updated: Patient = {
      ...selectedPatient,
      lastVisit: today,
      clinicalNotes: [
        {
          date: today,
          doctor: prac.name,
          specialty: prac.specialty,
          summary: noteSummary.trim(),
        },
        ...selectedPatient.clinicalNotes,
      ],
    };
    onUpdatePatient(updated);
    setNoteSummary('');
  };

  const handleCreatePatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFullName.trim()) return;
    const { nextId: newId } = resolveNextPatientId(
      patients,
      patientCounterConfig
    );
    const today = new Date().toISOString().slice(0, 10);
    const emptyVitals: VitalSigns = {
      bp: '—',
      heartRate: 0,
      temperature: 0,
      spo2: 0,
      weight: 0,
      recordedAt: 'Aucun relevé',
    };
    const created: Patient = {
      id: newId,
      barcode: generatePatientBarcode(newId),
      fullName: newFullName.trim(),
      birthDate: newBirthDate,
      gender: newGender,
      bloodGroup: newBloodGroup,
      phone: newPhone || '+225 07 00 00 00 00',
      email: newEmail || 'patient@exemple.ci',
      address: newAddress || 'Abidjan',
      emergencyContactName: newEmergencyName || 'Contact Familial',
      emergencyContactPhone: newEmergencyPhone || '+225 07 00 00 00 00',
      insuranceProvider: newInsurance || defaultProvider.name,
      insuranceNumber: newInsurance ? newInsuranceNum.trim() || 'N/A' : 'N/A',
      coverageRate: newInsurance
        ? Math.max(0, Math.min(100, Number(newCoverageRate) || 0))
        : 0,
      allergies: newAllergies
        ? newAllergies
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : ['Aucune connue'],
      chronicConditions: newChronic
        ? newChronic
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : ['Aucune'],
      vitals: emptyVitals,
      vitalsHistory: [],
      lastVisit: today,
      status: 'Actif',
      clinicalNotes: [
        {
          date: today,
          doctor: 'Dr. Kouassi Marc-Antoine',
          specialty: 'Médecine Générale',
          summary:
            'Ouverture du dossier médical informatisé GCsanté et bilan initial d’admission.',
        },
      ],
    };
    onAddPatient(created);
    setSelectedPatientId(created.id);
    setShowNewPatientModal(false);
    setNewFullName('');
    setNewPhone('');
    setNewEmail('');
    setNewAddress('');
    setNewEmergencyName('');
    setNewEmergencyPhone('');
    setNewInsurance('');
    setNewInsuranceNum('');
    setNewCoverageRate(0);
    setNewAllergies('');
    setNewChronic('');
  };

  const isPlaceholderAllergy = (value: string) =>
    /^aucune(\s+connue)?$/i.test(value.trim());
  const isPlaceholderChronic = (value: string) =>
    /^aucun(e)?(\s+connu(e)?)?$/i.test(value.trim());

  const handleOpenAllergiesModal = (patient: Patient) => {
    setEditAllergies(
      patient.allergies.filter((item) => item.trim() && !isPlaceholderAllergy(item))
    );
    setEditChronicConditions(
      patient.chronicConditions.filter(
        (item) => item.trim() && !isPlaceholderChronic(item)
      )
    );
    setAllergyInput('');
    setChronicInput('');
    setShowAllergiesModal(true);
  };

  const appendUniqueEntries = (
    current: string[],
    raw: string,
    isPlaceholder: (v: string) => boolean
  ): string[] => {
    const tokens = raw
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !isPlaceholder(s));
    if (tokens.length === 0) return current;
    const seen = new Set(current.map((s) => s.toLowerCase()));
    const next = [...current];
    for (const token of tokens) {
      if (!seen.has(token.toLowerCase())) {
        seen.add(token.toLowerCase());
        next.push(token);
      }
    }
    return next;
  };

  const handleAddAllergyTag = () => {
    if (!allergyInput.trim()) return;
    setEditAllergies((prev) =>
      appendUniqueEntries(prev, allergyInput, isPlaceholderAllergy)
    );
    setAllergyInput('');
  };

  const handleAddChronicTag = () => {
    if (!chronicInput.trim()) return;
    setEditChronicConditions((prev) =>
      appendUniqueEntries(prev, chronicInput, isPlaceholderChronic)
    );
    setChronicInput('');
  };

  const handleSaveAllergiesModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    const mergedAllergies = appendUniqueEntries(
      editAllergies,
      allergyInput,
      isPlaceholderAllergy
    );
    const mergedChronic = appendUniqueEntries(
      editChronicConditions,
      chronicInput,
      isPlaceholderChronic
    );
    onUpdatePatient({
      ...selectedPatient,
      allergies:
        mergedAllergies.length > 0 ? mergedAllergies : ['Aucune connue'],
      chronicConditions: mergedChronic.length > 0 ? mergedChronic : ['Aucune'],
    });
    setAllergyInput('');
    setChronicInput('');
    setShowAllergiesModal(false);
  };

  const handleOpenEditPatientModal = (patient: Patient) => {
    setEditFullName(patient.fullName);
    setEditBirthDate(patient.birthDate);
    setEditGender(patient.gender);
    setEditBloodGroup(patient.bloodGroup);
    setEditStatus(patient.status);
    setEditPhone(patient.phone);
    setEditEmail(patient.email);
    setEditAddress(patient.address);
    setEditEmergencyName(patient.emergencyContactName);
    setEditEmergencyPhone(patient.emergencyContactPhone);
    setEditPatientError('');
    setShowEditPatientModal(true);
  };

  const handleSaveEditedPatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    const trimmedName = editFullName.trim();
    if (!trimmedName) {
      setEditPatientError('Le nom et prénoms du patient est obligatoire.');
      return;
    }
    onUpdatePatient({
      ...selectedPatient,
      fullName: trimmedName,
      birthDate: editBirthDate || selectedPatient.birthDate,
      gender: editGender,
      bloodGroup: editBloodGroup,
      status: editStatus,
      phone: editPhone.trim() || '—',
      email: editEmail.trim() || '—',
      address: editAddress.trim() || '—',
      emergencyContactName: editEmergencyName.trim() || '—',
      emergencyContactPhone: editEmergencyPhone.trim() || '—',
    });
    setEditPatientError('');
    setShowEditPatientModal(false);
  };

  const selectedBmi = selectedPatient
    ? computeBmi(selectedPatient.vitals.weight, selectedPatient.vitals.height)
    : null;
  const draftBmi = computeBmi(
    Number(vWeight),
    vHeight.trim() ? Number(vHeight) : undefined
  );
  const vitalsHistoryList: VitalSigns[] = selectedPatient
    ? Array.isArray(selectedPatient.vitalsHistory)
      ? selectedPatient.vitalsHistory
      : [selectedPatient.vitals]
    : [];
  const selectedPatientAdmissions = useMemo(() => {
    if (!selectedPatient) return [];
    return admissions.filter((a) => a.patientId === selectedPatient.id);
  }, [admissions, selectedPatient]);
  const printGeneratedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dossiers Médicaux Patients
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Gestion centralisée des constantes vitales, antécédents,
            assurances et observations cliniques.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onUpdatePatientCounterConfig && (
            <button
              type="button"
              onClick={handleOpenCounterModal}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                nextPatientCounter.isManual
                  ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
              title="Configurer ou imposer le prochain numéro de dossier patient"
            >
              <Hash className="w-3.5 h-3.5 shrink-0" />
              <span>Compteur dossier :</span>
              <span className="font-mono">{nextPatientCounter.nextId}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleOpenInsuranceManager()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-teal-700" />
            Gérer les assurances ({insuranceProviders.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setNewInsurance('');
              setNewInsuranceNum('');
              setNewCoverageRate(0);
              setShowNewPatientModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Nouveau dossier patient
          </button>
        </div>
      </div>

      {counterNotice && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-4 text-xs text-emerald-950">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="font-medium">{counterNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setCounterNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par nom, ID (PAT-2026...), téléphone, assurance..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(['ALL', 'Actif', 'Hospitalisé', 'En consultation'] as const).map(
            (st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'ALL' ? `Tous (${patients.length})` : st}
              </button>
            )
          )}
        </div>
      </div>

      {/* Split Workspace: Patient Directory (5 cols) + Active Medical Record (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Directory List */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Répertoire Patients ({filteredPatients.length})
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Tri : Dernière visite
            </span>
          </div>

          <div className="divide-y divide-slate-200 max-h-[680px] overflow-y-auto">
            {filteredPatients.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-xs text-slate-500">
                  Aucun dossier patient ne correspond à votre recherche.
                </p>
              </div>
            ) : (
              filteredPatients.map((p) => {
                const isSelected = selectedPatient?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPatientId(p.id);
                      setEditingVitals(false);
                      setEditingVitalIndex(null);
                      setPendingDeleteVitalIndex(null);
                      setVitalsSavedMessage('');
                      setShowInsuranceHistory(false);
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {p.fullName}
                        </span>
                        <span className="text-xs text-slate-500 font-mono tabular-nums shrink-0">
                          {(() => {
                            const age = formatPatientAge(p.birthDate);
                            return `· ${age ? `${age} · ` : ''}${p.gender} · Grp ${p.bloodGroup}`;
                          })()}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                        <span>{p.id}</span>
                        <span className="mx-1.5">·</span>
                        <span>{p.phone}</span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        <span>{p.insuranceProvider}</span>
                        <span className="mx-1.5">·</span>
                        <span className="font-mono tabular-nums">
                          Couv. {p.coverageRate}%
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`text-xs font-medium ${
                          p.status === 'Hospitalisé'
                            ? 'text-amber-700'
                            : p.status === 'En consultation'
                            ? 'text-teal-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {p.status}
                      </span>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-1">
                        {p.lastVisit}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Detailed Medical Record Panel */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          {selectedPatient ? (
            <>
              {/* Patient Record Header & Fast Actions */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums text-teal-700">
                    <span>DOSSIER N° {selectedPatient.id}</span>
                    <span>·</span>
                    <span>
                      Né(e) le {selectedPatient.birthDate}
                      {(() => {
                        const age = formatPatientAge(selectedPatient.birthDate);
                        return age ? (
                          <strong className="ml-1.5 text-slate-800">
                            ({age})
                          </strong>
                        ) : null;
                      })()}
                    </span>
                    <span>·</span>
                    <span>Groupe sanguin {selectedPatient.bloodGroup}</span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mt-1">
                    {selectedPatient.fullName}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    {selectedPatient.address} · Tél :{' '}
                    <span className="font-mono tabular-nums">
                      {selectedPatient.phone}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenEditPatientModal(selectedPatient)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-teal-700" />
                    Modifier le dossier
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPrintModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-teal-700" />
                    Imprimer le dossier
                  </button>
                  <button
                    onClick={() =>
                      onNavigateWithPatient('admissions', selectedPatient.id)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BedDouble className="w-3.5 h-3.5 text-teal-700" />
                    Admettre
                  </button>
                  <button
                    onClick={() =>
                      onNavigateWithPatient('appointments', selectedPatient.id)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-teal-700" />
                    Nouveau RDV
                  </button>
                  <button
                    onClick={() =>
                      onNavigateWithPatient(
                        'billing_cashier',
                        selectedPatient.id
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    Facturer un acte
                  </button>
                </div>
              </div>

              {/* Vital Signs Section & Dedicated Recording Sheet */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <HeartPulse className="w-4 h-4 text-teal-700" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Fiche des Constantes Vitales
                    </h3>
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      (Dernier relevé : {selectedPatient.vitals.recordedAt})
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowVitalsHistory((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                      Historique ({vitalsHistoryList.length})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        editingVitals
                          ? setEditingVitals(false)
                          : handleOpenVitalsEditor(selectedPatient)
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        editingVitals
                          ? 'text-slate-700 bg-slate-200 hover:bg-slate-300'
                          : 'text-white bg-teal-700 hover:bg-teal-800'
                      }`}
                    >
                      {editingVitals ? (
                        <>
                          <X className="w-3.5 h-3.5" />
                          Fermer la fiche
                        </>
                      ) : (
                        <>
                          <ClipboardList className="w-3.5 h-3.5" />
                          Enregistrer des constantes
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {vitalsSavedMessage && (
                  <div className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-teal-700" />
                    <span>{vitalsSavedMessage}</span>
                  </div>
                )}

                {/* Dedicated Vital Signs Recording Form */}
                {editingVitals && (
                  <form
                    onSubmit={handleSaveVitals}
                    className="p-4 bg-teal-50/40 border border-teal-200 rounded-xl space-y-4"
                  >
                    <div className="flex items-center justify-between border-b border-teal-100 pb-2">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">
                          {editingVitalIndex !== null
                            ? 'Modifier le relevé de constantes'
                            : 'Nouveau relevé — Fiche de saisie des constantes'}
                        </h4>
                        <p className="text-[11px] text-slate-600">
                          Patient : {selectedPatient.fullName} ({selectedPatient.id})
                        </p>
                      </div>
                      {draftBmi && (
                        <span className="text-xs font-mono tabular-nums font-semibold text-teal-800 bg-white border border-teal-200 px-2.5 py-1 rounded-md">
                          IMC : {draftBmi} kg/m²
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Date & heure du relevé *
                        </label>
                        <input
                          type="datetime-local"
                          required
                          value={vRecordedAt}
                          onChange={(e) => setVRecordedAt(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Relevé par (Infirmier / Médecin)
                        </label>
                        <input
                          type="text"
                          value={vRecordedBy}
                          onChange={(e) => setVRecordedBy(e.target.value)}
                          placeholder="Nom de l'agent"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Tension artérielle *
                        </label>
                        <input
                          type="text"
                          required
                          value={vBp}
                          onChange={(e) => setVBp(e.target.value)}
                          placeholder="120/80 mmHg"
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Pouls (bpm) *
                        </label>
                        <input
                          type="number"
                          required
                          min={20}
                          max={250}
                          value={vHr}
                          onChange={(e) => setVHr(e.target.value)}
                          placeholder="Ex: 74"
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Température (°C) *
                        </label>
                        <input
                          type="number"
                          required
                          step="0.1"
                          min={30}
                          max={45}
                          value={vTemp}
                          onChange={(e) => setVTemp(e.target.value)}
                          placeholder="Ex: 37.0"
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          SpO2 (%) *
                        </label>
                        <input
                          type="number"
                          required
                          min={50}
                          max={100}
                          value={vSpo2}
                          onChange={(e) => setVSpo2(e.target.value)}
                          placeholder="Ex: 98"
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Fréq. resp. (cpm)
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={80}
                          value={vRespRate}
                          onChange={(e) => setVRespRate(e.target.value)}
                          placeholder="Ex: 16"
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Poids (kg) *
                        </label>
                        <input
                          type="number"
                          required
                          step="0.1"
                          min={0.5}
                          max={350}
                          value={vWeight}
                          onChange={(e) => setVWeight(e.target.value)}
                          placeholder="Ex: 70"
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Taille (cm)
                        </label>
                        <input
                          type="number"
                          min={30}
                          max={250}
                          value={vHeight}
                          onChange={(e) => setVHeight(e.target.value)}
                          placeholder="170"
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Glycémie (g/L)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          max={15}
                          value={vGlucose}
                          onChange={(e) => setVGlucose(e.target.value)}
                          placeholder="0.95"
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Observations / Signes d’accompagnement (optionnel)
                      </label>
                      <input
                        type="text"
                        value={vNotes}
                        onChange={(e) => setVNotes(e.target.value)}
                        placeholder="Ex: Patient calme, à jeun, céphalées légères..."
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVitals(false);
                          setEditingVitalIndex(null);
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md cursor-pointer"
                      >
                        {editingVitalIndex !== null
                          ? 'Enregistrer les modifications'
                          : 'Enregistrer la fiche de constantes'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Latest Vital Signs Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border border-slate-200 rounded-lg bg-slate-50/50">
                  <div className="p-3">
                    <span className="block text-[11px] text-slate-500">
                      Pression Art.
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                      {selectedPatient.vitals.recordedAt === 'Aucun relevé'
                        ? '—'
                        : selectedPatient.vitals.bp}
                    </span>
                  </div>
                  <div className="p-3">
                    <span className="block text-[11px] text-slate-500">
                      Pouls
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                      {selectedPatient.vitals.recordedAt === 'Aucun relevé'
                        ? '—'
                        : `${selectedPatient.vitals.heartRate} bpm`}
                    </span>
                  </div>
                  <div className="p-3">
                    <span className="block text-[11px] text-slate-500">
                      Température
                    </span>
                    <span
                      className={`text-sm font-bold font-mono tabular-nums ${
                        selectedPatient.vitals.temperature >= 38.0
                          ? 'text-red-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {selectedPatient.vitals.recordedAt === 'Aucun relevé'
                        ? '—'
                        : `${selectedPatient.vitals.temperature.toFixed(1)} °C`}
                    </span>
                  </div>
                  <div className="p-3">
                    <span className="block text-[11px] text-slate-500">
                      SpO2
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                      {selectedPatient.vitals.recordedAt === 'Aucun relevé'
                        ? '—'
                        : `${selectedPatient.vitals.spo2} %`}
                    </span>
                  </div>
                  <div className="p-3">
                    <span className="block text-[11px] text-slate-500">
                      Poids {selectedPatient.vitals.height ? '/ Taille' : ''}
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                      {selectedPatient.vitals.recordedAt === 'Aucun relevé'
                        ? '—'
                        : `${selectedPatient.vitals.weight} kg${
                            selectedPatient.vitals.height
                              ? ` · ${selectedPatient.vitals.height}cm`
                              : ''
                          }`}
                    </span>
                  </div>
                  <div className="p-3">
                    <span className="block text-[11px] text-slate-500">
                      {selectedBmi ? 'IMC / Glycémie' : 'Resp. / Glycémie'}
                    </span>
                    <span className="text-xs font-bold font-mono tabular-nums text-slate-900">
                      {selectedBmi
                        ? `${selectedBmi}`
                        : selectedPatient.vitals.respiratoryRate
                        ? `${selectedPatient.vitals.respiratoryRate} cpm`
                        : '—'}
                      {selectedPatient.vitals.bloodGlucose
                        ? ` · ${selectedPatient.vitals.bloodGlucose} g/L`
                        : ''}
                    </span>
                  </div>
                </div>

                {/* Vitals History Table */}
                {showVitalsHistory && (
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-700">
                        Historique des constantes enregistrées
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {vitalsHistoryList.length} relevé(s)
                      </span>
                    </div>
                    {vitalsHistoryList.length === 0 ? (
                      <div className="px-4 py-5 text-center text-xs text-slate-500">
                        Aucun relevé enregistré pour ce patient. Cliquez sur «
                        Enregistrer des constantes » pour créer une fiche.
                      </div>
                    ) : (
                      <div className="overflow-x-auto max-h-56 overflow-y-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-slate-50/70 text-[11px] text-slate-500 sticky top-0">
                            <tr>
                              <th className="py-1.5 px-3 font-medium">
                                Date / Heure
                              </th>
                              <th className="py-1.5 px-2 font-medium">TA</th>
                              <th className="py-1.5 px-2 font-medium">Pouls</th>
                              <th className="py-1.5 px-2 font-medium">Temp.</th>
                              <th className="py-1.5 px-2 font-medium">SpO2</th>
                              <th className="py-1.5 px-2 font-medium">Poids</th>
                              <th className="py-1.5 px-2 font-medium">Agent</th>
                              <th className="py-1.5 px-3 text-right font-medium">
                                Actions
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {vitalsHistoryList.map((entry, idx) => (
                              <tr
                                key={`${entry.recordedAt}-${idx}`}
                                className={
                                  editingVitalIndex === idx
                                    ? 'bg-teal-50/70'
                                    : 'hover:bg-slate-50'
                                }
                              >
                                <td className="py-1.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                  {entry.recordedAt}
                                </td>
                                <td className="py-1.5 px-2 font-mono tabular-nums text-slate-900 whitespace-nowrap">
                                  {entry.bp}
                                </td>
                                <td className="py-1.5 px-2 font-mono tabular-nums text-slate-700">
                                  {entry.heartRate}
                                </td>
                                <td
                                  className={`py-1.5 px-2 font-mono tabular-nums ${
                                    entry.temperature >= 38
                                      ? 'text-red-700 font-semibold'
                                      : 'text-slate-700'
                                  }`}
                                >
                                  {entry.temperature.toFixed(1)}°C
                                </td>
                                <td className="py-1.5 px-2 font-mono tabular-nums text-slate-700">
                                  {entry.spo2}%
                                </td>
                                <td className="py-1.5 px-2 font-mono tabular-nums text-slate-700">
                                  {entry.weight} kg
                                </td>
                                <td className="py-1.5 px-2 text-slate-600 truncate max-w-[120px]">
                                  {entry.recordedBy || '—'}
                                </td>
                                <td className="py-1.5 px-3 text-right whitespace-nowrap">
                                  {pendingDeleteVitalIndex === idx ? (
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDeleteVitalRecord(idx)
                                        }
                                        className="px-2 py-0.5 text-[11px] font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                                      >
                                        Confirmer
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPendingDeleteVitalIndex(null)
                                        }
                                        className="px-2 py-0.5 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                                      >
                                        Annuler
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleEditVitalRecord(entry, idx)
                                        }
                                        title="Modifier ce relevé"
                                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded cursor-pointer"
                                      >
                                        <Edit3 className="w-3 h-3" />
                                        Modifier
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPendingDeleteVitalIndex(idx)
                                        }
                                        title="Supprimer ce relevé"
                                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        Supprimer
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Clinical Profile & Insurance Coverage Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
                <div className="space-y-2 p-3.5 bg-slate-50/70 border border-slate-200 rounded-lg">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <ShieldCheck className="w-4 h-4 text-teal-700" />
                      Couverture Assurance & Tiers Payant
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenChangeInsurance(selectedPatient)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-teal-800 bg-white border border-teal-200 hover:bg-teal-50 rounded-md cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      Changer
                    </button>
                  </div>

                  <p className="text-xs text-slate-700">
                    Organisme :{' '}
                    <strong>{selectedPatient.insuranceProvider}</strong>
                  </p>
                  <p className="text-xs text-slate-600 font-mono tabular-nums">
                    Police N° {selectedPatient.insuranceNumber} · Prise en
                    charge <strong>{selectedPatient.coverageRate}%</strong>
                  </p>
                  <p className="text-xs text-slate-600 pt-1">
                    Contact d’urgence : {selectedPatient.emergencyContactName} (
                    <span className="font-mono">
                      {selectedPatient.emergencyContactPhone}
                    </span>
                    )
                  </p>

                  {selectedPatient.insuranceHistory &&
                    selectedPatient.insuranceHistory.length > 0 && (
                      <div className="pt-2 border-t border-slate-200">
                        <button
                          type="button"
                          onClick={() =>
                            setShowInsuranceHistory((prev) => !prev)
                          }
                          className="text-[11px] font-medium text-teal-700 hover:underline cursor-pointer"
                        >
                          {showInsuranceHistory
                            ? 'Masquer l’historique d’assurance'
                            : `Voir l’historique des changements (${selectedPatient.insuranceHistory.length})`}
                        </button>
                        {showInsuranceHistory && (
                          <div className="mt-2 space-y-1.5 max-h-32 overflow-y-auto">
                            {selectedPatient.insuranceHistory.map(
                              (hist, idx) => (
                                <div
                                  key={`${hist.date}-${idx}`}
                                  className="text-[11px] bg-white border border-slate-200 rounded-md p-2 text-slate-600"
                                >
                                  <div className="flex justify-between gap-2 font-mono text-[10px] text-slate-500">
                                    <span>{hist.date}</span>
                                    <span>{hist.changedBy || '—'}</span>
                                  </div>
                                  <div className="mt-0.5 text-slate-800">
                                    {hist.previousProvider} (
                                    {hist.previousCoverageRate}%) →{' '}
                                    <strong>
                                      {hist.newProvider} (
                                      {hist.newCoverageRate}%)
                                    </strong>
                                  </div>
                                  {hist.reason && (
                                    <div className="italic text-slate-500">
                                      Motif : {hist.reason}
                                    </div>
                                  )}
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    )}
                </div>

                <div className="space-y-2 p-3.5 bg-slate-50/70 border border-slate-200 rounded-lg">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <Activity className="w-4 h-4 text-amber-600" />
                      Allergies & Terrain Médical
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenAllergiesModal(selectedPatient)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-amber-800 bg-white border border-amber-200 hover:bg-amber-50 rounded-md cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      Modifier
                    </button>
                  </div>
                  {(() => {
                    const realAllergies = selectedPatient.allergies.filter(
                      (a) => a.trim() && !isPlaceholderAllergy(a)
                    );
                    const realChronics =
                      selectedPatient.chronicConditions.filter(
                        (c) => c.trim() && !isPlaceholderChronic(c)
                      );
                    return (
                      <>
                        <p className="text-xs text-slate-700">
                          Allergies signalées :{' '}
                          {realAllergies.length > 0 ? (
                            <strong className="text-red-700">
                              {realAllergies.join(' · ')}
                            </strong>
                          ) : (
                            <span className="font-medium text-slate-500">
                              Aucune connue
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-700">
                          Antécédents / Terrain :{' '}
                          {realChronics.length > 0 ? (
                            <span className="font-medium text-slate-900">
                              {realChronics.join(' · ')}
                            </span>
                          ) : (
                            <span className="font-medium text-slate-500">
                              Aucun
                            </span>
                          )}
                        </p>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Clinical Notes & New Observation Form */}
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Historique des Consultations & Notes Cliniques
                </h3>

                <form
                  onSubmit={handleAddClinicalNote}
                  className="space-y-3 bg-slate-50 p-4 rounded-lg border border-slate-200"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-700">
                      Ajouter une observation médicale au dossier
                    </label>
                    <select
                      value={
                        activePractitioners.some((p) => p.name === noteDoctor)
                          ? noteDoctor
                          : activePractitioners[0]?.name || ''
                      }
                      onChange={(e) => setNoteDoctor(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      {activePractitioners.length === 0 ? (
                        <option value="">Aucun docteur actif</option>
                      ) : (
                        activePractitioners.map((prac) => (
                          <option key={prac.id} value={prac.name}>
                            {prac.name} ({prac.specialty})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={noteSummary}
                    onChange={(e) => setNoteSummary(e.target.value)}
                    placeholder="Saisir le compte-rendu de consultation, diagnostic ou conduite à tenir..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                      Consigner au dossier
                    </button>
                  </div>
                </form>

                <div className="divide-y divide-slate-200">
                  {selectedPatient.clinicalNotes.map((note, idx) => (
                    <div key={idx} className="py-3 space-y-1">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-semibold text-slate-800">
                          {note.doctor} · {note.specialty}
                        </span>
                        <span className="font-mono tabular-nums">
                          {note.date}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {note.summary}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Modal: Create New Patient */}
      {showNewPatientModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                Création d’un Nouveau Dossier Patient
              </h2>
              <button
                type="button"
                onClick={() => setShowNewPatientModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePatient} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-600">
                  N° de dossier attribué :{' '}
                  <span className="font-mono font-bold text-slate-900 text-sm ml-1">
                    {nextPatientCounter.nextId}
                  </span>
                </div>
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                    nextPatientCounter.isManual
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-teal-50 text-teal-800 border-teal-200'
                  }`}
                >
                  {nextPatientCounter.isManual
                    ? 'Compteur imposé · Dossier patient'
                    : 'Numérotation automatique'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nom et Prénoms du patient *
                  </label>
                  <input
                    type="text"
                    required
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    placeholder="Ex: Kouamé Aya Sandrine"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Naissance
                    </label>
                    <input
                      type="date"
                      value={newBirthDate}
                      onChange={(e) => setNewBirthDate(e.target.value)}
                      className="w-full px-2 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Sexe
                    </label>
                    <select
                      value={newGender}
                      onChange={(e) =>
                        setNewGender(e.target.value as 'F' | 'M')
                      }
                      className="w-full px-2 py-2 text-xs border border-slate-300 rounded-lg"
                    >
                      <option value="F">Féminin</option>
                      <option value="M">Masculin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Groupe
                    </label>
                    <select
                      value={newBloodGroup}
                      onChange={(e) =>
                        setNewBloodGroup(
                          e.target.value as Patient['bloodGroup']
                        )
                      }
                      className="w-full px-2 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    >
                      {[
                        'O+',
                        'O-',
                        'A+',
                        'A-',
                        'B+',
                        'B-',
                        'AB+',
                        'AB-',
                      ].map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Téléphone mobile
                  </label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+225 07 00 00 00 00"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Adresse de résidence
                  </label>
                  <input
                    type="text"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="Quartier, Commune, Ville"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-700">
                      Assurance / Mutuelle
                    </label>
                    <button
                      type="button"
                      onClick={() => handleOpenInsuranceManager()}
                      className="text-[11px] font-medium text-teal-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Gérer
                    </button>
                  </div>
                  <select
                    value={newInsurance}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewInsurance(val);
                      if (!val) {
                        setNewInsuranceNum('');
                        setNewCoverageRate(0);
                        return;
                      }
                      const found = insuranceProviders.find(
                        (ins) => ins.name === val
                      );
                      if (found) {
                        setNewCoverageRate(found.defaultCoverageRate);
                      }
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="">Aucune assurance (Tarif direct · 0%)</option>
                    {insuranceProviders
                      .filter(
                        (ins) =>
                          !isNoInsuranceProvider(ins) &&
                          (ins.active || ins.name === newInsurance)
                      )
                      .map((ins) => (
                        <option key={ins.id} value={ins.name}>
                          {ins.name} ({ins.defaultCoverageRate}%)
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    N° Police / Matricule
                  </label>
                  <input
                    type="text"
                    disabled={!newInsurance}
                    value={newInsuranceNum}
                    onChange={(e) => setNewInsuranceNum(e.target.value)}
                    placeholder={newInsurance ? 'Ex: MCI-99201' : '—'}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Taux couverture (%)
                  </label>
                  <input
                    type="number"
                    disabled={!newInsurance}
                    min={0}
                    max={100}
                    value={newCoverageRate}
                    onChange={(e) => setNewCoverageRate(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contact d’urgence (Nom & Lien)
                  </label>
                  <input
                    type="text"
                    value={newEmergencyName}
                    onChange={(e) => setNewEmergencyName(e.target.value)}
                    placeholder="Ex: Kouamé Paul (Conjoint)"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Téléphone d’urgence
                  </label>
                  <input
                    type="text"
                    value={newEmergencyPhone}
                    onChange={(e) => setNewEmergencyPhone(e.target.value)}
                    placeholder="+225 05 00 00 00 00"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Allergies connues (séparées par virgule)
                  </label>
                  <input
                    type="text"
                    value={newAllergies}
                    onChange={(e) => setNewAllergies(e.target.value)}
                    placeholder="Ex: Pénicilline, Aspirine"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Antécédents médicaux
                  </label>
                  <input
                    type="text"
                    value={newChronic}
                    onChange={(e) => setNewChronic(e.target.value)}
                    placeholder="Ex: HTA, Asthme"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewPatientModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Créer et ouvrir le dossier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Full Patient Record */}
      {showEditPatientModal && selectedPatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-teal-700" />
                  Modifier le dossier patient
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dossier N°{' '}
                  <span className="font-mono font-semibold text-slate-700">
                    {selectedPatient.id}
                  </span>{' '}
                  (identifiant conservé pour l’historique médical et financier)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditPatientModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedPatient} className="space-y-4">
              {editPatientError && (
                <div className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {editPatientError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nom et Prénoms du patient *
                  </label>
                  <input
                    type="text"
                    required
                    value={editFullName}
                    onChange={(e) => {
                      setEditFullName(e.target.value);
                      if (editPatientError) setEditPatientError('');
                    }}
                    placeholder="Ex: Kouamé Aya Sandrine"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Naissance
                    </label>
                    <input
                      type="date"
                      value={editBirthDate}
                      onChange={(e) => setEditBirthDate(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Statut
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) =>
                        setEditStatus(e.target.value as Patient['status'])
                      }
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Actif">Actif</option>
                      <option value="En consultation">En consultation</option>
                      <option value="Hospitalisé">Hospitalisé</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Sexe
                  </label>
                  <select
                    value={editGender}
                    onChange={(e) =>
                      setEditGender(e.target.value as 'F' | 'M')
                    }
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="F">Féminin</option>
                    <option value="M">Masculin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Groupe sanguin
                  </label>
                  <select
                    value={editBloodGroup}
                    onChange={(e) =>
                      setEditBloodGroup(
                        e.target.value as Patient['bloodGroup']
                      )
                    }
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg font-mono bg-white"
                  >
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map(
                      (bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Téléphone
                  </label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="+225 07 00 00 00 00"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Adresse e-mail
                  </label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="patient@exemple.ci"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Adresse / Quartier
                  </label>
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    placeholder="Ex: Abidjan, Cocody"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contact d’urgence (Nom)
                  </label>
                  <input
                    type="text"
                    value={editEmergencyName}
                    onChange={(e) => setEditEmergencyName(e.target.value)}
                    placeholder="Ex: Kouamé Jean (Époux)"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Téléphone d’urgence
                  </label>
                  <input
                    type="text"
                    value={editEmergencyPhone}
                    onChange={(e) => setEditEmergencyPhone(e.target.value)}
                    placeholder="+225 05 00 00 00 00"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                Pour modifier la couverture assurance (avec historique) ou les
                allergies et le terrain médical, utilisez les boutons dédiés sur
                les cartes correspondantes du dossier.
              </p>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowEditPatientModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Enregistrer les modifications
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Patient Allergies & Medical Background */}
      {showAllergiesModal && selectedPatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-amber-600" />
                  Allergies & Terrain Médical
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedPatient.fullName} ·{' '}
                  <span className="font-mono">{selectedPatient.id}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAllergiesModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAllergiesModal} className="space-y-5">
              {/* Allergies */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-800">
                    Allergies signalées
                  </label>
                  {editAllergies.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setEditAllergies([])}
                      className="text-[11px] text-slate-500 hover:text-rose-700 cursor-pointer"
                    >
                      Tout effacer
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={allergyInput}
                    onChange={(e) => setAllergyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddAllergyTag();
                      }
                    }}
                    placeholder="Ex: Pénicilline, Aspirine (virgule possible)"
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-amber-600"
                  />
                  <button
                    type="button"
                    onClick={handleAddAllergyTag}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter
                  </button>
                </div>
                <div className="min-h-[38px] p-2 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap gap-1.5 items-center">
                  {editAllergies.length === 0 ? (
                    <span className="text-[11px] text-slate-500 italic px-1">
                      Aucune allergie connue (l’enregistrement indiquera « Aucune
                      connue »).
                    </span>
                  ) : (
                    editAllergies.map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md"
                      >
                        {item}
                        <button
                          type="button"
                          onClick={() =>
                            setEditAllergies((prev) =>
                              prev.filter((a) => a !== item)
                            )
                          }
                          className="text-red-500 hover:text-red-800 cursor-pointer"
                          title={`Supprimer ${item}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* Chronic Conditions / Terrain */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-800">
                    Antécédents & Terrain médical
                  </label>
                  {editChronicConditions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setEditChronicConditions([])}
                      className="text-[11px] text-slate-500 hover:text-rose-700 cursor-pointer"
                    >
                      Tout effacer
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={chronicInput}
                    onChange={(e) => setChronicInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddChronicTag();
                      }
                    }}
                    placeholder="Ex: HTA, Diabète type 2, Asthme (virgule possible)"
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                  <button
                    type="button"
                    onClick={handleAddChronicTag}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter
                  </button>
                </div>
                <div className="min-h-[38px] p-2 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap gap-1.5 items-center">
                  {editChronicConditions.length === 0 ? (
                    <span className="text-[11px] text-slate-500 italic px-1">
                      Aucun antécédent enregistré (l’enregistrement indiquera «
                      Aucune »).
                    </span>
                  ) : (
                    editChronicConditions.map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md"
                      >
                        {item}
                        <button
                          type="button"
                          onClick={() =>
                            setEditChronicConditions((prev) =>
                              prev.filter((c) => c !== item)
                            )
                          }
                          className="text-slate-400 hover:text-slate-800 cursor-pointer"
                          title={`Supprimer ${item}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAllergiesModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Change Patient Insurance */}
      {showChangeInsuranceModal && selectedPatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Changer l’assurance du patient
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedPatient.fullName} · Actuelle :{' '}
                  <strong>{selectedPatient.insuranceProvider}</strong> (
                  {selectedPatient.coverageRate}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowChangeInsuranceModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmChangeInsurance} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">
                    Nouvelle assurance / mutuelle *
                  </label>
                  <button
                    type="button"
                    onClick={() => handleOpenInsuranceManager()}
                    className="text-[11px] font-medium text-teal-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Ajouter / modifier
                  </button>
                </div>
                <select
                  value={chgProvider}
                  onChange={(e) => {
                    const val = e.target.value;
                    setChgProvider(val);
                    const found = insuranceProviders.find(
                      (ins) => ins.name === val
                    );
                    if (found) {
                      setChgRate(found.defaultCoverageRate);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {ensureProviderInOptions(chgProvider)
                    .filter((ins) => ins.active || ins.name === chgProvider)
                    .map((ins) => (
                      <option key={ins.id} value={ins.name}>
                        {ins.name} ({ins.defaultCoverageRate}%)
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    N° Police / Matricule
                  </label>
                  <input
                    type="text"
                    value={chgNumber}
                    onChange={(e) => setChgNumber(e.target.value)}
                    placeholder="Ex: ASCOMA-44821"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Taux de couverture (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={chgRate}
                    onChange={(e) => setChgRate(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Motif du changement (optionnel)
                </label>
                <input
                  type="text"
                  value={chgReason}
                  onChange={(e) => setChgReason(e.target.value)}
                  placeholder="Ex: Nouvel employeur, renouvellement de contrat..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowChangeInsuranceModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Enregistrer le changement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Insurance Providers Manager (Add & Edit) */}
      {showInsuranceManager && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Gestion des Assurances & Mutuelles
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ajoutez ou modifiez les organismes proposés dans le menu
                  déroulant du dossier patient.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInsuranceManager(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {insSavedBanner && (
              <div className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-teal-700" />
                <span>{insSavedBanner}</span>
              </div>
            )}

            <form
              onSubmit={handleSaveInsuranceProvider}
              className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">
                  {editingProviderId
                    ? 'Modifier l’assurance sélectionnée'
                    : 'Ajouter une nouvelle assurance'}
                </h3>
                {editingProviderId && (
                  <button
                    type="button"
                    onClick={resetInsuranceForm}
                    className="text-[11px] font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
                  >
                    + Nouvelle assurance
                  </button>
                )}
              </div>

              {insError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded-md">
                  {insError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Nom de l’organisme *
                  </label>
                  <input
                    type="text"
                    required
                    value={insName}
                    onChange={(e) => {
                      setInsName(e.target.value);
                      setInsError('');
                    }}
                    placeholder="Ex: Allianz Santé Côte d’Ivoire"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Code / Sigle
                  </label>
                  <input
                    type="text"
                    value={insCode}
                    onChange={(e) => setInsCode(e.target.value)}
                    placeholder="Ex: ALZ"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Taux par défaut (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={insRate}
                    onChange={(e) => setInsRate(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Téléphone
                  </label>
                  <input
                    type="text"
                    value={insPhone}
                    onChange={(e) => setInsPhone(e.target.value)}
                    placeholder="+225 27 ..."
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={insEmail}
                    onChange={(e) => setInsEmail(e.target.value)}
                    placeholder="pec@assurance.ci"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={insActive}
                    onChange={(e) => setInsActive(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  Proposée dans le menu déroulant (active)
                </label>

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingProviderId ? 'Enregistrer la modification' : 'Ajouter'}
                </button>
              </div>
            </form>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-[11px] text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 font-medium">Assurance</th>
                    <th className="py-2 px-2 font-medium">Code</th>
                    <th className="py-2 px-2 font-medium">Taux</th>
                    <th className="py-2 px-2 font-medium">Statut</th>
                    <th className="py-2 px-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {insuranceProviders.map((ins) => (
                    <tr key={ins.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-medium text-slate-900">
                        {ins.name}
                      </td>
                      <td className="py-2 px-2 font-mono text-slate-600">
                        {ins.code || '—'}
                      </td>
                      <td className="py-2 px-2 font-mono tabular-nums text-slate-700">
                        {ins.defaultCoverageRate}%
                      </td>
                      <td className="py-2 px-2">
                        <span
                          className={`text-[11px] font-medium ${
                            ins.active ? 'text-teal-700' : 'text-slate-400'
                          }`}
                        >
                          {ins.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleOpenInsuranceManager(ins)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          Modifier
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowInsuranceManager(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Patient Medical Record Preview Modal */}
      {showPrintModal && selectedPatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 overflow-y-auto p-4 sm:p-6 print:static print:inset-auto print:overflow-visible print:bg-transparent print:p-0 print:block">
          <div className="max-w-4xl mx-auto space-y-4 print:max-w-none print:space-y-0">
            {/* Non-printable Controls Toolbar */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-3 shadow-lg print:hidden sticky top-0 z-10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Aperçu avant impression — Dossier Patient
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedPatient.fullName} ({selectedPatient.id}) · Mise en
                    page officielle configurée dans Paramètres
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => printDocumentWithLayout(documentHeaderConfig)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Imprimer le dossier
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPrintModal(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Fermer
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-200 text-xs text-slate-700">
                <span className="font-semibold text-slate-500">
                  Sections incluses :
                </span>
                {(
                  [
                    ['insurance', 'Assurance'],
                    ['vitalsLatest', 'Dernières constantes'],
                    ['vitalsHistory', 'Historique constantes'],
                    ['admissions', 'Admissions'],
                    ['notes', 'Observations cliniques'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="inline-flex items-center gap-1.5 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={printSections[key]}
                      onChange={(e) =>
                        setPrintSections((prev) => ({
                          ...prev,
                          [key]: e.target.checked,
                        }))
                      }
                      className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Official Printable Dossier (#printable-document) */}
            <div
              id="printable-document"
              className="bg-white border border-slate-300 rounded-xl p-6 sm:p-8 space-y-6 text-slate-900 shadow-lg print:shadow-none"
            >
              <PrintableDocumentHeader
                config={documentHeaderConfig}
                serviceSubtitle="Dossier Médical Patient — Service Bureau d’entrée & Soins"
                documentTitle={`DOSSIER PATIENT N° ${selectedPatient.id}`}
                documentDateLabel={`Édité le : ${printGeneratedAt}`}
                documentExtraLine={
                  <span>
                    Statut : <strong>{selectedPatient.status}</strong> · Dernière
                    visite : <strong>{selectedPatient.lastVisit}</strong>
                  </span>
                }
              />

              {/* Section 1: Patient Identity & Contacts */}
              <div className="border border-slate-300 rounded-lg overflow-hidden print-avoid-break">
                <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 flex items-center justify-between text-xs">
                  <span className="font-bold uppercase tracking-wider text-slate-800">
                    Identification & Coordonnées du Patient
                  </span>
                  <span className="font-mono text-[11px] text-slate-600">
                    {selectedPatient.barcode || selectedPatient.id}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 text-xs">
                  <div className="col-span-2">
                    <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                      Nom & Prénoms
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {selectedPatient.fullName}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                      Date de naissance & Âge
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {selectedPatient.birthDate}
                      {(() => {
                        const age = formatPatientAge(selectedPatient.birthDate);
                        return age ? (
                          <span className="ml-1.5 font-sans font-semibold text-slate-700">
                            ({age})
                          </span>
                        ) : null;
                      })()}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                      Sexe / Groupe sanguin
                    </span>
                    <span className="font-semibold text-slate-900">
                      {selectedPatient.gender === 'F' ? 'Féminin' : 'Masculin'} ·{' '}
                      <span className="font-mono text-rose-700">
                        {selectedPatient.bloodGroup}
                      </span>
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                      Téléphone
                    </span>
                    <span className="font-mono text-slate-800 tabular-nums">
                      {selectedPatient.phone}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                      Email
                    </span>
                    <span className="text-slate-800 break-all">
                      {selectedPatient.email || '—'}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                      Adresse / Domicile
                    </span>
                    <span className="text-slate-800">
                      {selectedPatient.address || '—'}
                    </span>
                  </div>
                  <div className="col-span-2 sm:col-span-4 pt-2 border-t border-slate-200 flex flex-wrap gap-x-6 gap-y-1">
                    <span>
                      <strong className="text-slate-600">
                        Contact d’urgence :
                      </strong>{' '}
                      {selectedPatient.emergencyContactName || '—'}
                    </span>
                    <span>
                      <strong className="text-slate-600">Tél. urgence :</strong>{' '}
                      <span className="font-mono tabular-nums">
                        {selectedPatient.emergencyContactPhone || '—'}
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 2: Medical Alerts & History */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print-avoid-break">
                <div className="border border-rose-200 bg-rose-50/40 rounded-lg p-3.5 text-xs">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-800 mb-1">
                    Allergies connues / Alertes
                  </span>
                  <p className="text-slate-900 font-medium">
                    {selectedPatient.allergies.length > 0
                      ? selectedPatient.allergies.join(', ')
                      : 'Aucune connue'}
                  </p>
                </div>
                <div className="border border-slate-300 bg-slate-50/60 rounded-lg p-3.5 text-xs">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Antécédents & Pathologies chroniques
                  </span>
                  <p className="text-slate-900 font-medium">
                    {selectedPatient.chronicConditions.length > 0
                      ? selectedPatient.chronicConditions.join(', ')
                      : 'Aucun'}
                  </p>
                </div>
              </div>

              {/* Section 3: Insurance Coverage */}
              {printSections.insurance && (
                <div className="border border-slate-300 rounded-lg overflow-hidden print-avoid-break">
                  <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 text-xs font-bold uppercase tracking-wider text-slate-800">
                    Couverture Assurance & Tiers Payant
                  </div>
                  <div className="p-4 space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                          Organisme assureur
                        </span>
                        <span className="font-semibold text-slate-900">
                          {selectedPatient.insuranceProvider}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                          N° Police / Assuré
                        </span>
                        <span className="font-mono text-slate-800">
                          {selectedPatient.insuranceNumber || 'N/A'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                          Taux de prise en charge
                        </span>
                        <span className="font-mono font-bold text-teal-800 tabular-nums">
                          {selectedPatient.coverageRate}%
                        </span>
                      </div>
                    </div>

                    {Array.isArray(selectedPatient.insuranceHistory) &&
                      selectedPatient.insuranceHistory.length > 0 && (
                        <div className="pt-2 border-t border-slate-200">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                            Historique des changements d’assurance
                          </span>
                          <table className="w-full text-left border-collapse text-[11px]">
                            <thead>
                              <tr className="border-b border-slate-200 text-slate-600">
                                <th className="py-1 pr-2">Date</th>
                                <th className="py-1 px-2">Ancienne</th>
                                <th className="py-1 px-2">Nouvelle</th>
                                <th className="py-1 pl-2">Motif</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {selectedPatient.insuranceHistory.map(
                                (item, idx) => (
                                  <tr key={idx}>
                                    <td className="py-1 pr-2 font-mono whitespace-nowrap">
                                      {item.date}
                                    </td>
                                    <td className="py-1 px-2">
                                      {item.previousProvider} (
                                      {item.previousCoverageRate}%)
                                    </td>
                                    <td className="py-1 px-2 font-medium">
                                      {item.newProvider} (
                                      {item.newCoverageRate}%)
                                    </td>
                                    <td className="py-1 pl-2 text-slate-600">
                                      {item.reason || '—'}
                                    </td>
                                  </tr>
                                )
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}
                  </div>
                </div>
              )}

              {/* Section 4: Latest Vital Signs */}
              {printSections.vitalsLatest && (
                <div className="border border-slate-300 rounded-lg overflow-hidden print-avoid-break">
                  <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold uppercase tracking-wider text-slate-800">
                      Dernières Constantes Vitales
                    </span>
                    <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                      Relevé du {selectedPatient.vitals.recordedAt}
                      {selectedPatient.vitals.recordedBy
                        ? ` · Par ${selectedPatient.vitals.recordedBy}`
                        : ''}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 text-xs font-mono tabular-nums">
                    <div className="p-3">
                      <span className="block font-sans text-[10px] uppercase text-slate-500">
                        Tension (TA)
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {selectedPatient.vitals.recordedAt === 'Aucun relevé'
                          ? '—'
                          : selectedPatient.vitals.bp}
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="block font-sans text-[10px] uppercase text-slate-500">
                        Fréq. cardiaque
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {selectedPatient.vitals.recordedAt === 'Aucun relevé'
                          ? '—'
                          : `${selectedPatient.vitals.heartRate} bpm`}
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="block font-sans text-[10px] uppercase text-slate-500">
                        Température / SpO₂
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {selectedPatient.vitals.recordedAt === 'Aucun relevé'
                          ? '—'
                          : `${selectedPatient.vitals.temperature} °C · ${selectedPatient.vitals.spo2}%`}
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="block font-sans text-[10px] uppercase text-slate-500">
                        Poids / Taille / IMC
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {selectedPatient.vitals.recordedAt === 'Aucun relevé'
                          ? '—'
                          : `${selectedPatient.vitals.weight} kg${
                              selectedPatient.vitals.height
                                ? ` · ${selectedPatient.vitals.height} cm`
                                : ''
                            }${selectedBmi ? ` (${selectedBmi})` : ''}`}
                      </span>
                    </div>
                  </div>
                  {(selectedPatient.vitals.respiratoryRate ||
                    selectedPatient.vitals.bloodGlucose ||
                    selectedPatient.vitals.notes) && (
                    <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-700 flex flex-wrap gap-x-5 gap-y-1">
                      {selectedPatient.vitals.respiratoryRate ? (
                        <span>
                          FR :{' '}
                          <strong className="font-mono">
                            {selectedPatient.vitals.respiratoryRate} cpm
                          </strong>
                        </span>
                      ) : null}
                      {selectedPatient.vitals.bloodGlucose ? (
                        <span>
                          Glycémie :{' '}
                          <strong className="font-mono">
                            {selectedPatient.vitals.bloodGlucose} g/L
                          </strong>
                        </span>
                      ) : null}
                      {selectedPatient.vitals.notes ? (
                        <span>Note : {selectedPatient.vitals.notes}</span>
                      ) : null}
                    </div>
                  )}
                </div>
              )}

              {/* Section 5: Vitals History Table */}
              {printSections.vitalsHistory && vitalsHistoryList.length > 0 && (
                <div className="border border-slate-300 rounded-lg overflow-hidden">
                  <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 text-xs font-bold uppercase tracking-wider text-slate-800">
                    Historique des Constantes Enregistrées (
                    {vitalsHistoryList.length})
                  </div>
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                        <th className="py-1.5 px-3">Date & Heure</th>
                        <th className="py-1.5 px-2">TA</th>
                        <th className="py-1.5 px-2">FC</th>
                        <th className="py-1.5 px-2">Temp.</th>
                        <th className="py-1.5 px-2">SpO₂</th>
                        <th className="py-1.5 px-2">Poids</th>
                        <th className="py-1.5 px-2">FR / Glyc.</th>
                        <th className="py-1.5 px-3">Agent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                      {vitalsHistoryList.map((v, idx) => (
                        <tr key={idx}>
                          <td className="py-1.5 px-3 whitespace-nowrap">
                            {v.recordedAt}
                          </td>
                          <td className="py-1.5 px-2">{v.bp}</td>
                          <td className="py-1.5 px-2">{v.heartRate}</td>
                          <td className="py-1.5 px-2">{v.temperature}°C</td>
                          <td className="py-1.5 px-2">{v.spo2}%</td>
                          <td className="py-1.5 px-2">{v.weight} kg</td>
                          <td className="py-1.5 px-2 font-sans">
                            {[
                              v.respiratoryRate
                                ? `${v.respiratoryRate} cpm`
                                : null,
                              v.bloodGlucose ? `${v.bloodGlucose} g/L` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </td>
                          <td className="py-1.5 px-3 font-sans">
                            {v.recordedBy || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Section 6: Admissions / Hospitalizations */}
              {printSections.admissions && (
                <div className="border border-slate-300 rounded-lg overflow-hidden">
                  <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 text-xs font-bold uppercase tracking-wider text-slate-800">
                    Historique des Admissions & Hospitalisations (
                    {selectedPatientAdmissions.length})
                  </div>
                  {selectedPatientAdmissions.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-500">
                      Aucune admission enregistrée pour ce patient.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                          <th className="py-1.5 px-3">N° Admission</th>
                          <th className="py-1.5 px-2">Service(s) & Lit</th>
                          <th className="py-1.5 px-2">Entrée</th>
                          <th className="py-1.5 px-2">Sortie</th>
                          <th className="py-1.5 px-2">Praticien</th>
                          <th className="py-1.5 px-3">Statut</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {selectedPatientAdmissions.map((adm) => {
                          const stays =
                            adm.serviceStays && adm.serviceStays.length > 0
                              ? adm.serviceStays
                              : null;
                          return (
                            <tr key={adm.id}>
                              <td className="py-1.5 px-3 font-mono font-semibold whitespace-nowrap">
                                {adm.id}
                              </td>
                              <td className="py-1.5 px-2">
                                {stays
                                  ? stays
                                      .map((s) => `${s.department} (${s.roomBed})`)
                                      .join(' → ')
                                  : `${adm.department} (${adm.roomBed})`}
                              </td>
                              <td className="py-1.5 px-2 font-mono whitespace-nowrap">
                                {adm.admissionDate} {adm.admissionTime}
                              </td>
                              <td className="py-1.5 px-2 font-mono whitespace-nowrap">
                                {adm.dischargeDate || 'En cours'}
                              </td>
                              <td className="py-1.5 px-2">
                                {adm.attendingDoctor || '—'}
                              </td>
                              <td className="py-1.5 px-3 font-semibold whitespace-nowrap">
                                {adm.status}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Section 7: Clinical Notes */}
              {printSections.notes && (
                <div className="border border-slate-300 rounded-lg overflow-hidden">
                  <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 text-xs font-bold uppercase tracking-wider text-slate-800">
                    Observations Cliniques & Comptes Rendus (
                    {selectedPatient.clinicalNotes.length})
                  </div>
                  {selectedPatient.clinicalNotes.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-500">
                      Aucune observation clinique enregistrée.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 text-xs">
                      {selectedPatient.clinicalNotes.map((note, idx) => (
                        <div key={idx} className="p-3.5 space-y-1 print-avoid-break">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-slate-900">
                              {note.doctor}{' '}
                              <span className="font-normal text-slate-500">
                                · {note.specialty}
                              </span>
                            </span>
                            <span className="font-mono text-slate-500 tabular-nums">
                              {note.date}
                            </span>
                          </div>
                          <p className="text-slate-800 leading-relaxed">
                            {note.summary}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Official Legal Footer & Physician Signature Block */}
              <div className="pt-4 border-t border-slate-300 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-[11px] print-avoid-break">
                <div className="space-y-1 max-w-md text-slate-600">
                  <p>
                    Document édité par <strong>{activeUserName}</strong> le{' '}
                    <span className="font-mono">{printGeneratedAt}</span>.
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {documentHeaderConfig.footerLegalNote ||
                      'Document médical confidentiel — Usage strictement réservé au personnel soignant habilité.'}
                  </p>
                </div>
                <div className="border border-slate-300 rounded px-6 py-4 text-center min-w-[200px]">
                  <span className="block font-semibold text-slate-800 text-[11px]">
                    Signature & Cachet du Médecin
                  </span>
                  <span className="block h-10" />
                  <span className="text-[10px] text-slate-400 font-mono">
                    {documentHeaderConfig.facilityName}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Impose Patient Dossier Counter */}
      {showCounterModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Hash className="w-4 h-4 text-teal-700" />
                  Compteur des dossiers patients
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Imposez le prochain numéro attribué automatiquement lors de la
                  création d’un nouveau dossier patient.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCounterModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCounterConfig} className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Préfixe
                  </label>
                  <input
                    type="text"
                    value={counterPrefix}
                    onChange={(e) =>
                      setCounterPrefix(
                        e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, '')
                          .slice(0, 8)
                      )
                    }
                    placeholder="PAT"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Année
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={counterYear}
                    onChange={(e) =>
                      setCounterYear(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="2026"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Chiffres (padding)
                  </label>
                  <select
                    value={counterPadLength}
                    onChange={(e) => setCounterPadLength(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="3">3 (001)</option>
                    <option value="4">4 (0001)</option>
                    <option value="5">5 (00001)</option>
                    <option value="6">6 (000001)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Prochain numéro à imposer *
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={counterNextNum}
                  onChange={(e) => {
                    setCounterNextNum(e.target.value);
                    setCounterError(null);
                  }}
                  placeholder={`Ex: ${maxExistingForDraft + 1}`}
                  className="w-full px-3 py-2.5 text-sm font-mono font-semibold border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Plus grand numéro existant pour {draftCounterConfig.prefix}-
                  {draftCounterConfig.year} :{' '}
                  <span className="font-mono font-semibold text-slate-700">
                    {maxExistingForDraft}
                  </span>
                  . Le compteur s’incrémente ensuite automatiquement à chaque
                  nouveau dossier.
                </p>
              </div>

              <div className="p-3.5 rounded-lg border bg-slate-50 border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-600">
                    Prochain N° dossier attribué
                  </span>
                  <span className="text-base font-mono font-bold text-teal-800">
                    {draftCounterPreview.nextId}
                  </span>
                </div>
                {draftCounterPreview.hasCollision && (
                  <div className="flex items-start gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      Le numéro{' '}
                      <strong className="font-mono">
                        {draftCounterPreview.requestedId}
                      </strong>{' '}
                      est déjà attribué à un patient existant. Pour éviter tout
                      doublon, le prochain dossier recevra automatiquement{' '}
                      <strong className="font-mono">
                        {draftCounterPreview.nextId}
                      </strong>
                      .
                    </span>
                  </div>
                )}
              </div>

              {counterError && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {counterError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleResetCounterAuto}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Mode automatique
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCounterModal(false)}
                    className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                  >
                    Imposer ce numéro
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
