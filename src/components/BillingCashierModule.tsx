import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Banknote,
  CheckCircle2,
  ChevronDown,
  Edit3,
  FileDown,
  FilePlus,
  ListChecks,
  Plus,
  Printer,
  Receipt as ReceiptIcon,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActiveUserProfile,
  BureauEntreeSubTab,
  CashierSession,
  DocumentHeaderConfig,
  Invoice,
  InvoiceItem,
  MedicalCatalogAct,
  Patient,
  Practitioner,
  Receipt,
} from '../types/gcsante';
import {
  formatCFA,
  INITIAL_MEDICAL_ACT_CATEGORIES,
  MEDICAL_CATALOG_ACTS,
} from '../data/initialData';
import {
  printThermalTicket80mm,
  resolveDocumentLayout,
} from '../utils/documentLayoutEngine';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';
import { MedicalCatalogActsModal } from './MedicalCatalogActsModal';
import { CashierSessionPanel } from './CashierSessionPanel';
import { exportBureauEntreeInvoicesPdf } from '../utils/billingPdfExport';

interface BillingCashierModuleProps {
  activeSubTab: BureauEntreeSubTab;
  activeUser: ActiveUserProfile;
  invoices: Invoice[];
  receipts: Receipt[];
  patients: Patient[];
  practitioners: Practitioner[];
  documentHeaderConfig: DocumentHeaderConfig;
  medicalCatalogActs?: MedicalCatalogAct[];
  medicalActCategories?: string[];
  onAddMedicalCatalogAct?: (act: MedicalCatalogAct) => void;
  onUpdateMedicalCatalogAct?: (
    act: MedicalCatalogAct,
    previousCode: string
  ) => void;
  onAddMedicalActCategory?: (name: string) => void;
  onRenameMedicalActCategory?: (oldName: string, newName: string) => void;
  onDeleteMedicalActCategory?: (name: string) => void;
  preselectedPatientId?: string | null;
  billingResetNonce?: number;
  onClearPreselectedPatient?: () => void;
  onCreateInvoice: (invoice: Invoice) => void;
  onProcessPayment: (invoiceId: string, receipt: Receipt) => void;
  onCancelInvoice?: (invoiceId: string, cancelledBy: string, reason: string) => void;
  onCancelReceipt?: (receiptId: string, cancelledBy: string, reason: string) => void;
  cashierSessions?: CashierSession[];
  onOpenCashierSession?: (session: CashierSession) => void;
  onCloseCashierSession?: (
    sessionId: string,
    closingData: {
      closedAt: string;
      closedBy: string;
      closingNote?: string;
      receiptsCount: number;
      totalCollected: number;
      totalCash: number;
      totalMobileMoney: number;
      totalCard: number;
      totalBankOrCheck: number;
      expectedCashInDrawer: number;
      countedCashInDrawer: number;
      cashVariance: number;
    }
  ) => void;
}

export const BillingCashierModule: React.FC<BillingCashierModuleProps> = ({
  activeSubTab,
  activeUser,
  invoices,
  receipts,
  patients,
  practitioners,
  documentHeaderConfig,
  medicalCatalogActs = MEDICAL_CATALOG_ACTS,
  medicalActCategories = INITIAL_MEDICAL_ACT_CATEGORIES,
  onAddMedicalCatalogAct,
  onUpdateMedicalCatalogAct,
  onAddMedicalActCategory,
  onRenameMedicalActCategory,
  onDeleteMedicalActCategory,
  preselectedPatientId,
  billingResetNonce = 0,
  onClearPreselectedPatient,
  onCreateInvoice,
  onProcessPayment,
  onCancelInvoice,
  onCancelReceipt,
  cashierSessions = [],
  onOpenCashierSession,
  onCloseCashierSession,
}) => {
  const [showActsModal, setShowActsModal] = useState(false);
  const [actsModalInitialLabel, setActsModalInitialLabel] = useState('');
  const [actsModalEditCode, setActsModalEditCode] = useState<string | null>(
    null
  );

  const openCreateActModal = (prefillLabel = '') => {
    setActsModalEditCode(null);
    setActsModalInitialLabel(prefillLabel);
    setActDropdownOpen(false);
    setShowActsModal(true);
  };

  const openEditActModal = (code: string) => {
    setActsModalEditCode(code);
    setActsModalInitialLabel('');
    setActDropdownOpen(false);
    setShowActsModal(true);
  };
  const activePractitioners = practitioners.filter((p) => p.active !== false);

  // New invoice builder state (Service Facturation - Bureau d'entrée)
  const formatPatientDisplay = (p: Patient) => `${p.fullName} (${p.id})`;
  const [invPatientId, setInvPatientId] = useState<string>('');
  const [patientSearchInput, setPatientSearchInput] = useState<string>('');
  const [patientDropdownOpen, setPatientDropdownOpen] = useState<boolean>(false);
  const [patientActiveIndex, setPatientActiveIndex] = useState<number>(0);
  const patientBoxRef = useRef<HTMLDivElement>(null);
  const patientInputRef = useRef<HTMLInputElement>(null);
  const invoiceFormRef = useRef<HTMLDivElement>(null);

  const [invDoctor, setInvDoctor] = useState<string>('');
  const [selectedActCode, setSelectedActCode] = useState<string>('');
  const [actSearchInput, setActSearchInput] = useState<string>('');
  const [actDropdownOpen, setActDropdownOpen] = useState<boolean>(false);
  const [actActiveIndex, setActActiveIndex] = useState<number>(0);
  const actBoxRef = useRef<HTMLDivElement>(null);
  const actInputRef = useRef<HTMLInputElement>(null);
  const [actQuantity, setActQuantity] = useState<number>(1);
  const [draftItems, setDraftItems] = useState<InvoiceItem[]>([]);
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
  const canCancelInvoice =
    Boolean(onCancelInvoice) &&
    activeUser.userRole !== 'caissiere' &&
    activeUser.service !== 'caisse';
  const activeCashierSession = useMemo(
    () =>
      cashierSessions.find(
        (s) =>
          s.pole === 'bureau_entree' &&
          s.cashierId === activeUser.id &&
          s.status === 'Ouverte'
      ) || null,
    [cashierSessions, activeUser.id]
  );

  // Selected Receipt for preview & print
  const [selectedReceiptId, setSelectedReceiptId] = useState<string>(
    receipts[0]?.id || ''
  );

  // Invoice cancellation & registry filter state
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<
    'all' | 'pending' | 'paid' | 'cancelled'
  >('all');
  const [cancelTargetInvoice, setCancelTargetInvoice] = useState<Invoice | null>(
    null
  );
  const [cancelReason, setCancelReason] = useState<string>('');
  const [cancelTargetReceipt, setCancelTargetReceipt] = useState<Receipt | null>(
    null
  );
  const [cancelReceiptReason, setCancelReceiptReason] = useState<string>('');
  const [cashierNotice, setCashierNotice] = useState<string | null>(null);
  const [invoiceJournalSearch, setInvoiceJournalSearch] = useState<string>('');
  const [invoiceDateFrom, setInvoiceDateFrom] = useState<string>('');
  const [invoiceDateTo, setInvoiceDateTo] = useState<string>('');
  const [invoiceDoctorFilter, setInvoiceDoctorFilter] = useState<string>('ALL');

  const paidInvoicesCount = invoices.filter((i) => i.status === 'Payée').length;
  const cancelledInvoicesCount = invoices.filter(
    (i) => i.status === 'Annulée'
  ).length;

  const invoiceDoctorOptions = useMemo(() => {
    const names = new Set<string>();
    invoices.forEach((inv) => {
      if (inv.doctorName && inv.doctorName.trim()) {
        names.add(inv.doctorName.trim());
      }
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [invoices]);

  const filteredRegistryInvoices = useMemo(() => {
    const q = invoiceJournalSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (invoiceStatusFilter === 'pending' && inv.status !== 'En attente caisse') {
        return false;
      }
      if (invoiceStatusFilter === 'paid' && inv.status !== 'Payée') {
        return false;
      }
      if (invoiceStatusFilter === 'cancelled' && inv.status !== 'Annulée') {
        return false;
      }
      if (
        invoiceDoctorFilter !== 'ALL' &&
        (inv.doctorName || '').trim() !== invoiceDoctorFilter
      ) {
        return false;
      }
      const dateKey = (inv.createdAt || '').slice(0, 10);
      if (invoiceDateFrom && dateKey < invoiceDateFrom) return false;
      if (invoiceDateTo && dateKey > invoiceDateTo) return false;
      if (!q) return true;
      const matchesActs = inv.items.some(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          it.code.toLowerCase().includes(q)
      );
      return (
        inv.id.toLowerCase().includes(q) ||
        inv.patientName.toLowerCase().includes(q) ||
        inv.patientId.toLowerCase().includes(q) ||
        (inv.doctorName || '').toLowerCase().includes(q) ||
        (inv.receiptId || '').toLowerCase().includes(q) ||
        matchesActs
      );
    });
  }, [
    invoices,
    invoiceStatusFilter,
    invoiceDoctorFilter,
    invoiceDateFrom,
    invoiceDateTo,
    invoiceJournalSearch,
  ]);

  const registrySummary = useMemo(() => {
    const valid = filteredRegistryInvoices.filter((i) => i.status !== 'Annulée');
    const cancelled = filteredRegistryInvoices.filter(
      (i) => i.status === 'Annulée'
    );
    return {
      totalCount: filteredRegistryInvoices.length,
      validCount: valid.length,
      cancelledCount: cancelled.length,
      validSubtotal: valid.reduce((s, i) => s + (Number(i.subtotal) || 0), 0),
      validInsurance: valid.reduce(
        (s, i) => s + (Number(i.insuranceAmount) || 0),
        0
      ),
      validPatientPayable: valid.reduce(
        (s, i) => s + (Number(i.patientPayable) || 0),
        0
      ),
      cancelledSubtotal: cancelled.reduce(
        (s, i) => s + (Number(i.subtotal) || 0),
        0
      ),
    };
  }, [filteredRegistryInvoices]);

  const hasActiveInvoiceFilters =
    invoiceStatusFilter !== 'all' ||
    invoiceJournalSearch.trim().length > 0 ||
    Boolean(invoiceDateFrom) ||
    Boolean(invoiceDateTo) ||
    invoiceDoctorFilter !== 'ALL';

  const handleExportBureauEntreePdf = () => {
    const statusLabel =
      invoiceStatusFilter === 'pending'
        ? 'En attente caisse'
        : invoiceStatusFilter === 'paid'
        ? 'Payees'
        : invoiceStatusFilter === 'cancelled'
        ? 'Annulees'
        : 'Toutes';
    const periodLabel =
      invoiceDateFrom || invoiceDateTo
        ? `${invoiceDateFrom || 'Debut'} au ${invoiceDateTo || "Aujourd'hui"}`
        : 'Toutes periodes';
    exportBureauEntreeInvoicesPdf(
      filteredRegistryInvoices,
      documentHeaderConfig,
      {
        statusLabel,
        periodLabel,
        searchQuery: invoiceJournalSearch.trim() || undefined,
        extraFilterLabel:
          invoiceDoctorFilter !== 'ALL'
            ? `Praticien : ${invoiceDoctorFilter}`
            : undefined,
      }
    );
  };

  const handleOpenCancelInvoiceModal = (inv: Invoice) => {
    setCancelTargetInvoice(inv);
    setCancelReason('');
  };

  const handleConfirmCancelInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTargetInvoice || !onCancelInvoice) return;
    const target = cancelTargetInvoice;
    const reasonText = cancelReason.trim() || 'Annulation en caisse';
    const cancelledBy = `${activeUser.fullName} (${activeUser.counterLabel})`;
    onCancelInvoice(target.id, cancelledBy, reasonText);

    const noticeMsg =
      target.status === 'Payée'
        ? `Facture N° ${target.id} (${target.patientName}) annulée. Le reçu associé${
            target.receiptId ? ` (${target.receiptId})` : ''
          } est désormais marqué Annulé.`
        : `Facture N° ${target.id} (${target.patientName}) annulée et retirée de la file d’attente de la Caisse.`;

    if (activeSubTab === 'caisse') {
      setCashierNotice(noticeMsg);
    } else {
      setBillingNotice(noticeMsg);
    }

    if (selectedPendingId === target.id) {
      const nextPending = pendingInvoices.find((i) => i.id !== target.id);
      setSelectedPendingId(nextPending?.id || '');
      setAmountReceived(nextPending?.patientPayable || 0);
    }

    setCancelTargetInvoice(null);
    setCancelReason('');
  };

  const handleOpenCancelReceiptModal = (rec: Receipt) => {
    setCancelTargetReceipt(rec);
    setCancelReceiptReason('');
  };

  const handleConfirmCancelReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTargetReceipt || !onCancelReceipt) return;
    const target = cancelTargetReceipt;
    const reasonText =
      cancelReceiptReason.trim() || 'Annulation du reçu en caisse';
    const cancelledBy = `${activeUser.fullName} (${activeUser.counterLabel})`;
    onCancelReceipt(target.id, cancelledBy, reasonText);

    setCashierNotice(
      `Reçu ${target.id} (${target.patientName}) annulé. La facture ${target.invoiceId} repasse en attente de règlement.`
    );
    setSelectedPendingId(target.invoiceId);
    const linkedInv = invoices.find((inv) => inv.id === target.invoiceId);
    if (linkedInv) {
      setAmountReceived(linkedInv.patientPayable);
    }
    setCancelTargetReceipt(null);
    setCancelReceiptReason('');
  };

  useEffect(() => {
    if (billingResetNonce > 0 && activeSubTab !== 'caisse') {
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
      setBillingNotice(null);
      setShowActsModal(false);
      setActsModalEditCode(null);
      setActsModalInitialLabel('');
    }
  }, [billingResetNonce, activeSubTab]);

  useEffect(() => {
    if (preselectedPatientId) {
      if (activeSubTab === 'caisse') {
        setCashierSearchQuery(preselectedPatientId);
      } else {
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
        setBillingNotice(null);
        setShowActsModal(false);
        setActsModalEditCode(null);
        setActsModalInitialLabel('');
      }
      if (onClearPreselectedPatient) {
        onClearPreselectedPatient();
      }
    }
  }, [preselectedPatientId, activeSubTab, onClearPreselectedPatient]);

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
    setShowActsModal(false);
    setActsModalEditCode(null);
    setActsModalInitialLabel('');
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
    const selectedAct = medicalCatalogActs.find(
      (a) => a.code === selectedActCode
    );
    const selectedDisplay = selectedAct
      ? `[${selectedAct.code}] ${selectedAct.label}`.toLowerCase()
      : '';
    if (!q || q === selectedDisplay) return medicalCatalogActs;
    return medicalCatalogActs.filter(
      (act) =>
        act.code.toLowerCase().includes(q) ||
        act.label.toLowerCase().includes(q) ||
        act.category.toLowerCase().includes(q) ||
        String(act.defaultPrice).includes(q)
    );
  }, [actSearchInput, selectedActCode, medicalCatalogActs]);

  const handleSelectCatalogAct = (act: MedicalCatalogAct) => {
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

  const appendActToDraft = (act: MedicalCatalogAct, qtyInput = 1) => {
    const qty = Math.max(1, Math.min(99, Math.floor(Number(qtyInput) || 1)));
    setDraftItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.code === act.code);
      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          label: act.label,
          category: act.category,
          unitPrice: act.defaultPrice,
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
  };

  const handleAddActToDraft = () => {
    const act = medicalCatalogActs.find((a) => a.code === selectedActCode);
    if (!act) return;
    appendActToDraft(act, actQuantity);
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
    if (!activeCashierSession) {
      setCashierNotice(
        'Ouvrez d’abord votre session de caisse pour pouvoir enregistrer cet encaissement.'
      );
      return;
    }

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
      cashierId: activeUser.id,
      cashierSessionId: activeCashierSession.id,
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
    setCashierNotice(
      `Encaissement validé — Reçu ${newReceipt.id} rattaché à ${activeUser.fullName} (session ${activeCashierSession.id}).`
    );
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
          ) : activeSubTab === 'actes' ? (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Bureau d’entrée · Gérer les actes
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Catalogue & Tarifs des Actes Médicaux
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Créez, modifiez les désignations et les tarifs officiels des actes médicaux facturés au Bureau d’entrée.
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
          {activeSubTab === 'facturation' && (
            <>
              <button
                type="button"
                onClick={() => openCreateActModal('')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ListChecks className="w-4 h-4 text-teal-700" />
                Gérer les actes ({medicalCatalogActs.length})
              </button>
              <button
                type="button"
                onClick={handleStartNewInvoice}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Créer une nouvelle facture
              </button>
            </>
          )}
          <div className="px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-700 font-medium whitespace-nowrap shrink-0">
            {activeSubTab === 'facturation'
              ? `Agent Facturation · ${activeUser.fullName}`
              : activeSubTab === 'actes'
              ? `${medicalCatalogActs.length} acte(s) au catalogue`
              : `Poste Encaissement seul · ${pendingInvoices.length} facture(s) en attente`}
          </div>
        </div>
      </div>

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
                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-slate-500">
                    {medicalCatalogActs.length} actes disponibles
                  </span>
                  <button
                    type="button"
                    onClick={() => openCreateActModal('')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Créer / modifier un acte
                  </button>
                </div>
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
                        <div className="px-3.5 py-4 text-xs text-slate-500 text-center space-y-2.5">
                          <p>
                            Aucun acte trouvé pour « {actSearchInput} ».
                          </p>
                          <button
                            type="button"
                            onClick={() => openCreateActModal(actSearchInput.trim())}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Créer cet acte médical
                          </button>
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
                      const activeAct = medicalCatalogActs.find(
                        (a) => a.code === selectedActCode
                      );
                      if (!activeAct) return null;
                      return (
                        <div className="inline-flex items-center gap-2">
                          <span className="text-xs text-slate-500 font-mono tabular-nums">
                            PU :{' '}
                            <strong className="text-slate-800">
                              {formatCFA(activeAct.defaultPrice)}
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => openEditActModal(activeAct.code)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md cursor-pointer"
                            title="Modifier cet acte médical"
                          >
                            <Edit3 className="w-3 h-3" />
                            Modifier
                          </button>
                        </div>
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
            <div className="px-4 py-3 border-b border-slate-200 space-y-3">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    Journal de facturation — Actes médicaux ({filteredRegistryInvoices.length})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Filtrez par période, statut, praticien ou patient puis exportez le journal en PDF.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: 'all', label: `Toutes (${invoices.length})` },
                        { id: 'pending', label: `En attente (${pendingInvoices.length})` },
                        { id: 'paid', label: `Payées (${paidInvoicesCount})` },
                        { id: 'cancelled', label: `Annulées (${cancelledInvoicesCount})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setInvoiceStatusFilter(tab.id)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                          invoiceStatusFilter === tab.id
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={filteredRegistryInvoices.length === 0}
                    onClick={handleExportBureauEntreePdf}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Exporter PDF
                  </button>
                </div>
              </div>

              {/* Search, Date range & Practitioner filters */}
              <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={invoiceJournalSearch}
                    onChange={(e) => setInvoiceJournalSearch(e.target.value)}
                    placeholder="Rechercher N° facture, reçu, patient, praticien ou acte..."
                    className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {invoiceJournalSearch && (
                    <button
                      type="button"
                      title="Effacer la recherche"
                      onClick={() => setInvoiceJournalSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                    <span>Du</span>
                    <input
                      type="date"
                      value={invoiceDateFrom}
                      onChange={(e) => setInvoiceDateFrom(e.target.value)}
                      className="px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                    <span>Au</span>
                    <input
                      type="date"
                      value={invoiceDateTo}
                      onChange={(e) => setInvoiceDateTo(e.target.value)}
                      className="px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </label>
                  {invoiceDoctorOptions.length > 0 && (
                    <select
                      value={invoiceDoctorFilter}
                      onChange={(e) => setInvoiceDoctorFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      <option value="ALL">Tous praticiens</option>
                      {invoiceDoctorOptions.map((docName) => (
                        <option key={docName} value={docName}>
                          {docName}
                        </option>
                      ))}
                    </select>
                  )}
                  {hasActiveInvoiceFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setInvoiceStatusFilter('all');
                        setInvoiceJournalSearch('');
                        setInvoiceDateFrom('');
                        setInvoiceDateTo('');
                        setInvoiceDoctorFilter('ALL');
                      }}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      Réinitialiser
                    </button>
                  )}
                </div>
              </div>
            </div>

            {filteredRegistryInvoices.length > 0 && (
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/50 text-xs">
                <div className="px-4 py-2.5">
                  <span className="text-[10px] text-slate-500 block">
                    Total brut (hors annulées)
                  </span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {formatCFA(registrySummary.validSubtotal)}
                  </span>
                </div>
                <div className="px-4 py-2.5">
                  <span className="text-[10px] text-slate-500 block">
                    Part assurance
                  </span>
                  <span className="font-mono font-bold text-emerald-700 tabular-nums">
                    {formatCFA(registrySummary.validInsurance)}
                  </span>
                </div>
                <div className="px-4 py-2.5">
                  <span className="text-[10px] text-slate-500 block">
                    Net patient (hors annulées)
                  </span>
                  <span className="font-mono font-bold text-teal-800 tabular-nums">
                    {formatCFA(registrySummary.validPatientPayable)}
                  </span>
                </div>
                <div className="px-4 py-2.5">
                  <span className="text-[10px] text-slate-500 block">
                    Annulées exclues ({registrySummary.cancelledCount})
                  </span>
                  <span className="font-mono font-bold text-red-700 tabular-nums">
                    {formatCFA(registrySummary.cancelledSubtotal)}
                  </span>
                </div>
              </div>
            )}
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
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredRegistryInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                        Aucune facture ne correspond à ce filtre.
                      </td>
                    </tr>
                  ) : (
                    filteredRegistryInvoices.map((inv) => {
                      const isCancelled = inv.status === 'Annulée';
                      return (
                        <tr
                          key={inv.id}
                          className={
                            isCancelled
                              ? 'bg-red-50/30 text-slate-500'
                              : 'hover:bg-slate-50/60'
                          }
                        >
                          <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap">
                            <div
                              className={`font-bold ${
                                isCancelled
                                  ? 'text-red-700 line-through'
                                  : 'text-teal-800'
                              }`}
                            >
                              {inv.id}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {inv.createdAt}
                            </div>
                          </td>
                          <td className="py-2.5 px-4">
                            <div
                              className={`font-semibold ${
                                isCancelled ? 'text-slate-600' : 'text-slate-900'
                              }`}
                            >
                              {inv.patientName}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {inv.patientId}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-slate-700">
                            {inv.doctorName || (
                              <span className="text-slate-400 italic">
                                Non spécifié
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            {inv.items.map((it, idx) => (
                              <div key={idx} className="text-[11px] text-slate-700">
                                <strong>{it.quantity}x</strong> {it.label}
                              </div>
                            ))}
                          </td>
                          <td
                            className={`py-2.5 px-4 text-right font-mono font-bold tabular-nums ${
                              isCancelled
                                ? 'text-slate-400 line-through'
                                : 'text-slate-900'
                            }`}
                          >
                            {formatCFA(inv.patientPayable)}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {inv.status === 'En attente caisse' ? (
                              <span className="text-amber-700 font-semibold">
                                En attente Caisse
                              </span>
                            ) : inv.status === 'Payée' ? (
                              <span className="text-emerald-700 font-semibold">
                                Payée ({inv.receiptId})
                              </span>
                            ) : (
                              <div className="text-right space-y-0.5">
                                <span className="text-red-700 font-semibold">
                                  Annulée
                                </span>
                                {inv.cancelledAt && (
                                  <div className="text-[10px] text-slate-500 font-mono">
                                    {inv.cancelledAt}
                                  </div>
                                )}
                                {inv.cancellationReason && (
                                  <div className="text-[10px] text-red-600 max-w-[200px] truncate ml-auto">
                                    {inv.cancellationReason}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {!isCancelled && canCancelInvoice ? (
                              <button
                                type="button"
                                onClick={() => handleOpenCancelInvoiceModal(inv)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              >
                                <Ban className="w-3 h-3" />
                                Annuler
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 italic">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SERVICE 2 : CAISSE BUREAU D'ENTRÉE (ENCAISSEMENT & REÇUS — SANS FACTURATION NI ANNULATION) */}
      {activeSubTab === 'caisse' && (
        <div className="space-y-6">
          {onOpenCashierSession && onCloseCashierSession && (
            <CashierSessionPanel
              pole="bureau_entree"
              poleLabel="Caisse Bureau d’entrée"
              activeUser={activeUser}
              sessions={cashierSessions}
              receipts={receipts.map((rec) => {
                const linked = invoices.find((inv) => inv.id === rec.invoiceId);
                return {
                  id: rec.id,
                  invoiceId: rec.invoiceId,
                  patientId: rec.patientId,
                  patientName: rec.patientName,
                  referenceCode: rec.referenceCode,
                  cashierId: rec.cashierId,
                  cashierSessionId: rec.cashierSessionId,
                  cashierName: rec.cashierName,
                  paymentMethod: rec.paymentMethod,
                  amountDue: rec.amountDue,
                  amountReceived: rec.amountReceived,
                  changeReturned: rec.changeReturned,
                  paidAt: rec.paidAt,
                  itemsSummary: rec.itemsSummary,
                  isCancelled:
                    rec.status === 'Annulé' || linked?.status === 'Annulée',
                };
              })}
              documentHeaderConfig={documentHeaderConfig}
              pendingInvoicesCount={pendingInvoices.length}
              pendingInvoicesAmount={pendingInvoices.reduce(
                (sum, inv) => sum + (Number(inv.patientPayable) || 0),
                0
              )}
              onOpenSession={onOpenCashierSession}
              onCloseSession={onCloseCashierSession}
            />
          )}

          {cashierNotice && (
            <div className="px-4 py-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-4 text-xs text-teal-950 no-print">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-medium">{cashierNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setCashierNotice(null)}
                className="text-teal-800 hover:text-teal-950 font-semibold shrink-0 cursor-pointer"
              >
                Fermer
              </button>
            </div>
          )}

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
                    <div
                      key={inv.id}
                      onClick={() => {
                        setSelectedPendingId(inv.id);
                        setAmountReceived(inv.patientPayable);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedPendingId(inv.id);
                          setAmountReceived(inv.patientPayable);
                        }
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
                    </div>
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

                <div className="pt-2 border-t border-slate-200 space-y-2.5">
                  {!activeCashierSession && (
                    <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-[11px] font-medium text-amber-900">
                      Session de caisse fermée : ouvrez d’abord votre caisse
                      ci-dessus pour valider cet encaissement.
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-500">
                      Caissière : <strong>{cashierName}</strong>
                      {activeCashierSession && (
                        <span className="ml-1.5 font-mono text-[11px] text-emerald-700">
                          · {activeCashierSession.id}
                        </span>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={!activeCashierSession}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                    >
                      <Banknote className="w-4 h-4" />
                      Valider l’encaissement & Émettre le Reçu automatisé
                    </button>
                  </div>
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
              {receipts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Aucun reçu émis pour le moment.
                </div>
              ) : (
                receipts.map((rec) => {
                  const isSelected = selectedReceipt?.id === rec.id;
                  const linked = invoices.find((inv) => inv.id === rec.invoiceId);
                  const isRecCancelled =
                    rec.status === 'Annulé' || linked?.status === 'Annulée';
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedReceiptId(rec.id)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                        isSelected
                          ? isRecCancelled
                            ? 'bg-red-50/70'
                            : 'bg-teal-50/70'
                          : isRecCancelled
                          ? 'bg-red-50/20 hover:bg-red-50/40'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-mono font-bold tabular-nums ${
                              isRecCancelled
                                ? 'text-red-700 line-through'
                                : 'text-teal-800'
                            }`}
                          >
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
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Caissière : <strong>{rec.cashierName}</strong>
                          {rec.cashierSessionId ? ` · ${rec.cashierSessionId}` : ''}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`text-sm font-bold font-mono tabular-nums ${
                            isRecCancelled
                              ? 'text-slate-400 line-through'
                              : 'text-emerald-700'
                          }`}
                        >
                          {formatCFA(rec.amountDue)}
                        </span>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            isRecCancelled
                              ? 'text-red-700 font-semibold'
                              : 'text-slate-500'
                          }`}
                        >
                          {isRecCancelled ? 'Annulé' : 'Acquitté'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Official 80mm Thermal Cashier Ticket Preview (#printable-document) */}
          <div className="lg:col-span-7 space-y-4">
            {selectedReceipt && (() => {
              const linkedInvoice = invoices.find(
                (inv) => inv.id === selectedReceipt.invoiceId
              );
              const isSelectedReceiptCancelled =
                selectedReceipt.status === 'Annulé' ||
                linkedInvoice?.status === 'Annulée';
              const ticketHeaderConfig: DocumentHeaderConfig = {
                ...documentHeaderConfig,
                layout: {
                  ...resolveDocumentLayout(documentHeaderConfig),
                  paperFormat: '80mm',
                  orientation: 'portrait',
                  headerAlignment: 'centered',
                  showBorderFrame: false,
                  showPageNumber: false,
                },
              };
              return (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-2 no-print">
                    <div
                      className={`flex items-center gap-2 text-xs font-medium ${
                        isSelectedReceiptCancelled
                          ? 'text-red-700'
                          : 'text-emerald-800'
                      }`}
                    >
                      {isSelectedReceiptCancelled ? (
                        <Ban className="w-4 h-4 text-red-600 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      <span>
                        Ticket 80 mm :{' '}
                        <strong className="font-mono">
                          {selectedReceipt.id}
                        </strong>
                        {isSelectedReceiptCancelled ? ' (Annulé)' : ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!isSelectedReceiptCancelled && onCancelReceipt && (
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenCancelReceiptModal(selectedReceipt)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-300 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5 shrink-0" />
                          Annuler le reçu
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          printThermalTicket80mm(documentHeaderConfig)
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 shrink-0" />
                        Imprimer Ticket 80 mm
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-100/80 border border-slate-200 rounded-xl py-6 px-4 flex justify-center print:bg-white print:border-0 print:p-0">
                    <div
                      id="printable-document"
                      className="thermal-ticket-80mm w-[302px] max-w-full bg-white border border-dashed border-slate-400 shadow-sm px-4 py-5 space-y-3 text-[11px] leading-snug text-slate-900"
                    >
                      <PrintableDocumentHeader
                        config={ticketHeaderConfig}
                        serviceSubtitle={
                          documentHeaderConfig.centralCashierHeaderNote
                        }
                        documentTitle={`TICKET REÇU ${selectedReceipt.id}`}
                        documentDateLabel={`Le ${selectedReceipt.paidAt}`}
                      />

                      {isSelectedReceiptCancelled && (
                        <div className="border-2 border-dashed border-red-600 bg-red-50 px-2.5 py-2 text-center space-y-0.5 text-[10px]">
                          <p className="font-bold uppercase tracking-wider text-red-700">
                            {linkedInvoice?.status === 'Annulée'
                              ? 'FACTURE & REÇU ANNULÉS'
                              : 'REÇU ANNULÉ'}
                          </p>
                          {(selectedReceipt.cancelledAt ||
                            linkedInvoice?.cancelledAt) && (
                            <p className="font-mono text-red-700">
                              Le{' '}
                              {selectedReceipt.cancelledAt ||
                                linkedInvoice?.cancelledAt}
                            </p>
                          )}
                          {(selectedReceipt.cancellationReason ||
                            linkedInvoice?.cancellationReason) && (
                            <p className="text-red-800">
                              Motif :{' '}
                              {selectedReceipt.cancellationReason ||
                                linkedInvoice?.cancellationReason}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="space-y-1 font-mono text-[10px]">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Facture :</span>
                          <span className="font-semibold text-slate-900">
                            {selectedReceipt.invoiceId}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Réf. :</span>
                          <span className="text-slate-900">
                            {selectedReceipt.referenceCode}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Patient :</span>
                          <span className="font-semibold text-right text-slate-900 truncate">
                            {selectedReceipt.patientName}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Dossier :</span>
                          <span className="text-slate-900">
                            {selectedReceipt.patientId}
                          </span>
                        </div>
                        {linkedInvoice?.doctorName && (
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Praticien :</span>
                            <span className="text-right text-slate-900 truncate">
                              {linkedInvoice.doctorName}
                            </span>
                          </div>
                        )}
                        {selectedReceipt.cashierName && (
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Caissière :</span>
                            <span className="text-right text-slate-900 truncate">
                              {selectedReceipt.cashierName}
                            </span>
                          </div>
                        )}
                        {selectedReceipt.cashierSessionId && (
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Session :</span>
                            <span className="text-right text-slate-900">
                              {selectedReceipt.cashierSessionId}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="border-t border-dashed border-slate-400 pt-2">
                        {linkedInvoice && linkedInvoice.items.length > 0 ? (
                          <table className="w-full text-[10px] font-mono border-collapse">
                            <thead>
                              <tr className="border-b border-dashed border-slate-300 text-slate-500">
                                <th className="py-1 text-left font-semibold">
                                  Désignation
                                </th>
                                <th className="py-1 text-center font-semibold w-8">
                                  Qté
                                </th>
                                <th className="py-1 text-right font-semibold">
                                  Montant
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-dotted divide-slate-200">
                              {linkedInvoice.items.map((item, idx) => (
                                <tr key={`${item.code}-${idx}`}>
                                  <td className="py-1 pr-1 align-top">
                                    <div className="font-semibold text-slate-900">
                                      {item.label}
                                    </div>
                                    <div className="text-[9px] text-slate-500">
                                      {formatCFA(item.unitPrice)} / u.
                                    </div>
                                  </td>
                                  <td className="py-1 text-center align-top tabular-nums">
                                    {item.quantity}
                                  </td>
                                  <td className="py-1 text-right align-top tabular-nums font-semibold whitespace-nowrap">
                                    {formatCFA(item.unitPrice * item.quantity)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : (
                          <div className="text-[10px] space-y-1">
                            <span className="font-semibold text-slate-700 block">
                              Détail prestations :
                            </span>
                            <p className="text-slate-900">
                              {selectedReceipt.itemsSummary}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="border-t border-dashed border-slate-400 pt-2 space-y-1 font-mono tabular-nums text-[10px]">
                        {linkedInvoice && (
                          <>
                            <div className="flex justify-between">
                              <span className="text-slate-600">Sous-total :</span>
                              <span>{formatCFA(linkedInvoice.subtotal)}</span>
                            </div>
                            {linkedInvoice.insuranceAmount > 0 && (
                              <div className="flex justify-between text-slate-600">
                                <span>
                                  Assurance ({linkedInvoice.insuranceCoverageRate}
                                  %) :
                                </span>
                                <span>
                                  -{formatCFA(linkedInvoice.insuranceAmount)}
                                </span>
                              </div>
                            )}
                          </>
                        )}
                        <div className="flex justify-between items-baseline border-y border-dashed border-slate-400 py-1.5 text-[12px] font-bold text-slate-900">
                          <span>NET PAYÉ</span>
                          <span>{formatCFA(selectedReceipt.amountDue)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">Mode :</span>
                          <span className="font-semibold">
                            {selectedReceipt.paymentMethod}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">Reçu :</span>
                          <span>
                            {formatCFA(selectedReceipt.amountReceived)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">Monnaie :</span>
                          <span className="font-semibold">
                            {formatCFA(selectedReceipt.changeReturned)}
                          </span>
                        </div>
                      </div>

                      <div className="border-t border-dashed border-slate-400 pt-2.5 text-center space-y-1">
                        <p className="font-bold text-[10px] uppercase tracking-wider text-slate-800">
                          Merci de votre confiance
                        </p>
                        {documentHeaderConfig.footerLegalNote && (
                          <p className="text-[9px] text-slate-500 leading-tight">
                            {documentHeaderConfig.footerLegalNote}
                          </p>
                        )}
                        <p className="text-[9px] font-mono text-slate-400 pt-1">
                          Format Ticket 80 mm · Visa Caisse
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
          </div>
        </div>
      )}

      {/* SERVICE 3 : GÉRER LES ACTES (CATALOGUE & TARIFS) */}
      {activeSubTab === 'actes' && (
        <MedicalCatalogActsModal
          open
          variant="inline"
          onClose={() => undefined}
          acts={medicalCatalogActs}
          categories={medicalActCategories}
          onAddCategory={onAddMedicalActCategory}
          onRenameCategory={onRenameMedicalActCategory}
          onDeleteCategory={onDeleteMedicalActCategory}
          onAddAct={(act) => {
            onAddMedicalCatalogAct?.(act);
          }}
          onUpdateAct={(updated, previousCode) => {
            onUpdateMedicalCatalogAct?.(updated, previousCode);
            if (selectedActCode === previousCode) {
              setSelectedActCode(updated.code);
              setActSearchInput(`[${updated.code}] ${updated.label}`);
            }
            setDraftItems((prev) =>
              prev.map((item) =>
                item.code === previousCode
                  ? {
                      ...item,
                      code: updated.code,
                      label: updated.label,
                      category: updated.category,
                      unitPrice: updated.defaultPrice,
                    }
                  : item
              )
            );
          }}
        />
      )}

      <MedicalCatalogActsModal
        open={showActsModal}
        onClose={() => setShowActsModal(false)}
        acts={medicalCatalogActs}
        categories={medicalActCategories}
        onAddCategory={onAddMedicalActCategory}
        onRenameCategory={onRenameMedicalActCategory}
        onDeleteCategory={onDeleteMedicalActCategory}
        initialLabel={actsModalInitialLabel}
        initialEditCode={actsModalEditCode}
        onAddAct={(act) => {
          onAddMedicalCatalogAct?.(act);
        }}
        onUpdateAct={(updated, previousCode) => {
          onUpdateMedicalCatalogAct?.(updated, previousCode);
          if (selectedActCode === previousCode) {
            setSelectedActCode(updated.code);
            setActSearchInput(`[${updated.code}] ${updated.label}`);
          }
          setDraftItems((prev) =>
            prev.map((item) =>
              item.code === previousCode
                ? {
                    ...item,
                    code: updated.code,
                    label: updated.label,
                    category: updated.category,
                    unitPrice: updated.defaultPrice,
                  }
                : item
            )
          );
        }}
        onAddActToInvoice={(act) => {
          appendActToDraft(act, actQuantity);
          setSelectedActCode('');
          setActSearchInput('');
          setActQuantity(1);
        }}
      />

      {/* Inline Invoice Cancellation Confirmation Modal */}
      {cancelTargetInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 no-print">
          <form
            onSubmit={handleConfirmCancelInvoice}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 bg-red-50/60">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Annuler la facture {cancelTargetInvoice.id} ?
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {cancelTargetInvoice.patientName} ·{' '}
                    <span className="font-mono font-semibold">
                      {formatCFA(cancelTargetInvoice.patientPayable)}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCancelTargetInvoice(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-700 leading-relaxed">
                {cancelTargetInvoice.status === 'Payée' ? (
                  <>
                    Cette facture a déjà été encaissée
                    {cancelTargetInvoice.receiptId
                      ? ` (reçu ${cancelTargetInvoice.receiptId})`
                      : ''}
                    . Son annulation passera la facture au statut{' '}
                    <strong>Annulée</strong>, marquera le reçu associé comme{' '}
                    <strong>Annulé</strong> et déduira le montant des recettes
                    et encaissements du mois.
                  </>
                ) : (
                  <>
                    Cette facture est actuellement en attente de règlement. Son
                    annulation la passera au statut <strong>Annulée</strong> et
                    la retirera immédiatement de la file d’attente de la Caisse.
                  </>
                )}
              </p>

              <div>
                <label
                  htmlFor="cancel-invoice-reason"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Motif d’annulation (optionnel)
                </label>
                <textarea
                  id="cancel-invoice-reason"
                  rows={2}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Ex. : Erreur de facturation, doublon, désistement du patient..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCancelTargetInvoice(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Conserver la facture
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" />
                Confirmer l’annulation
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirmation Modal: Cancel Cashier Receipt */}
      {cancelTargetReceipt && (() => {
        const linkedSession = cancelTargetReceipt.cashierSessionId
          ? cashierSessions.find(
              (s) => s.id === cancelTargetReceipt.cashierSessionId
            )
          : undefined;
        const isClosedSession = linkedSession?.status === 'Clôturée';
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 no-print">
            <form
              onSubmit={handleConfirmCancelReceipt}
              className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Ban className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Annuler le reçu {cancelTargetReceipt.id}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {cancelTargetReceipt.patientName} · Facture{' '}
                      <span className="font-mono">
                        {cancelTargetReceipt.invoiceId}
                      </span>{' '}
                      ·{' '}
                      <strong className="font-mono">
                        {formatCFA(cancelTargetReceipt.amountDue)}
                      </strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelTargetReceipt(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-xs text-slate-700 leading-relaxed">
                  L’annulation marquera ce reçu comme <strong>Annulé</strong>,
                  déduira le montant ({formatCFA(cancelTargetReceipt.amountDue)}
                  ) des encaissements et replacera la facture{' '}
                  <strong className="font-mono">
                    {cancelTargetReceipt.invoiceId}
                  </strong>{' '}
                  en statut <strong>En attente caisse</strong> afin qu’elle
                  puisse être ré-encaissée si nécessaire.
                </p>

                {isClosedSession && (
                  <div className="px-3 py-2 bg-amber-50 border border-amber-300 rounded-lg text-[11px] text-amber-900">
                    Attention : ce reçu est rattaché à une session déjà clôturée
                    ({linkedSession?.id}). L’annulation sera tracée dans le
                    journal des reçus.
                  </div>
                )}

                <div>
                  <label
                    htmlFor="cancel-receipt-reason"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Motif d’annulation (optionnel)
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[
                      'Erreur de mode de paiement',
                      'Erreur de montant saisi',
                      'Double encaissement',
                      'Remboursement patient',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCancelReceiptReason(preset)}
                        className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                          cancelReceiptReason === preset
                            ? 'bg-red-50 border-red-400 text-red-800'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <textarea
                    id="cancel-receipt-reason"
                    rows={2}
                    value={cancelReceiptReason}
                    onChange={(e) => setCancelReceiptReason(e.target.value)}
                    placeholder="Ex. : Erreur de mode de paiement, erreur de saisie..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCancelTargetReceipt(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Conserver le reçu
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  Confirmer l’annulation
                </button>
              </div>
            </form>
          </div>
        );
      })()}
    </div>
  );
};
