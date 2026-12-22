import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  CheckCircle2,
  Download,
  Eye,
  FilePlus,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActiveUserProfile,
  DocumentHeaderConfig,
  InsuranceBordereau,
  InsuranceBordereauItem,
  InsuranceBordereauPayment,
  InsuranceBordereauStatus,
  InsuranceProvider,
  Patient,
  PharmacyInvoice,
} from '../types/gcsante';
import { formatCFA } from '../data/initialData';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';
import { exportInsuranceBordereauPdf } from '../utils/pharmacyPdfExport';

interface PharmacyInsuranceBordereauViewProps {
  activeUser: ActiveUserProfile;
  documentHeaderConfig: DocumentHeaderConfig;
  insuranceProviders: InsuranceProvider[];
  patients: Patient[];
  pharmacyInvoices: PharmacyInvoice[];
  bordereaux: InsuranceBordereau[];
  onCreateBordereau: (bordereau: InsuranceBordereau) => void;
  onRecordPayment: (
    bordereauId: string,
    payment: InsuranceBordereauPayment
  ) => void;
  onDeleteBordereau: (bordereauId: string) => void;
}

const NO_INSURANCE_LABELS = new Set([
  '',
  'aucune',
  'sans assurance',
  'particulier',
  'non assuré',
  'paiement direct',
  'aucune (paiement direct)',
]);

function normalizeLabel(raw?: string | null): string {
  return (raw || '').trim().toLowerCase();
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getFirstDayOfMonthIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
}

export const PharmacyInsuranceBordereauView: React.FC<
  PharmacyInsuranceBordereauViewProps
> = ({
  activeUser,
  documentHeaderConfig,
  insuranceProviders,
  patients,
  pharmacyInvoices,
  bordereaux,
  onCreateBordereau,
  onRecordPayment,
  onDeleteBordereau,
}) => {
  const [viewMode, setViewMode] = useState<'suivi' | 'nouveau'>('suivi');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [providerFilter, setProviderFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | InsuranceBordereauStatus
  >('ALL');
  const [notice, setNotice] = useState<string | null>(null);

  // Builder state
  const [selectedProviderName, setSelectedProviderName] = useState<string>('');
  const [periodStart, setPeriodStart] = useState<string>(getFirstDayOfMonthIso());
  const [periodEnd, setPeriodEnd] = useState<string>(getTodayIso());
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([]);
  const [builderNotes, setBuilderNotes] = useState<string>('');

  // Preview modal state
  const [previewBordereauId, setPreviewBordereauId] = useState<string | null>(
    null
  );

  // Payment modal state
  const [paymentTargetId, setPaymentTargetId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(getTodayIso());
  const [paymentMethod, setPaymentMethod] =
    useState<InsuranceBordereauPayment['method']>('Virement');
  const [paymentReference, setPaymentReference] = useState<string>('');
  const [paymentNote, setPaymentNote] = useState<string>('');
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Delete confirmation modal state
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const patientMap = useMemo(() => {
    const map = new Map<string, Patient>();
    for (const p of patients) {
      map.set(p.id, p);
    }
    return map;
  }, [patients]);

  const billedInvoiceIds = useMemo(() => {
    const set = new Set<string>();
    for (const b of bordereaux) {
      for (const item of b.items) {
        set.add(item.pharmacyInvoiceId);
      }
    }
    return set;
  }, [bordereaux]);

  const resolveInvoiceProvider = (inv: PharmacyInvoice): string => {
    const snapshot = (inv.insuranceProvider || '').trim();
    if (snapshot) return snapshot;
    const pat = patientMap.get(inv.patientId);
    return (pat?.insuranceProvider || '').trim();
  };

  const resolveInvoiceInsuranceNumber = (inv: PharmacyInvoice): string => {
    const snapshot = (inv.insuranceNumber || '').trim();
    if (snapshot) return snapshot;
    const pat = patientMap.get(inv.patientId);
    return (pat?.insuranceNumber || '').trim();
  };

  // All pharmacy invoices with an insurance share not yet assigned to any bordereau
  const allEligibleInvoices = useMemo(() => {
    return pharmacyInvoices.filter((inv) => {
      if (inv.status === 'Non validée' || inv.status === 'Annulée') return false;
      if (inv.insuranceAmount <= 0) return false;
      if (billedInvoiceIds.has(inv.id)) return false;
      const provider = resolveInvoiceProvider(inv);
      if (NO_INSURANCE_LABELS.has(normalizeLabel(provider))) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pharmacyInvoices, billedInvoiceIds, patientMap]);

  // Distinct provider names across configured insurers, existing bordereaux, and eligible invoices
  const allProviderNames = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of insuranceProviders) {
      const name = p.name.trim();
      if (!name || NO_INSURANCE_LABELS.has(normalizeLabel(name))) continue;
      seen.set(normalizeLabel(name), name);
    }
    for (const inv of allEligibleInvoices) {
      const name = resolveInvoiceProvider(inv);
      if (!name || NO_INSURANCE_LABELS.has(normalizeLabel(name))) continue;
      if (!seen.has(normalizeLabel(name))) {
        seen.set(normalizeLabel(name), name);
      }
    }
    for (const b of bordereaux) {
      const name = b.insuranceProviderName.trim();
      if (!name) continue;
      if (!seen.has(normalizeLabel(name))) {
        seen.set(normalizeLabel(name), name);
      }
    }
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'fr'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insuranceProviders, allEligibleInvoices, bordereaux]);

  const getProviderMeta = (name: string): InsuranceProvider | undefined => {
    const norm = normalizeLabel(name);
    return insuranceProviders.find((p) => normalizeLabel(p.name) === norm);
  };

  // Per-insurer summary rows
  const providerSummaries = useMemo(() => {
    return allProviderNames.map((name) => {
      const norm = normalizeLabel(name);
      const matchingBordereaux = bordereaux.filter(
        (b) => normalizeLabel(b.insuranceProviderName) === norm
      );
      const totalToRecover = matchingBordereaux.reduce(
        (sum, b) => sum + b.totalInsuranceAmount,
        0
      );
      const totalPaid = matchingBordereaux.reduce(
        (sum, b) => sum + b.amountPaid,
        0
      );
      const balanceDue = Math.max(0, totalToRecover - totalPaid);
      const pendingInvoices = allEligibleInvoices.filter(
        (inv) => normalizeLabel(resolveInvoiceProvider(inv)) === norm
      );
      const pendingAmount = pendingInvoices.reduce(
        (sum, inv) => sum + inv.insuranceAmount,
        0
      );
      const recoveryRate =
        totalToRecover > 0 ? Math.round((totalPaid / totalToRecover) * 100) : 0;
      return {
        name,
        code: getProviderMeta(name)?.code,
        bordereauxCount: matchingBordereaux.length,
        totalToRecover,
        totalPaid,
        balanceDue,
        pendingCount: pendingInvoices.length,
        pendingAmount,
        recoveryRate,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allProviderNames, bordereaux, allEligibleInvoices, insuranceProviders]);

  // Global KPI totals
  const globalTotals = useMemo(() => {
    const totalToRecover = bordereaux.reduce(
      (sum, b) => sum + b.totalInsuranceAmount,
      0
    );
    const totalPaid = bordereaux.reduce((sum, b) => sum + b.amountPaid, 0);
    const balanceDue = Math.max(0, totalToRecover - totalPaid);
    return {
      totalToRecover,
      totalPaid,
      balanceDue,
      count: bordereaux.length,
      pendingInvoicesCount: allEligibleInvoices.length,
    };
  }, [bordereaux, allEligibleInvoices]);

  // Eligible invoices matching current builder selection
  const builderCandidateInvoices = useMemo(() => {
    if (!selectedProviderName) return [];
    const normProvider = normalizeLabel(selectedProviderName);
    return allEligibleInvoices
      .filter((inv) => {
        if (normalizeLabel(resolveInvoiceProvider(inv)) !== normProvider) {
          return false;
        }
        const invDate = inv.createdAt.slice(0, 10);
        if (periodStart && invDate < periodStart) return false;
        if (periodEnd && invDate > periodEnd) return false;
        return true;
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProviderName, periodStart, periodEnd, allEligibleInvoices]);

  const handleOpenNewForProvider = (providerName?: string) => {
    const chosen = providerName || '';
    setSelectedProviderName(chosen);
    const start = getFirstDayOfMonthIso();
    const end = getTodayIso();
    setPeriodStart(start);
    setPeriodEnd(end);
    setBuilderNotes('');
    setNotice(null);
    if (chosen) {
      const norm = normalizeLabel(chosen);
      const matches = allEligibleInvoices
        .filter((inv) => normalizeLabel(resolveInvoiceProvider(inv)) === norm)
        .map((inv) => inv.id);
      // Adjust period start automatically if older unbilled invoices exist
      const dates = allEligibleInvoices
        .filter((inv) => normalizeLabel(resolveInvoiceProvider(inv)) === norm)
        .map((inv) => inv.createdAt.slice(0, 10))
        .sort();
      if (dates.length > 0 && dates[0] < start) {
        setPeriodStart(dates[0]);
      }
      if (dates.length > 0 && dates[dates.length - 1] > end) {
        setPeriodEnd(dates[dates.length - 1]);
      }
      setSelectedInvoiceIds(matches);
    } else {
      setSelectedInvoiceIds([]);
    }
    setViewMode('nouveau');
  };

  const handleSelectProviderInBuilder = (name: string) => {
    setSelectedProviderName(name);
    if (!name) {
      setSelectedInvoiceIds([]);
      return;
    }
    const norm = normalizeLabel(name);
    const matched = allEligibleInvoices.filter(
      (inv) => normalizeLabel(resolveInvoiceProvider(inv)) === norm
    );
    const dates = matched.map((inv) => inv.createdAt.slice(0, 10)).sort();
    const nextStart = dates.length > 0 ? dates[0] : getFirstDayOfMonthIso();
    const nextEnd =
      dates.length > 0 ? dates[dates.length - 1] : getTodayIso();
    setPeriodStart(nextStart);
    setPeriodEnd(nextEnd);
    setSelectedInvoiceIds(matched.map((inv) => inv.id));
  };

  const toggleInvoiceSelection = (invoiceId: string) => {
    setSelectedInvoiceIds((prev) =>
      prev.includes(invoiceId)
        ? prev.filter((id) => id !== invoiceId)
        : [...prev, invoiceId]
    );
  };

  const selectedCandidateInvoices = builderCandidateInvoices.filter((inv) =>
    selectedInvoiceIds.includes(inv.id)
  );
  const selectedTotalInvoicesAmount = selectedCandidateInvoices.reduce(
    (sum, inv) => sum + inv.subtotal,
    0
  );
  const selectedTotalInsuranceAmount = selectedCandidateInvoices.reduce(
    (sum, inv) => sum + inv.insuranceAmount,
    0
  );

  const getNextBordereauId = (): string => {
    const year = new Date().getFullYear();
    const maxNum = bordereaux.reduce((max, b) => {
      const lastPart = parseInt(b.id.split('-').pop() || '0', 10);
      return Number.isNaN(lastPart) ? max : Math.max(max, lastPart);
    }, 0);
    return `BDA-${year}-${String(maxNum + 1).padStart(3, '0')}`;
  };

  const handleGenerateBordereau = () => {
    if (!selectedProviderName || selectedCandidateInvoices.length === 0) return;
    const providerMeta = getProviderMeta(selectedProviderName);
    const items: InsuranceBordereauItem[] = selectedCandidateInvoices.map(
      (inv) => ({
        pharmacyInvoiceId: inv.id,
        invoiceDate: inv.createdAt,
        patientId: inv.patientId,
        patientName: inv.patientName,
        insuranceNumber: resolveInvoiceInsuranceNumber(inv),
        subtotal: inv.subtotal,
        coverageRate: inv.insuranceCoverageRate,
        insuranceAmount: inv.insuranceAmount,
        patientPayable: inv.patientPayable,
        receiptId: inv.pharmacyReceiptId,
      })
    );
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const bordereau: InsuranceBordereau = {
      id: getNextBordereauId(),
      insuranceProviderName: selectedProviderName,
      insuranceProviderId: providerMeta?.id,
      periodStart: periodStart || items[0].invoiceDate.slice(0, 10),
      periodEnd:
        periodEnd || items[items.length - 1].invoiceDate.slice(0, 10),
      createdAt: nowStr,
      createdBy: `${activeUser.fullName} (${activeUser.counterLabel})`,
      items,
      totalInvoiceAmount: selectedTotalInvoicesAmount,
      totalInsuranceAmount: selectedTotalInsuranceAmount,
      amountPaid: 0,
      balanceDue: selectedTotalInsuranceAmount,
      payments: [],
      status: 'Émis / En attente',
      ...(builderNotes.trim() ? { notes: builderNotes.trim() } : {}),
    };
    onCreateBordereau(bordereau);
    setSelectedInvoiceIds([]);
    setBuilderNotes('');
    setViewMode('suivi');
    setPreviewBordereauId(bordereau.id);
    setNotice(
      `Bordereau ${bordereau.id} généré pour ${bordereau.insuranceProviderName} (${bordereau.items.length} facture(s) — ${formatCFA(bordereau.totalInsuranceAmount)}).`
    );
  };

  // Filtered bordereaux list
  const filteredBordereaux = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bordereaux.filter((b) => {
      if (
        providerFilter !== 'ALL' &&
        normalizeLabel(b.insuranceProviderName) !==
          normalizeLabel(providerFilter)
      ) {
        return false;
      }
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (q) {
        const hit =
          b.id.toLowerCase().includes(q) ||
          b.insuranceProviderName.toLowerCase().includes(q) ||
          b.items.some(
            (it) =>
              it.patientName.toLowerCase().includes(q) ||
              it.pharmacyInvoiceId.toLowerCase().includes(q) ||
              it.insuranceNumber.toLowerCase().includes(q)
          );
        if (!hit) return false;
      }
      return true;
    });
  }, [bordereaux, providerFilter, statusFilter, searchQuery]);

  const previewBordereau = previewBordereauId
    ? bordereaux.find((b) => b.id === previewBordereauId) || null
    : null;
  const paymentTarget = paymentTargetId
    ? bordereaux.find((b) => b.id === paymentTargetId) || null
    : null;
  const deleteTarget = deleteTargetId
    ? bordereaux.find((b) => b.id === deleteTargetId) || null
    : null;

  const openPaymentModal = (bordereau: InsuranceBordereau) => {
    setPaymentTargetId(bordereau.id);
    setPaymentAmount(String(bordereau.balanceDue));
    setPaymentDate(getTodayIso());
    setPaymentMethod('Virement');
    setPaymentReference('');
    setPaymentNote('');
    setPaymentError(null);
  };

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentTarget) return;
    const parsed = Number(paymentAmount.replace(/\s+/g, '').replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setPaymentError('Saisissez un montant réglé supérieur à 0 FCFA.');
      return;
    }
    const rounded = Math.round(parsed);
    if (rounded > paymentTarget.balanceDue) {
      setPaymentError(
        `Le montant ne peut pas dépasser le reste dû (${formatCFA(
          paymentTarget.balanceDue
        )}).`
      );
      return;
    }
    const payment: InsuranceBordereauPayment = {
      id: `REG-${Date.now()}`,
      date: paymentDate || getTodayIso(),
      amount: rounded,
      method: paymentMethod,
      ...(paymentReference.trim() ? { reference: paymentReference.trim() } : {}),
      ...(paymentNote.trim() ? { note: paymentNote.trim() } : {}),
      recordedBy: activeUser.fullName,
    };
    onRecordPayment(paymentTarget.id, payment);
    setNotice(
      `Règlement de ${formatCFA(rounded)} enregistré pour ${paymentTarget.id} (${paymentTarget.insuranceProviderName}).`
    );
    setPaymentTargetId(null);
    setPaymentError(null);
  };

  const statusBadgeClass = (status: InsuranceBordereauStatus) => {
    if (status === 'Réglé') {
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    }
    if (status === 'Partiellement réglé') {
      return 'bg-amber-50 text-amber-900 border-amber-200';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">
            Total à recouvrer
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatCFA(globalTotals.totalToRecover)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">
            Montant réglé assurances
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {formatCFA(globalTotals.totalPaid)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">
            Reste à recouvrer
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {formatCFA(globalTotals.balanceDue)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">
            Bordereaux / Factures en attente
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {globalTotals.count}{' '}
            <span className="text-xs font-sans font-medium text-slate-500">
              ({globalTotals.pendingInvoicesCount} à facturer)
            </span>
          </p>
        </div>
      </div>

      {/* Action / Mode bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode('suivi')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              viewMode === 'suivi'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Suivi & Bordereaux
          </button>
          <button
            type="button"
            onClick={() => handleOpenNewForProvider()}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              viewMode === 'nouveau'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Nouveau bordereau
          </button>
        </div>

        {viewMode === 'suivi' && (
          <button
            type="button"
            onClick={() => handleOpenNewForProvider()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Générer un bordereau
          </button>
        )}
      </div>

      {notice && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 text-xs text-emerald-950 no-print">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="font-medium">{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ====================================================================
          TAB 1 : SUIVI PAR ASSURANCE & LISTE DES BORDEREAUX
          ==================================================================== */}
      {viewMode === 'suivi' && (
        <div className="space-y-6 no-print">
          {/* Per-insurer recovery table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-teal-700 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">
                Situation par maison d’assurance
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Maison d’assurance</th>
                    <th className="py-2.5 px-3 text-right">Factures en attente</th>
                    <th className="py-2.5 px-3 text-right">Bordereaux</th>
                    <th className="py-2.5 px-3 text-right">À recouvrer</th>
                    <th className="py-2.5 px-3 text-right">Montant réglé</th>
                    <th className="py-2.5 px-3 text-right">Reste dû</th>
                    <th className="py-2.5 px-3 w-36">Recouvrement</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {providerSummaries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-slate-500"
                      >
                        Aucune maison d’assurance enregistrée.
                      </td>
                    </tr>
                  ) : (
                    providerSummaries.map((row) => (
                      <tr key={row.name} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">
                            {row.name}
                          </div>
                          {row.code && (
                            <div className="text-[11px] font-mono text-slate-500">
                              {row.code}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {row.pendingCount > 0 ? (
                            <span className="text-teal-800 font-semibold">
                              {row.pendingCount} ({formatCFA(row.pendingAmount)})
                            </span>
                          ) : (
                            <span className="text-slate-400">0</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                          {row.bordereauxCount}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatCFA(row.totalToRecover)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                          {formatCFA(row.totalPaid)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-amber-700">
                          {formatCFA(row.balanceDue)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <progress
                              max={100}
                              value={Math.min(100, row.recoveryRate)}
                              className="flex-1 h-1.5 w-full rounded-full overflow-hidden accent-emerald-600 [&::-webkit-progress-bar]:bg-slate-200 [&::-webkit-progress-value]:bg-emerald-600 [&::-moz-progress-bar]:bg-emerald-600"
                            />
                            <span className="font-mono tabular-nums text-[11px] text-slate-600 w-9 text-right">
                              {row.recoveryRate}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            disabled={row.pendingCount === 0}
                            onClick={() => handleOpenNewForProvider(row.name)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 disabled:opacity-40 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
                          >
                            <FilePlus className="w-3.5 h-3.5 shrink-0" />
                            Générer
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Issued bordereaux list */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Bordereaux émis ({filteredBordereaux.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="N°, assurance, patient..."
                    className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 w-48"
                  />
                </div>
                <select
                  value={providerFilter}
                  onChange={(e) => setProviderFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="ALL">Toutes assurances</option>
                  {allProviderNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as 'ALL' | InsuranceBordereauStatus
                    )
                  }
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="ALL">Tous statuts</option>
                  <option value="Émis / En attente">Émis / En attente</option>
                  <option value="Partiellement réglé">
                    Partiellement réglé
                  </option>
                  <option value="Réglé">Réglé</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-4">N° Bordereau</th>
                    <th className="py-2.5 px-3">Assurance</th>
                    <th className="py-2.5 px-3">Période</th>
                    <th className="py-2.5 px-3 text-right">Factures</th>
                    <th className="py-2.5 px-3 text-right">À recouvrer</th>
                    <th className="py-2.5 px-3 text-right">Réglé</th>
                    <th className="py-2.5 px-3 text-right">Reste dû</th>
                    <th className="py-2.5 px-3">Statut</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredBordereaux.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-8 text-center text-slate-500"
                      >
                        Aucun bordereau émis pour le moment.
                      </td>
                    </tr>
                  ) : (
                    filteredBordereaux.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono tabular-nums">
                          <div className="font-bold text-slate-900">{b.id}</div>
                          <div className="text-[11px] text-slate-500">
                            {b.createdAt}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-900">
                          {b.insuranceProviderName}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-[11px] text-slate-600">
                          {b.periodStart} → {b.periodEnd}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {b.items.length}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatCFA(b.totalInsuranceAmount)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                          {formatCFA(b.amountPaid)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-amber-700">
                          {formatCFA(b.balanceDue)}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex px-2 py-0.5 text-[11px] font-semibold rounded-md border whitespace-nowrap ${statusBadgeClass(
                              b.status
                            )}`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewBordereauId(b.id)}
                              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                              title="Voir / Imprimer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                exportInsuranceBordereauPdf(
                                  b,
                                  documentHeaderConfig,
                                  getProviderMeta(b.insuranceProviderName)
                                )
                              }
                              className="p-1.5 text-teal-700 hover:text-teal-900 hover:bg-teal-50 rounded-md cursor-pointer"
                              title="Exporter en PDF"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            {b.balanceDue > 0 && (
                              <button
                                type="button"
                                onClick={() => openPaymentModal(b)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer whitespace-nowrap"
                              >
                                <Banknote className="w-3.5 h-3.5 shrink-0" />
                                Régler
                              </button>
                            )}
                            {b.payments.length === 0 && (
                              <button
                                type="button"
                                onClick={() => setDeleteTargetId(b.id)}
                                className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-md cursor-pointer"
                                title="Supprimer ce bordereau"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          TAB 2 : GÉNÉRER UN NOUVEAU BORDEREAU
          ==================================================================== */}
      {viewMode === 'nouveau' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 no-print">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Maison d’assurance *
              </label>
              <select
                value={selectedProviderName}
                onChange={(e) => handleSelectProviderInBuilder(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">Sélectionner une assurance...</option>
                {allProviderNames.map((name) => {
                  const count = allEligibleInvoices.filter(
                    (inv) =>
                      normalizeLabel(resolveInvoiceProvider(inv)) ===
                      normalizeLabel(name)
                  ).length;
                  return (
                    <option key={name} value={name}>
                      {name} ({count} facture(s) à bordereauter)
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Du
              </label>
              <input
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Au
              </label>
              <input
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">
                Factures Pharmacie éligibles ({builderCandidateInvoices.length})
              </span>
              {builderCandidateInvoices.length > 0 && (
                <div className="flex items-center gap-3 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedInvoiceIds(
                        builderCandidateInvoices.map((i) => i.id)
                      )
                    }
                    className="font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Tout sélectionner
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedInvoiceIds([])}
                    className="font-medium text-slate-600 hover:underline cursor-pointer"
                  >
                    Tout décocher
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/60 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-2 px-3 w-10 text-center">Incl.</th>
                    <th className="py-2 px-3">N° Facture</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Patient</th>
                    <th className="py-2 px-3">N° Assuré</th>
                    <th className="py-2 px-3 text-right">Total Ord.</th>
                    <th className="py-2 px-3 text-center">Taux</th>
                    <th className="py-2 px-4 text-right">Part Assurance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {!selectedProviderName ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-slate-500"
                      >
                        Sélectionnez une maison d’assurance pour afficher les
                        factures à recouvrer.
                      </td>
                    </tr>
                  ) : builderCandidateInvoices.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-slate-500"
                      >
                        Aucune facture pharmacie éligible non bordereautée sur
                        cette période pour {selectedProviderName}.
                      </td>
                    </tr>
                  ) : (
                    builderCandidateInvoices.map((inv) => {
                      const checked = selectedInvoiceIds.includes(inv.id);
                      return (
                        <tr
                          key={inv.id}
                          className={
                            checked ? 'bg-teal-50/40' : 'hover:bg-slate-50'
                          }
                        >
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleInvoiceSelection(inv.id)}
                              className="w-4 h-4 accent-teal-700 cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                            {inv.id}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                            {inv.createdAt.slice(0, 10)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-medium text-slate-900">
                              {inv.patientName}
                            </span>{' '}
                            <span className="text-[11px] font-mono text-slate-500">
                              ({inv.patientId})
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                            {resolveInvoiceInsuranceNumber(inv) || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatCFA(inv.subtotal)}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                            {inv.insuranceCoverageRate}%
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-teal-800">
                            {formatCFA(inv.insuranceAmount)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-7">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Observations (facultatif)
              </label>
              <input
                type="text"
                value={builderNotes}
                onChange={(e) => setBuilderNotes(e.target.value)}
                placeholder="Ex: Dépôt physique mensuel, référence courrier..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex items-center justify-between gap-4">
              <div className="text-xs space-y-0.5">
                <div className="text-slate-600">
                  Factures retenues :{' '}
                  <strong className="font-mono text-slate-900">
                    {selectedCandidateInvoices.length}
                  </strong>
                </div>
                <div className="text-slate-600">
                  Total ordonnances :{' '}
                  <strong className="font-mono text-slate-900">
                    {formatCFA(selectedTotalInvoicesAmount)}
                  </strong>
                </div>
              </div>
              <div className="text-right">
                <span className="block text-[11px] text-slate-500">
                  Part assurance
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-teal-800">
                  {formatCFA(selectedTotalInsuranceAmount)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setViewMode('suivi')}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={
                !selectedProviderName || selectedCandidateInvoices.length === 0
              }
              onClick={handleGenerateBordereau}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              <FilePlus className="w-4 h-4 shrink-0" />
              Générer le bordereau
            </button>
          </div>
        </div>
      )}

      {/* ====================================================================
          PREVIEW / PRINT MODAL
          ==================================================================== */}
      {previewBordereau && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-start justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0 print:block">
          <div className="bg-white rounded-xl max-w-4xl w-full shadow-2xl border border-slate-200 my-4 print:my-0 print:border-0 print:shadow-none print:max-w-none">
            <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 no-print">
              <div className="font-semibold text-sm text-slate-900">
                Bordereau {previewBordereau.id} —{' '}
                {previewBordereau.insuranceProviderName}
              </div>
              <div className="flex items-center gap-2">
                {previewBordereau.balanceDue > 0 && (
                  <button
                    type="button"
                    onClick={() => openPaymentModal(previewBordereau)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    Enregistrer règlement
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    exportInsuranceBordereauPdf(
                      previewBordereau,
                      documentHeaderConfig,
                      getProviderMeta(previewBordereau.insuranceProviderName)
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exporter PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimer
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewBordereauId(null)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <PrintableDocumentHeader
                config={documentHeaderConfig}
                serviceSubtitle="Service Pharmacie — Recouvrement Assurances"
                documentTitle={`BORDEREAU ${previewBordereau.id}`}
                documentDateLabel={`Émis le ${previewBordereau.createdAt}`}
                documentExtraLine={`Statut : ${previewBordereau.status}`}
              />

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                    Maison d’assurance
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {previewBordereau.insuranceProviderName}
                  </p>
                  {(() => {
                    const meta = getProviderMeta(
                      previewBordereau.insuranceProviderName
                    );
                    if (!meta) return null;
                    return (
                      <p className="text-slate-600 font-mono text-[11px]">
                        {[meta.code, meta.phone, meta.email]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    );
                  })()}
                  <p className="text-slate-600">
                    Période :{' '}
                    <strong className="font-mono text-slate-900">
                      {previewBordereau.periodStart} →{' '}
                      {previewBordereau.periodEnd}
                    </strong>
                  </p>
                </div>
                <div className="sm:text-right space-y-1 font-mono tabular-nums">
                  <p className="text-slate-600">
                    Total à recouvrer :{' '}
                    <strong className="text-slate-900">
                      {formatCFA(previewBordereau.totalInsuranceAmount)}
                    </strong>
                  </p>
                  <p className="text-emerald-700">
                    Déjà réglé :{' '}
                    <strong>{formatCFA(previewBordereau.amountPaid)}</strong>
                  </p>
                  <p
                    className={
                      previewBordereau.balanceDue > 0
                        ? 'text-amber-700 font-bold'
                        : 'text-emerald-700 font-bold'
                    }
                  >
                    Reste dû : {formatCFA(previewBordereau.balanceDue)}
                  </p>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white text-[11px]">
                      <th className="py-2 px-3">N° Facture</th>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Patient</th>
                      <th className="py-2 px-3">N° Assuré</th>
                      <th className="py-2 px-3 text-right">Total Ord.</th>
                      <th className="py-2 px-2 text-center">Taux</th>
                      <th className="py-2 px-3 text-right">Part Assurance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {previewBordereau.items.map((it) => (
                      <tr key={it.pharmacyInvoiceId}>
                        <td className="py-2 px-3 font-mono font-semibold text-slate-900">
                          {it.pharmacyInvoiceId}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                          {it.invoiceDate.slice(0, 10)}
                        </td>
                        <td className="py-2 px-3">
                          {it.patientName}{' '}
                          <span className="text-[11px] font-mono text-slate-500">
                            ({it.patientId})
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                          {it.insuranceNumber || '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {formatCFA(it.subtotal)}
                        </td>
                        <td className="py-2 px-2 text-center font-mono tabular-nums">
                          {it.coverageRate}%
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-teal-800">
                          {formatCFA(it.insuranceAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                      <td colSpan={4} className="py-2 px-3">
                        TOTAL ({previewBordereau.items.length} factures)
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        {formatCFA(previewBordereau.totalInvoiceAmount)}
                      </td>
                      <td />
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-teal-900">
                        {formatCFA(previewBordereau.totalInsuranceAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {previewBordereau.notes && (
                <p className="text-xs italic text-slate-600">
                  Observations : {previewBordereau.notes}
                </p>
              )}

              {previewBordereau.payments.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Règlements enregistrés ({previewBordereau.payments.length})
                  </h3>
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-emerald-50 border-b border-emerald-200 text-[11px] font-semibold text-emerald-900">
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3">Mode</th>
                          <th className="py-2 px-3">Référence</th>
                          <th className="py-2 px-3">Enregistré par</th>
                          <th className="py-2 px-3 text-right">Montant</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {previewBordereau.payments.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2 px-3 font-mono text-[11px]">
                              {p.date}
                            </td>
                            <td className="py-2 px-3">{p.method}</td>
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                              {p.reference || '—'}
                              {p.note ? ` (${p.note})` : ''}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {p.recordedBy}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                              {formatCFA(p.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-6 pt-8 text-xs text-slate-700">
                <div className="border-t border-slate-400 pt-2">
                  <p className="font-semibold">Service Facturation Pharmacie</p>
                  <p className="text-[11px] text-slate-500">
                    {previewBordereau.createdBy}
                  </p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p className="font-semibold">Direction / Comptabilité</p>
                  <p className="text-[11px] text-slate-500">
                    Suivi recouvrement
                  </p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p className="font-semibold">Accusé Maison d’Assurance</p>
                  <p className="text-[11px] text-slate-500">
                    Cachet & signature
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          RECORD PAYMENT MODAL
          ==================================================================== */}
      {paymentTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 no-print">
          <form
            onSubmit={handleSubmitPayment}
            className="bg-white rounded-xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Enregistrer un règlement assurance
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {paymentTarget.id} · {paymentTarget.insuranceProviderName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentTargetId(null)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
                <div>
                  <span className="block font-sans text-slate-500">Total</span>
                  <strong className="text-slate-900">
                    {formatCFA(paymentTarget.totalInsuranceAmount)}
                  </strong>
                </div>
                <div>
                  <span className="block font-sans text-slate-500">Réglé</span>
                  <strong className="text-emerald-700">
                    {formatCFA(paymentTarget.amountPaid)}
                  </strong>
                </div>
                <div className="text-right">
                  <span className="block font-sans text-slate-500">Reste</span>
                  <strong className="text-amber-700">
                    {formatCFA(paymentTarget.balanceDue)}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Montant réglé (FCFA) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={paymentTarget.balanceDue}
                    required
                    value={paymentAmount}
                    onChange={(e) => {
                      setPaymentAmount(e.target.value);
                      setPaymentError(null);
                    }}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Date de règlement *
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Mode de paiement
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(
                        e.target.value as InsuranceBordereauPayment['method']
                      )
                    }
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="Virement">Virement</option>
                    <option value="Chèque">Chèque</option>
                    <option value="Espèces">Espèces</option>
                    <option value="Mobile Money">Mobile Money</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Référence (chèque / virement)
                  </label>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="Ex: VIR-2026-014"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Note (facultatif)
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="Ex: Règlement partiel tranche 1..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              {paymentError && (
                <p className="text-red-700 font-medium">{paymentError}</p>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPaymentTargetId(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
              >
                <Banknote className="w-3.5 h-3.5" />
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ====================================================================
          DELETE CONFIRMATION MODAL
          ==================================================================== */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl max-w-sm w-full shadow-2xl border border-slate-200 p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              Supprimer le bordereau {deleteTarget.id} ?
            </h3>
            <p className="text-xs text-slate-600">
              Les {deleteTarget.items.length} facture(s) rattachée(s) à{' '}
              <strong>{deleteTarget.insuranceProviderName}</strong> redeviendront
              disponibles pour un prochain bordereau.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTargetId(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteBordereau(deleteTarget.id);
                  if (previewBordereauId === deleteTarget.id) {
                    setPreviewBordereauId(null);
                  }
                  setDeleteTargetId(null);
                }}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
