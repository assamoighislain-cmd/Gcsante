import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  ChevronDown,
  FilePlus,
  Hash,
  Plus,
  Printer,
  Receipt as ReceiptIcon,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActiveUserProfile,
  BureauEntreeSubTab,
  DocumentHeaderConfig,
  Invoice,
  InvoiceItem,
  Patient,
  PatientCounterConfig,
  Practitioner,
  Receipt,
} from '../types/gcsante';
import { formatCFA, MEDICAL_CATALOG_ACTS } from '../data/initialData';
import {
  computeMaxExistingPatientNumber,
  DEFAULT_PATIENT_COUNTER_CONFIG,
  resolveNextPatientId,
  sanitizePatientCounterConfig,
} from '../utils/patientCounter';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';

interface BillingCashierModuleProps {
  activeSubTab: BureauEntreeSubTab;
  activeUser: ActiveUserProfile;
  invoices: Invoice[];
  receipts: Receipt[];
  patients: Patient[];
  practitioners: Practitioner[];
  documentHeaderConfig: DocumentHeaderConfig;
  patientCounterConfig?: PatientCounterConfig;
  onUpdatePatientCounterConfig?: (config: PatientCounterConfig) => void;
  preselectedPatientId?: string | null;
  onClearPreselectedPatient?: () => void;
  onCreateInvoice: (invoice: Invoice) => void;
  onProcessPayment: (invoiceId: string, receipt: Receipt) => void;
}

export const BillingCashierModule: React.FC<BillingCashierModuleProps> = ({
  activeSubTab,
  activeUser,
  invoices,
  receipts,
  patients,
  practitioners,
  documentHeaderConfig,
  patientCounterConfig = DEFAULT_PATIENT_COUNTER_CONFIG,
  onUpdatePatientCounterConfig,
  preselectedPatientId,
  onClearPreselectedPatient,
  onCreateInvoice,
  onProcessPayment,
}) => {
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

  const resolvedCounter = useMemo(
    () => resolveNextPatientId(patients, patientCounterConfig),
    [patients, patientCounterConfig]
  );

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
        : String(resolvedCounter.nextNumber)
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
  const activePractitioners = practitioners.filter((p) => p.active !== false);

  // New invoice builder state (Service Facturation - Bureau d'entrée)
  const formatPatientDisplay = (p: Patient) => `${p.fullName} (${p.id})`;
  const [invPatientId, setInvPatientId] = useState<string>(patients[0]?.id || '');
  const [patientSearchInput, setPatientSearchInput] = useState<string>(() =>
    patients[0] ? formatPatientDisplay(patients[0]) : ''
  );
  const [patientDropdownOpen, setPatientDropdownOpen] = useState<boolean>(false);
  const [patientActiveIndex, setPatientActiveIndex] = useState<number>(0);
  const patientBoxRef = useRef<HTMLDivElement>(null);
  const patientInputRef = useRef<HTMLInputElement>(null);
  const invoiceFormRef = useRef<HTMLDivElement>(null);

  const [invDoctor, setInvDoctor] = useState<string>('');
  const [selectedActCode, setSelectedActCode] = useState<string>(
    MEDICAL_CATALOG_ACTS[0].code
  );
  const [actSearchInput, setActSearchInput] = useState<string>(
    `[${MEDICAL_CATALOG_ACTS[0].code}] ${MEDICAL_CATALOG_ACTS[0].label}`
  );
  const [actDropdownOpen, setActDropdownOpen] = useState<boolean>(false);
  const [actActiveIndex, setActActiveIndex] = useState<number>(0);
  const actBoxRef = useRef<HTMLDivElement>(null);
  const actInputRef = useRef<HTMLInputElement>(null);
  const [actQuantity, setActQuantity] = useState<number>(1);
  const [draftItems, setDraftItems] = useState<InvoiceItem[]>([
    {
      code: MEDICAL_CATALOG_ACTS[0].code,
      label: MEDICAL_CATALOG_ACTS[0].label,
      category: MEDICAL_CATALOG_ACTS[0].category,
      quantity: 1,
      unitPrice: MEDICAL_CATALOG_ACTS[0].defaultPrice,
    },
  ]);
  const [billingNotice, setBillingNotice] = useState<string | null>(null);

  // Cashier desk state (Service Caisse - Bureau d'entrée)
  const [cashierSearchQuery, setCashierSearchQuery] = useState<string>('');
  const pendingInvoices = invoices.filter((i) => i.status === 'En attente caisse');
  const filteredPendingInvoices = pendingInvoices.filter((inv) => {
    const q = cashierSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      inv.id.toLowerCase().includes(q) ||
      inv.patientName.toLowerCase().includes(q) ||
      inv.patientId.toLowerCase().includes(q)
    );
  });
  const [selectedPendingId, setSelectedPendingId] = useState<string>(
    pendingInvoices[0]?.id || ''
  );
  const [paymentMethod, setPaymentMethod] =
    useState<Receipt['paymentMethod']>('Espèces');
  const [amountReceived, setAmountReceived] = useState<number>(
    pendingInvoices[0]?.patientPayable || 0
  );
  const cashierName = `${activeUser.fullName} (${activeUser.counterLabel})`;

  // Selected Receipt for preview & print
  const [selectedReceiptId, setSelectedReceiptId] = useState<string>(
    receipts[0]?.id || ''
  );

  useEffect(() => {
    if (preselectedPatientId) {
      if (activeSubTab === 'caisse') {
        setCashierSearchQuery(preselectedPatientId);
      } else {
        setInvPatientId(preselectedPatientId);
        const found = patients.find((p) => p.id === preselectedPatientId);
        if (found) {
          setPatientSearchInput(`${found.fullName} (${found.id})`);
        }
      }
      if (onClearPreselectedPatient) {
        onClearPreselectedPatient();
      }
    }
  }, [preselectedPatientId, activeSubTab, onClearPreselectedPatient, patients]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        actBoxRef.current &&
        !actBoxRef.current.contains(event.target as Node)
      ) {
        setActDropdownOpen(false);
      }
      if (
        patientBoxRef.current &&
        !patientBoxRef.current.contains(event.target as Node)
      ) {
        setPatientDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredPatients = useMemo(() => {
    const q = patientSearchInput.trim().toLowerCase();
    const selectedPat = patients.find((p) => p.id === invPatientId);
    const selectedDisplay = selectedPat
      ? `${selectedPat.fullName} (${selectedPat.id})`.toLowerCase()
      : '';
    if (!q || q === selectedDisplay) return patients;
    return patients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q) ||
        (p.insuranceProvider || '').toLowerCase().includes(q) ||
        (p.insuranceNumber || '').toLowerCase().includes(q)
    );
  }, [patientSearchInput, patients, invPatientId]);

  const handleSelectPatient = (patient: Patient) => {
    setInvPatientId(patient.id);
    setPatientSearchInput(formatPatientDisplay(patient));
    setPatientDropdownOpen(false);
    setPatientActiveIndex(0);
  };

  const handlePatientInputKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (!patientDropdownOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setPatientDropdownOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setPatientActiveIndex((prev) =>
        filteredPatients.length === 0 ? 0 : (prev + 1) % filteredPatients.length
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setPatientActiveIndex((prev) =>
        filteredPatients.length === 0
          ? 0
          : (prev - 1 + filteredPatients.length) % filteredPatients.length
      );
    } else if (e.key === 'Enter' && patientDropdownOpen) {
      const target = filteredPatients[patientActiveIndex];
      if (target) {
        e.preventDefault();
        handleSelectPatient(target);
      }
    } else if (e.key === 'Escape') {
      setPatientDropdownOpen(false);
    }
  };

  const resetInvoiceFields = () => {
    setInvPatientId('');
    setPatientSearchInput('');
    setPatientDropdownOpen(false);
    setPatientActiveIndex(0);
    setInvDoctor('');
    setDraftItems([]);
    setSelectedActCode('');
    setActSearchInput('');
    setActQuantity(1);
    setActDropdownOpen(false);
    setActActiveIndex(0);
  };

  const handleStartNewInvoice = () => {
    resetInvoiceFields();
    setBillingNotice(null);
    invoiceFormRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
    window.setTimeout(() => {
      patientInputRef.current?.focus();
    }, 120);
  };

  const filteredCatalogActs = useMemo(() => {
    const q = actSearchInput.trim().toLowerCase();
    const selectedAct = MEDICAL_CATALOG_ACTS.find(
      (a) => a.code === selectedActCode
    );
    const selectedDisplay = selectedAct
      ? `[${selectedAct.code}] ${selectedAct.label}`.toLowerCase()
      : '';
    if (!q || q === selectedDisplay) return MEDICAL_CATALOG_ACTS;
    return MEDICAL_CATALOG_ACTS.filter(
      (act) =>
        act.code.toLowerCase().includes(q) ||
        act.label.toLowerCase().includes(q) ||
        act.category.toLowerCase().includes(q) ||
        String(act.defaultPrice).includes(q)
    );
  }, [actSearchInput, selectedActCode]);

  const handleSelectCatalogAct = (act: (typeof MEDICAL_CATALOG_ACTS)[number]) => {
    setSelectedActCode(act.code);
    setActSearchInput(`[${act.code}] ${act.label}`);
    setActDropdownOpen(false);
    setActActiveIndex(0);
  };

  const handleActInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!actDropdownOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setActDropdownOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActActiveIndex((prev) =>
        filteredCatalogActs.length === 0
          ? 0
          : (prev + 1) % filteredCatalogActs.length
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActActiveIndex((prev) =>
        filteredCatalogActs.length === 0
          ? 0
          : (prev - 1 + filteredCatalogActs.length) % filteredCatalogActs.length
      );
    } else if (e.key === 'Enter' && actDropdownOpen) {
      const target = filteredCatalogActs[actActiveIndex];
      if (target) {
        e.preventDefault();
        handleSelectCatalogAct(target);
      }
    } else if (e.key === 'Escape') {
      setActDropdownOpen(false);
    }
  };

  const activePendingInvoice =
    pendingInvoices.find((i) => i.id === selectedPendingId) ||
    pendingInvoices[0] ||
    null;

  useEffect(() => {
    if (activePendingInvoice) {
      setSelectedPendingId(activePendingInvoice.id);
      setAmountReceived(activePendingInvoice.patientPayable);
    }
  }, [activePendingInvoice?.id]);

  const selectedPatientForBilling =
    patients.find((p) => p.id === invPatientId) || null;

  const draftSubtotal = draftItems.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );
  const draftTotalUnits = draftItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  );
  const coverageRate = selectedPatientForBilling?.coverageRate || 0;
  const draftInsuranceAmount = Math.round((draftSubtotal * coverageRate) / 100);
  const draftPatientPayable = draftSubtotal - draftInsuranceAmount;

  const handleAddActToDraft = () => {
    const act = MEDICAL_CATALOG_ACTS.find((a) => a.code === selectedActCode);
    if (!act) return;
    const qty = Math.max(1, Math.min(99, Math.floor(Number(actQuantity) || 1)));
    setDraftItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.code === act.code);
      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + qty,
        };
        return updated;
      }
      return [
        ...prev,
        {
          code: act.code,
          label: act.label,
          category: act.category,
          quantity: qty,
          unitPrice: act.defaultPrice,
        },
      ];
    });
    setSelectedActCode('');
    setActSearchInput('');
    setActQuantity(1);
    setActActiveIndex(0);
    setActDropdownOpen(true);
    window.setTimeout(() => {
      actInputRef.current?.focus();
    }, 0);
  };

  const handleUpdateDraftItemQuantity = (code: string, rawQty: number) => {
    const nextQty = Math.max(1, Math.min(99, Math.floor(Number(rawQty) || 1)));
    setDraftItems((prev) =>
      prev.map((item) =>
        item.code === code ? { ...item, quantity: nextQty } : item
      )
    );
  };

  const handleRemoveDraftItem = (code: string) => {
    setDraftItems((prev) => prev.filter((i) => i.code !== code));
  };

  const handleEmitInvoiceToCashier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientForBilling || draftItems.length === 0) return;

    const nextNum = 3093 + invoices.length;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const newInvoice: Invoice = {
      id: `FAC-2026-${nextNum}`,
      patientId: selectedPatientForBilling.id,
      patientName: selectedPatientForBilling.fullName,
      doctorName: invDoctor,
      createdAt: nowStr,
      items: draftItems,
      subtotal: draftSubtotal,
      insuranceCoverageRate: coverageRate,
      insuranceAmount: draftInsuranceAmount,
      patientPayable: draftPatientPayable,
      status: 'En attente caisse',
    };

    onCreateInvoice(newInvoice);
    setSelectedPendingId(newInvoice.id);
    setAmountReceived(newInvoice.patientPayable);
    resetInvoiceFields();
    setBillingNotice(
      `Facture N° ${newInvoice.id} (${newInvoice.patientName} — Net à payer : ${formatCFA(
        newInvoice.patientPayable
      )}) émise et transmise au Service Caisse du Bureau d’entrée.`
    );
    window.setTimeout(() => {
      patientInputRef.current?.focus();
    }, 0);
  };

  const handleSettleInvoiceAndGenerateReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePendingInvoice) return;

    const effectiveReceived = Math.max(
      amountReceived,
      activePendingInvoice.patientPayable
    );
    const changeReturned = Math.max(
      0,
      effectiveReceived - activePendingInvoice.patientPayable
    );

    const nextRecNum = 9902 + receipts.length;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const methodPrefix =
      paymentMethod === 'Espèces'
        ? 'ESP'
        : paymentMethod === 'Mobile Money'
        ? 'MMO'
        : paymentMethod === 'Carte Bancaire'
        ? 'TPE'
        : 'VIR';

    const newReceipt: Receipt = {
      id: `REC-2026-${nextRecNum}`,
      invoiceId: activePendingInvoice.id,
      patientId: activePendingInvoice.patientId,
      patientName: activePendingInvoice.patientName,
      paidAt: nowStr,
      paymentMethod,
      amountDue: activePendingInvoice.patientPayable,
      amountReceived: effectiveReceived,
      changeReturned,
      cashierName,
      referenceCode: `${methodPrefix}-20261103-${nextRecNum}`,
      itemsSummary:
        activePendingInvoice.items.map((i) => `${i.label} (x${i.quantity})`).join(', ') +
        (activePendingInvoice.insuranceCoverageRate > 0
          ? ` — Couverture assurance ${activePendingInvoice.insuranceCoverageRate}% déduite`
          : ' — Tarif plein'),
    };

    onProcessPayment(activePendingInvoice.id, newReceipt);
    setSelectedReceiptId(newReceipt.id);
  };

  const selectedReceipt =
    receipts.find((r) => r.id === selectedReceiptId) || receipts[0] || null;

  return (
    <div className="space-y-6">
      {/* Contextual Header per Bureau d'entrée Service (Strict Separation) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          {activeSubTab === 'facturation' ? (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Bureau d’entrée · Service Facturation des Actes Médicaux
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Facturation des Actes Médicaux aux Patients
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Émission des factures de consultations, examens et hospitalisations, puis transmission au Service Caisse du Bureau d’entrée.
              </p>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Bureau d’entrée · Service Caisse (Guichet d’Encaissement Exclusif)
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Caisse Bureau d’entrée — Règlement des Factures & Reçus
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Guichet strictement dédié au règlement des factures d’actes transmises par le Service Facturation et à l’édition des reçus officiels (aucune création de facture en caisse).
              </p>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onUpdatePatientCounterConfig && (
            <button
              type="button"
              onClick={handleOpenCounterModal}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                resolvedCounter.isManual
                  ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
              title="Configurer ou imposer le prochain numéro de dossier patient"
            >
              <Hash className="w-3.5 h-3.5 shrink-0" />
              <span>Compteur dossier :</span>
              <span className="font-mono">{resolvedCounter.nextId}</span>
            </button>
          )}
          {activeSubTab === 'facturation' && (
            <button
              type="button"
              onClick={handleStartNewInvoice}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Créer une nouvelle facture
            </button>
          )}
          <div className="px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-700 font-medium whitespace-nowrap shrink-0">
            {activeSubTab === 'facturation'
              ? `Agent Facturation · ${activeUser.fullName}`
              : `Poste Encaissement seul · ${pendingInvoices.length} facture(s) en attente`}
          </div>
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

      {/* SERVICE 1 : FACTURATION BUREAU D'ENTRÉE */}
      {activeSubTab === 'facturation' && (
        <div className="space-y-6">
          {billingNotice && (
            <div className="px-4 py-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-4 text-xs text-teal-950">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-medium">{billingNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setBillingNotice(null)}
                className="text-teal-800 hover:text-teal-950 font-semibold shrink-0 cursor-pointer"
              >
                Fermer
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div
            ref={invoiceFormRef}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5 min-w-0 scroll-mt-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                1. Sélection du Patient & Ajout des Actes Médicaux
              </h2>
              <span className="text-[11px] font-medium text-slate-500">
                {draftItems.length === 0
                  ? 'Nouvelle facture vierge'
                  : `${draftItems.length} acte(s) facturé(s)`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
              {/* Searchable Patient Combobox */}
              <div ref={patientBoxRef} className="relative min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Patient bénéficiaire *
                </label>
                <div className="relative w-full min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={patientInputRef}
                    type="text"
                    value={patientSearchInput}
                    onFocus={() => {
                      setPatientDropdownOpen(true);
                      setPatientActiveIndex(0);
                    }}
                    onChange={(e) => {
                      setPatientSearchInput(e.target.value);
                      if (invPatientId) setInvPatientId('');
                      setPatientDropdownOpen(true);
                      setPatientActiveIndex(0);
                    }}
                    onKeyDown={handlePatientInputKeyDown}
                    placeholder="Rechercher par nom, N° dossier, tél..."
                    className="w-full min-w-0 pl-9 pr-14 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 truncate"
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                    {patientSearchInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setPatientSearchInput('');
                          setInvPatientId('');
                          setPatientDropdownOpen(true);
                          setPatientActiveIndex(0);
                          patientInputRef.current?.focus();
                        }}
                        title="Effacer la recherche patient"
                        className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPatientDropdownOpen((open) => !open)}
                      title="Ouvrir la liste des patients"
                      className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          patientDropdownOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {patientDropdownOpen && (
                  <div className="absolute z-40 left-0 right-0 mt-1.5 bg-white border border-slate-300 rounded-lg shadow-lg max-h-64 overflow-y-auto divide-y divide-slate-100">
                    {filteredPatients.length === 0 ? (
                      <div className="px-3.5 py-4 text-xs text-slate-500 text-center">
                        Aucun patient trouvé pour « {patientSearchInput} ».
                      </div>
                    ) : (
                      filteredPatients.map((p, idx) => {
                        const isSelected = p.id === invPatientId;
                        const isHighlighted = idx === patientActiveIndex;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onMouseEnter={() => setPatientActiveIndex(idx)}
                            onClick={() => handleSelectPatient(p)}
                            className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                              isHighlighted
                                ? 'bg-teal-50 text-teal-950'
                                : isSelected
                                ? 'bg-slate-50 text-slate-900'
                                : 'hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold truncate">
                                {p.fullName}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                <span className="font-mono">{p.id}</span>
                                {p.phone ? ` · ${p.phone}` : ''}
                                {p.insuranceProvider
                                  ? ` · ${p.insuranceProvider}`
                                  : ''}
                              </div>
                            </div>
                            <span className="font-mono text-[11px] font-semibold text-teal-700 whitespace-nowrap shrink-0 tabular-nums">
                              {p.coverageRate}%
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Praticien prescripteur / réalisateur{' '}
                  <span className="text-slate-400 font-normal">(optionnel)</span>
                </label>
                <select
                  value={invDoctor}
                  onChange={(e) => setInvDoctor(e.target.value)}
                  className="w-full min-w-0 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">Aucun praticien (Non spécifié)</option>
                  {activePractitioners.map((prac) => (
                    <option key={prac.id} value={prac.name}>
                      {prac.name} ({prac.specialty})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Medical Catalog Searchable Dropdown Selector */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-800">
                  Ajouter un acte médical du barème officiel GCsanté
                </label>
                <span className="text-[11px] text-slate-500">
                  {MEDICAL_CATALOG_ACTS.length} actes disponibles
                </span>
              </div>

              <div className="space-y-2.5 min-w-0">
                {/* Row 1: Full-width searchable dropdown */}
                <div ref={actBoxRef} className="relative w-full min-w-0">
                  <div className="relative w-full min-w-0">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={actInputRef}
                      type="text"
                      value={actSearchInput}
                      onFocus={() => {
                        setActDropdownOpen(true);
                        setActActiveIndex(0);
                      }}
                      onChange={(e) => {
                        setActSearchInput(e.target.value);
                        if (selectedActCode) setSelectedActCode('');
                        setActDropdownOpen(true);
                        setActActiveIndex(0);
                      }}
                      onKeyDown={handleActInputKeyDown}
                      placeholder="Rechercher un acte par code, nom ou catégorie..."
                      className="w-full min-w-0 pl-9 pr-14 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 truncate"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                      {actSearchInput && (
                        <button
                          type="button"
                          onClick={() => {
                            setActSearchInput('');
                            setSelectedActCode('');
                            setActDropdownOpen(true);
                            setActActiveIndex(0);
                            actInputRef.current?.focus();
                          }}
                          title="Effacer la recherche"
                          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActDropdownOpen((open) => !open)}
                        title="Ouvrir la liste des actes"
                        className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${
                            actDropdownOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {actDropdownOpen && (
                    <div className="absolute z-30 left-0 right-0 mt-1.5 bg-white border border-slate-300 rounded-lg shadow-lg max-h-64 overflow-y-auto divide-y divide-slate-100">
                      {filteredCatalogActs.length === 0 ? (
                        <div className="px-3.5 py-4 text-xs text-slate-500 text-center">
                          Aucun acte trouvé pour « {actSearchInput} ».
                        </div>
                      ) : (
                        filteredCatalogActs.map((act, idx) => {
                          const isSelected = act.code === selectedActCode;
                          const isHighlighted = idx === actActiveIndex;
                          return (
                            <button
                              key={act.code}
                              type="button"
                              onMouseEnter={() => setActActiveIndex(idx)}
                              onClick={() => handleSelectCatalogAct(act)}
                              className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-3 text-xs transition-colors cursor-pointer ${
                                isHighlighted
                                  ? 'bg-teal-50 text-teal-950'
                                  : isSelected
                                  ? 'bg-slate-50 text-slate-900'
                                  : 'hover:bg-slate-50 text-slate-800'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono text-[11px] font-semibold text-teal-700 shrink-0">
                                    {act.code}
                                  </span>
                                  <span className="font-medium truncate">
                                    {act.label}
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-500">
                                  {act.category}
                                </span>
                              </div>
                              <span className="font-mono font-semibold text-slate-900 whitespace-nowrap shrink-0 tabular-nums">
                                {formatCFA(act.defaultPrice)}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* Row 2: Quantity + unit price preview + Add button */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
                  <div className="flex items-center gap-2.5">
                    <label
                      htmlFor="billing-act-qty"
                      className="text-xs font-medium text-slate-600"
                    >
                      Quantité
                    </label>
                    <input
                      id="billing-act-qty"
                      type="number"
                      min={1}
                      max={30}
                      value={actQuantity}
                      onChange={(e) => setActQuantity(Number(e.target.value))}
                      className="w-20 px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {(() => {
                      const activeAct = MEDICAL_CATALOG_ACTS.find(
                        (a) => a.code === selectedActCode
                      );
                      if (!activeAct) return null;
                      return (
                        <span className="text-xs text-slate-500 font-mono tabular-nums">
                          PU :{' '}
                          <strong className="text-slate-800">
                            {formatCFA(activeAct.defaultPrice)}
                          </strong>
                        </span>
                      );
                    })()}
                  </div>

                  <button
                    type="button"
                    disabled={!selectedActCode}
                    onClick={handleAddActToDraft}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FilePlus className="w-3.5 h-3.5" />
                    Ajouter l’acte
                  </button>
                </div>
              </div>
            </div>

            {/* Draft Items Table */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-3">Code & Désignation de l’acte</th>
                    <th className="py-2.5 px-3 text-right">Qté</th>
                    <th className="py-2.5 px-3 text-right">Prix Unitaire</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 px-3 text-right">Retirer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {draftItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        Aucun acte sélectionné. Ajoutez un acte ci-dessus.
                      </td>
                    </tr>
                  ) : (
                    draftItems.map((item) => (
                      <tr key={item.code}>
                        <td className="py-2.5 px-3">
                          <span className="font-mono text-[11px] text-teal-700 font-semibold">
                            {item.code}
                          </span>{' '}
                          · <span className="font-medium text-slate-900">{item.label}</span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          <input
                            type="number"
                            min={1}
                            max={99}
                            value={item.quantity}
                            onChange={(e) =>
                              handleUpdateDraftItemQuantity(
                                item.code,
                                Number(e.target.value)
                              )
                            }
                            aria-label={`Quantité pour ${item.label}`}
                            className="w-16 px-2 py-1 text-right text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatCFA(item.unitPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                          {formatCFA(item.quantity * item.unitPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftItem(item.code)}
                            title="Retirer cet acte"
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary & Transmission to Cashier */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
              Récapitulatif Financier & Envoi en Caisse
            </h2>

            {selectedPatientForBilling ? (
              <div className="space-y-3 text-xs">
                <div className="flex justify-between gap-2 py-1">
                  <span className="text-slate-500 shrink-0">Patient :</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {selectedPatientForBilling.fullName} ({selectedPatientForBilling.id})
                  </span>
                </div>
                <div className="flex justify-between gap-2 py-1">
                  <span className="text-slate-500 shrink-0">Praticien :</span>
                  <span
                    className={
                      invDoctor
                        ? 'font-medium text-slate-800 text-right'
                        : 'text-slate-400 italic text-right'
                    }
                  >
                    {invDoctor || 'Non spécifié'}
                  </span>
                </div>
                <div className="flex justify-between gap-2 py-1">
                  <span className="text-slate-500 shrink-0">
                    Actes facturés :
                  </span>
                  <span className="font-mono font-medium text-slate-800 tabular-nums">
                    {draftItems.length} ligne(s) · {draftTotalUnits} unité(s)
                  </span>
                </div>
                <div className="flex justify-between gap-2 py-1">
                  <span className="text-slate-500 shrink-0">Organisme Tiers Payant :</span>
                  <span className="font-medium text-slate-800 text-right">
                    {selectedPatientForBilling.insuranceProvider}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200 pb-3">
                  <span className="text-slate-500">Taux de prise en charge :</span>
                  <span className="font-mono font-bold text-teal-700 tabular-nums">
                    {coverageRate}%
                  </span>
                </div>

                <div className="flex justify-between py-1 text-sm">
                  <span className="text-slate-600">Montant Brut des Actes :</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {formatCFA(draftSubtotal)}
                  </span>
                </div>
                <div className="flex justify-between py-1 text-xs">
                  <span className="text-slate-500">
                    Part Assurance ({coverageRate}%) :
                  </span>
                  <span className="font-mono tabular-nums text-emerald-700">
                    - {formatCFA(draftInsuranceAmount)}
                  </span>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-2">
                  <div>
                    <span className="block text-xs font-semibold text-slate-900">
                      Net à payer par le patient en Caisse
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Ticket modérateur ({100 - coverageRate}%)
                    </span>
                  </div>
                  <span className="text-xl font-bold font-mono tabular-nums text-teal-800 whitespace-nowrap">
                    {formatCFA(draftPatientPayable)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-lg text-xs text-slate-600 text-center">
                Recherchez et sélectionnez un patient dans le menu déroulant pour préparer cette facture.
              </div>
            )}

            <button
              type="button"
              disabled={draftItems.length === 0 || !selectedPatientForBilling}
              onClick={handleEmitInvoiceToCashier}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
            >
              <span>Émettre la facture & Transmettre à la Caisse Bureau d’entrée</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          </div>

          {/* Registry of Emitted Medical Acts Invoices */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-900">
                  Factures d’Actes émises par le Bureau d’entrée ({invoices.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Suivi des factures transmises au Service Caisse du Bureau d’entrée pour règlement
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-4">N° Facture & Date</th>
                    <th className="py-2.5 px-4">Patient</th>
                    <th className="py-2.5 px-4">Praticien (optionnel)</th>
                    <th className="py-2.5 px-4">Actes facturés</th>
                    <th className="py-2.5 px-4 text-right">Net Patient</th>
                    <th className="py-2.5 px-4 text-right">Statut Caisse</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-teal-800">{inv.id}</div>
                        <div className="text-[11px] text-slate-500">
                          {inv.createdAt}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-slate-900">
                          {inv.patientName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {inv.patientId}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {inv.doctorName || (
                          <span className="text-slate-400 italic">Non spécifié</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        {inv.items.map((it, idx) => (
                          <div key={idx} className="text-[11px] text-slate-700">
                            <strong>{it.quantity}x</strong> {it.label}
                          </div>
                        ))}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                        {formatCFA(inv.patientPayable)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {inv.status === 'En attente caisse' ? (
                          <span className="text-amber-700 font-semibold">
                            En attente Caisse
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-semibold">
                            Payée ({inv.receiptId})
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SERVICE 2 : CAISSE BUREAU D'ENTRÉE (ENCAISSEMENT & REÇUS — SANS FACTURATION) */}
      {activeSubTab === 'caisse' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Queue of Patients with Pending Invoices */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-teal-700 block">
                    GUICHET CAISSE BUREAU D’ENTRÉE (ENCAISSEMENT SEUL)
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    Factures reçues du Service Facturation ({pendingInvoices.length})
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  Poste C1
                </span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={cashierSearchQuery}
                  onChange={(e) => setCashierSearchQuery(e.target.value)}
                  placeholder="Rechercher N° facture (FAC-...) ou nom patient..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-200">
              {filteredPendingInvoices.length === 0 ? (
                <div className="p-8 text-center space-y-1.5">
                  <p className="text-xs font-medium text-slate-700">
                    Aucune facture d’actes en attente d’encaissement.
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Les factures apparaissent automatiquement ici dès leur validation par le Service Facturation du Bureau d’entrée.
                  </p>
                </div>
              ) : (
                filteredPendingInvoices.map((inv) => {
                  const isSelected = activePendingInvoice?.id === inv.id;
                  return (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => {
                        setSelectedPendingId(inv.id);
                        setAmountReceived(inv.patientPayable);
                      }}
                      className={`w-full text-left p-4 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-teal-800 tabular-nums">
                            {inv.id}
                          </span>
                          <span className="text-xs text-slate-500">· {inv.createdAt}</span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 mt-1">
                          {inv.patientName}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {inv.items.length} acte(s)
                          {inv.doctorName
                            ? ` · Prescrit par ${inv.doctorName}`
                            : ' · Sans praticien'}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                          {formatCFA(inv.patientPayable)}
                        </span>
                        <p className="text-[11px] text-amber-700 mt-0.5">
                          Net à encaisser
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Cashier Settlement Terminal */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            {activePendingInvoice ? (
              <form
                onSubmit={handleSettleInvoiceAndGenerateReceipt}
                className="space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                  <div>
                    <span className="text-xs font-mono text-teal-700 font-semibold">
                      ENCaissement FACTURE N° {activePendingInvoice.id}
                    </span>
                    <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                      Patient : {activePendingInvoice.patientName} ({activePendingInvoice.patientId})
                    </h2>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <span className="text-xs text-slate-500 block">Montant Brut</span>
                    <span className="text-sm font-semibold text-slate-800">
                      {formatCFA(activePendingInvoice.subtotal)}
                    </span>
                  </div>
                </div>

                {/* Invoice Items Breakdown */}
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                        <th className="py-2 px-3">Acte médical facturé</th>
                        <th className="py-2 px-3 text-right">Qté</th>
                        <th className="py-2 px-3 text-right">P.U.</th>
                        <th className="py-2 px-3 text-right">Sous-total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activePendingInvoice.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-medium text-slate-900">
                            {item.label}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {item.quantity}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatCFA(item.unitPrice)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatCFA(item.quantity * item.unitPrice)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Payment Calculation Box */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums">
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">
                      Prise en charge Assurance ({activePendingInvoice.insuranceCoverageRate}%)
                    </span>
                    <span className="text-sm font-semibold text-emerald-700">
                      {formatCFA(activePendingInvoice.insuranceAmount)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">
                      Net à payer par le patient
                    </span>
                    <span className="text-base font-bold text-slate-900">
                      {formatCFA(activePendingInvoice.patientPayable)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">
                      Monnaie à rendre au patient
                    </span>
                    <span className="text-base font-bold text-teal-700">
                      {formatCFA(
                        Math.max(0, amountReceived - activePendingInvoice.patientPayable)
                      )}
                    </span>
                  </div>
                </div>

                {/* Payment Method & Cash Tendered Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Mode de règlement choisi par le patient
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          'Espèces',
                          'Mobile Money',
                          'Carte Bancaire',
                          'Virement / Chèque',
                        ] as const
                      ).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`px-3 py-2 text-xs font-medium border rounded-lg text-left transition-colors cursor-pointer ${
                            paymentMethod === method
                              ? 'border-teal-700 bg-teal-50/70 text-teal-900 font-semibold'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {method}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Montant reçu au guichet (FCFA)
                    </label>
                    <input
                      type="number"
                      min={activePendingInvoice.patientPayable}
                      step={1}
                      value={amountReceived}
                      onChange={(e) => setAmountReceived(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-slate-300 rounded-lg"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setAmountReceived(activePendingInvoice.patientPayable)
                        }
                        className="px-2 py-1 text-[11px] font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                      >
                        Appoint exact
                      </button>
                      {[10000, 20000, 30000, 50000].map((bill) =>
                        bill >= activePendingInvoice.patientPayable ? (
                          <button
                            key={bill}
                            type="button"
                            onClick={() => setAmountReceived(bill)}
                            className="px-2 py-1 text-[11px] font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                          >
                            {new Intl.NumberFormat('fr-FR').format(bill)}
                          </button>
                        ) : null
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-4">
                  <div className="text-xs text-slate-500">
                    Caissier(ère) : <strong>{cashierName}</strong>
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                  >
                    <Banknote className="w-4 h-4" />
                    Valider l’encaissement & Émettre le Reçu automatisé
                  </button>
                </div>
              </form>
            ) : (
              <div className="py-12 text-center text-xs text-slate-500">
                Sélectionnez une facture en attente sur la gauche pour procéder au règlement en caisse.
              </div>
            )}
          </div>
          </div>

          {/* Printable Bureau d'entrée Cashier Receipts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-4 border-t border-slate-200">
            {/* Receipts History */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Reçus émis par la Caisse Bureau d’entrée ({receipts.length})
                </span>
                <ReceiptIcon className="w-4 h-4 text-teal-700" />
              </div>

            <div className="divide-y divide-slate-200 max-h-[600px] overflow-y-auto">
              {receipts.map((rec) => {
                const isSelected = selectedReceipt?.id === rec.id;
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => setSelectedReceiptId(rec.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-teal-800 tabular-nums">
                          {rec.id}
                        </span>
                        <span className="text-xs text-slate-500 font-mono">
                          · Facture {rec.invoiceId}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-1">
                        {rec.patientName}
                      </p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        {rec.paidAt} · {rec.paymentMethod}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-sm font-bold font-mono tabular-nums text-emerald-700">
                        {formatCFA(rec.amountDue)}
                      </span>
                      <p className="text-[11px] text-slate-500 mt-0.5">Acquitté</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Official Automated Printable Receipt Preview (#printable-document) */}
          <div className="lg:col-span-7 space-y-4">
            {selectedReceipt && (
              <>
                <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-emerald-800 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>
                      Reçu automatisé généré et archivé :{' '}
                      <strong className="font-mono">{selectedReceipt.id}</strong>
                    </span>
                  </div>
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Imprimer le Reçu Client
                  </button>
                </div>

                <div
                  id="printable-document"
                  className="bg-white border border-slate-300 rounded-xl p-8 space-y-6 text-slate-900"
                >
                  {/* Configurable Receipt Header */}
                  <PrintableDocumentHeader
                    config={documentHeaderConfig}
                    serviceSubtitle={
                      documentHeaderConfig.centralCashierHeaderNote
                    }
                    documentTitle={`REÇU N° ${selectedReceipt.id}`}
                    documentDateLabel={`Date : ${selectedReceipt.paidAt}`}
                  />

                  {/* Patient & Invoice Metadata */}
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="block text-slate-500">Reçu de (Patient) :</span>
                      <span className="text-sm font-bold text-slate-900">
                        {selectedReceipt.patientName} ({selectedReceipt.patientId})
                      </span>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className="block font-sans text-slate-500">
                        Référence Facture & Transaction :
                      </span>
                      <span className="font-semibold text-slate-900">
                        {selectedReceipt.invoiceId} · {selectedReceipt.referenceCode}
                      </span>
                    </div>
                  </div>

                  {/* Designation */}
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs">
                    <span className="font-semibold text-slate-700 block">
                      Désignation des prestations acquittées :
                    </span>
                    <p className="text-slate-900 leading-relaxed">
                      {selectedReceipt.itemsSummary}
                    </p>
                  </div>

                  {/* Payment Breakdown */}
                  <div className="grid grid-cols-3 border border-slate-300 rounded-lg divide-x divide-slate-300 font-mono tabular-nums text-xs">
                    <div className="p-3">
                      <span className="block font-sans text-[11px] text-slate-500">
                        Net à payer acquitté
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {formatCFA(selectedReceipt.amountDue)}
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="block font-sans text-[11px] text-slate-500">
                        Somme reçue ({selectedReceipt.paymentMethod})
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {formatCFA(selectedReceipt.amountReceived)}
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="block font-sans text-[11px] text-slate-500">
                        Monnaie rendue
                      </span>
                      <span className="text-sm font-semibold text-teal-800">
                        {formatCFA(selectedReceipt.changeReturned)}
                      </span>
                    </div>
                  </div>

                  {/* Cashier Stamp Footer */}
                  <div className="pt-4 border-t border-slate-200 flex items-end justify-between text-xs">
                    <div>
                      <p className="text-slate-600">
                        Guichetier(ère) : <strong>{selectedReceipt.cashierName}</strong>
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 max-w-md">
                        {documentHeaderConfig.footerLegalNote ||
                          'Document généré automatiquement par le module Caisse GCsanté.'}
                      </p>
                    </div>
                    <div className="border border-slate-300 rounded px-6 py-4 text-center">
                      <span className="block font-bold text-emerald-800 text-xs">
                        PAYÉ & ACQUITTÉ
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Visa Caisse GCsanté
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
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
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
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
