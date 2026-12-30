import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  BedDouble,
  CreditCard,
  Download,
  FileText,
  Pill,
  Users,
} from 'lucide-react';
import {
  Admission,
  Appointment,
  Invoice,
  MedicationBatch,
  MonthlyActivityStat,
  NavigationTab,
  PharmacyInvoice,
  PharmacyReceipt,
  Receipt,
} from '../types/gcsante';
import { formatCFA } from '../data/initialData';

interface DashboardModuleProps {
  monthlyStats: MonthlyActivityStat[];
  admissions: Admission[];
  appointments: Appointment[];
  invoices: Invoice[];
  receipts?: Receipt[];
  pharmacyInvoices?: PharmacyInvoice[];
  pharmacyReceipts?: PharmacyReceipt[];
  medications: MedicationBatch[];
  onNavigate: (tab: NavigationTab) => void;
}

const MONTH_NAMES_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

const MONTH_SHORTS_FR = [
  'Jan',
  'Fév',
  'Mar',
  'Avr',
  'Mai',
  'Juin',
  'Juil',
  'Aoû',
  'Sep',
  'Oct',
  'Nov',
  'Déc',
];

function extractMonthKey(dateStr: string | undefined | null): string | null {
  if (!dateStr) return null;
  const match = dateStr.trim().match(/^(\d{4}-\d{2})/);
  return match ? match[1] : null;
}

function formatMonthLabel(monthKey: string): { label: string; short: string } {
  const match = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return { label: monthKey, short: monthKey };
  const year = match[1];
  const monthIdx = Math.max(0, Math.min(11, Number(match[2]) - 1));
  return {
    label: `${MONTH_NAMES_FR[monthIdx]} ${year}`,
    short: `${MONTH_SHORTS_FR[monthIdx]} ${year.slice(2)}`,
  };
}

interface CancelledAuditEntry {
  key: string;
  kind: 'Facture BE' | 'Reçu BE' | 'Facture Ph.' | 'Reçu Ph.';
  referenceId: string;
  patientName: string;
  amount: number;
  cancelledAt: string;
  cancelledBy?: string;
  reason?: string;
  targetTab: NavigationTab;
}

export const DashboardModule: React.FC<DashboardModuleProps> = ({
  monthlyStats,
  admissions,
  appointments,
  invoices,
  receipts = [],
  pharmacyInvoices = [],
  pharmacyReceipts = [],
  medications,
  onNavigate,
}) => {
  const defaultMonthKey = useMemo(() => {
    const keys = new Set<string>();
    monthlyStats.forEach((m) => keys.add(m.monthKey));
    invoices.forEach((i) => {
      const k = extractMonthKey(i.createdAt);
      if (k) keys.add(k);
    });
    receipts.forEach((r) => {
      const k = extractMonthKey(r.paidAt);
      if (k) keys.add(k);
    });
    pharmacyInvoices.forEach((i) => {
      const k = extractMonthKey(i.createdAt);
      if (k) keys.add(k);
    });
    pharmacyReceipts.forEach((r) => {
      const k = extractMonthKey(r.paidAt);
      if (k) keys.add(k);
    });
    appointments.forEach((a) => {
      const k = extractMonthKey(a.date);
      if (k) keys.add(k);
    });
    admissions.forEach((a) => {
      const k = extractMonthKey(a.admissionDate);
      if (k) keys.add(k);
    });
    const sorted = Array.from(keys).sort();
    return (
      sorted[sorted.length - 1] || new Date().toISOString().slice(0, 7)
    );
  }, [
    monthlyStats,
    invoices,
    receipts,
    pharmacyInvoices,
    pharmacyReceipts,
    appointments,
    admissions,
  ]);

  const [selectedMonthKey, setSelectedMonthKey] =
    useState<string>(defaultMonthKey);
  const [chartMetric, setChartMetric] = useState<'activity' | 'finance'>(
    'activity'
  );

  // Merge monthlyStats with any live months from invoices / receipts / admissions / appointments
  const effectiveMonthlyStats = useMemo(() => {
    const map = new Map<string, MonthlyActivityStat>();
    for (const stat of monthlyStats) {
      map.set(stat.monthKey, stat);
    }

    const ensureMonth = (monthKey: string) => {
      if (!map.has(monthKey)) {
        const { label, short } = formatMonthLabel(monthKey);
        map.set(monthKey, {
          monthKey,
          monthLabel: label,
          monthShort: short,
          consultations: 0,
          admissions: 0,
          onlineBookings: 0,
          revenueTotal: 0,
          cashCollected: 0,
          pharmacyDispensations: 0,
          bedOccupancyRate: 0,
          byDepartment: {
            medecineGenerale: 0,
            pediatrie: 0,
            gynecoObstetrique: 0,
            cardiologie: 0,
            laboratoireImagerie: 0,
          },
        });
      }
    };

    invoices.forEach((inv) => {
      const k = extractMonthKey(inv.createdAt);
      if (k) ensureMonth(k);
      const ck = extractMonthKey(inv.cancelledAt);
      if (ck) ensureMonth(ck);
    });
    receipts.forEach((rec) => {
      const k = extractMonthKey(rec.paidAt);
      if (k) ensureMonth(k);
      const ck = extractMonthKey(rec.cancelledAt);
      if (ck) ensureMonth(ck);
    });
    pharmacyInvoices.forEach((inv) => {
      const k = extractMonthKey(inv.createdAt);
      if (k) ensureMonth(k);
      const ck = extractMonthKey(inv.cancelledAt);
      if (ck) ensureMonth(ck);
    });
    pharmacyReceipts.forEach((rec) => {
      const k = extractMonthKey(rec.paidAt);
      if (k) ensureMonth(k);
      const ck = extractMonthKey(rec.cancelledAt);
      if (ck) ensureMonth(ck);
    });
    admissions.forEach((adm) => {
      const k = extractMonthKey(adm.admissionDate);
      if (k) ensureMonth(k);
    });
    appointments.forEach((apt) => {
      const k = extractMonthKey(apt.date);
      if (k) ensureMonth(k);
    });

    if (map.size === 0) {
      ensureMonth(new Date().toISOString().slice(0, 7));
    }

    const sortedKeys = Array.from(map.keys()).sort();

    return sortedKeys.map((monthKey) => {
      const base = map.get(monthKey)!;

      // Bureau d'entrée invoices & receipts for this month
      const beInvoicesMonth = invoices.filter(
        (i) => extractMonthKey(i.createdAt) === monthKey
      );
      const beValidInvoices = beInvoicesMonth.filter(
        (i) => i.status !== 'Annulée'
      );
      const beCancelledInvoices = beInvoicesMonth.filter(
        (i) => i.status === 'Annulée'
      );

      const beReceiptsMonth = receipts.filter(
        (r) => extractMonthKey(r.paidAt) === monthKey
      );
      const beValidReceipts = beReceiptsMonth.filter((r) => {
        const linked = invoices.find((i) => i.id === r.invoiceId);
        return r.status !== 'Annulé' && linked?.status !== 'Annulée';
      });
      const beCancelledReceipts = beReceiptsMonth.filter((r) => {
        const linked = invoices.find((i) => i.id === r.invoiceId);
        return r.status === 'Annulé' || linked?.status === 'Annulée';
      });

      // Pharmacy invoices & receipts for this month
      const phInvoicesMonth = pharmacyInvoices.filter(
        (i) => extractMonthKey(i.createdAt) === monthKey
      );
      const phValidInvoices = phInvoicesMonth.filter(
        (i) => i.status !== 'Annulée' && i.status !== 'Non validée'
      );
      const phCancelledInvoices = phInvoicesMonth.filter(
        (i) => i.status === 'Annulée'
      );

      const phReceiptsMonth = pharmacyReceipts.filter(
        (r) => extractMonthKey(r.paidAt) === monthKey
      );
      const phValidReceipts = phReceiptsMonth.filter((r) => {
        const linked = pharmacyInvoices.find(
          (i) => i.id === r.pharmacyInvoiceId
        );
        return r.status !== 'Annulé' && linked?.status !== 'Annulée';
      });
      const phCancelledReceipts = phReceiptsMonth.filter((r) => {
        const linked = pharmacyInvoices.find(
          (i) => i.id === r.pharmacyInvoiceId
        );
        return r.status === 'Annulé' || linked?.status === 'Annulée';
      });

      const hasLiveFinanceRecords =
        beInvoicesMonth.length > 0 ||
        beReceiptsMonth.length > 0 ||
        phInvoicesMonth.length > 0 ||
        phReceiptsMonth.length > 0;

      const liveRevenueNet =
        beValidInvoices.reduce((s, i) => s + (Number(i.subtotal) || 0), 0) +
        phValidInvoices.reduce((s, i) => s + (Number(i.subtotal) || 0), 0);

      const liveCashNet =
        beValidReceipts.reduce((s, r) => s + (Number(r.amountDue) || 0), 0) +
        phValidReceipts.reduce((s, r) => s + (Number(r.amountDue) || 0), 0);

      const cancelledInvoicesCount =
        beCancelledInvoices.length + phCancelledInvoices.length;
      const cancelledInvoicesAmount =
        beCancelledInvoices.reduce((s, i) => s + (Number(i.subtotal) || 0), 0) +
        phCancelledInvoices.reduce((s, i) => s + (Number(i.subtotal) || 0), 0);

      const cancelledReceiptsCount =
        beCancelledReceipts.length + phCancelledReceipts.length;
      const cancelledReceiptsAmount =
        beCancelledReceipts.reduce(
          (s, r) => s + (Number(r.amountDue) || 0),
          0
        ) +
        phCancelledReceipts.reduce(
          (s, r) => s + (Number(r.amountDue) || 0),
          0
        );

      const hasLivePharmacyDispensations =
        phReceiptsMonth.length > 0 || phInvoicesMonth.length > 0;

      // Real appointments & admissions for this month (excluding cancelled appointments)
      const monthAppointments = appointments.filter(
        (apt) => extractMonthKey(apt.date) === monthKey
      );
      const validAppointments = monthAppointments.filter(
        (apt) => apt.status !== 'Annulé'
      );
      const cancelledAppointments = monthAppointments.filter(
        (apt) => apt.status === 'Annulé'
      );
      const validOnlineBookings = validAppointments.filter(
        (apt) => apt.channel === 'Portail en ligne'
      ).length;
      const monthAdmissions = admissions.filter(
        (adm) => extractMonthKey(adm.admissionDate) === monthKey
      );

      const hasLiveAppointments = monthAppointments.length > 0;
      const hasLiveAdmissions = monthAdmissions.length > 0;

      return {
        ...base,
        consultations: hasLiveAppointments
          ? validAppointments.length
          : base.consultations,
        onlineBookings: hasLiveAppointments
          ? validOnlineBookings
          : base.onlineBookings,
        admissions: hasLiveAdmissions
          ? monthAdmissions.length
          : base.admissions,
        revenueTotal: hasLiveFinanceRecords ? liveRevenueNet : base.revenueTotal,
        cashCollected: hasLiveFinanceRecords ? liveCashNet : base.cashCollected,
        pharmacyDispensations: hasLivePharmacyDispensations
          ? phValidReceipts.length
          : base.pharmacyDispensations,
        cancelledAppointmentsCount: cancelledAppointments.length,
        cancelledInvoicesCount,
        cancelledInvoicesAmount,
        cancelledReceiptsCount,
        cancelledReceiptsAmount,
        validReceiptsCount: beValidReceipts.length + phValidReceipts.length,
        hasLiveFinanceRecords,
      };
    });
  }, [
    monthlyStats,
    invoices,
    receipts,
    pharmacyInvoices,
    pharmacyReceipts,
    admissions,
    appointments,
  ]);

  const selectedIndex = Math.max(
    0,
    effectiveMonthlyStats.findIndex((m) => m.monthKey === selectedMonthKey)
  );
  const currentMonth =
    effectiveMonthlyStats.find((m) => m.monthKey === selectedMonthKey) ||
    effectiveMonthlyStats[effectiveMonthlyStats.length - 1];
  const prevMonth =
    selectedIndex > 0 ? effectiveMonthlyStats[selectedIndex - 1] : currentMonth;

  const calcDelta = (curr: number, prev: number) => {
    if (!prev) return '+0.0%';
    const diff = ((curr - prev) / prev) * 100;
    return `${diff >= 0 ? '+' : ''}${diff.toFixed(1)}%`;
  };

  const pendingCashierInvoices = invoices.filter(
    (inv) => inv.status === 'En attente caisse'
  );
  const pendingPharmacyInvoices = pharmacyInvoices.filter(
    (inv) => inv.status === 'En attente Caisse Pharmacie'
  );
  const activeAdmissions = admissions.filter((adm) => adm.status === 'En cours');

  // Recent cancelled invoices & receipts audit feed (all poles)
  const cancelledAuditEntries = useMemo<CancelledAuditEntry[]>(() => {
    const entries: CancelledAuditEntry[] = [];

    invoices
      .filter((inv) => inv.status === 'Annulée')
      .forEach((inv) => {
        entries.push({
          key: `INV-BE-${inv.id}`,
          kind: 'Facture BE',
          referenceId: inv.id,
          patientName: inv.patientName,
          amount: Number(inv.subtotal) || 0,
          cancelledAt: inv.cancelledAt || inv.createdAt,
          cancelledBy: inv.cancelledBy,
          reason: inv.cancellationReason,
          targetTab: 'billing_cashier',
        });
      });

    receipts
      .filter((rec) => {
        const linked = invoices.find((i) => i.id === rec.invoiceId);
        return rec.status === 'Annulé' && linked?.status !== 'Annulée';
      })
      .forEach((rec) => {
        entries.push({
          key: `REC-BE-${rec.id}`,
          kind: 'Reçu BE',
          referenceId: rec.id,
          patientName: rec.patientName,
          amount: Number(rec.amountDue) || 0,
          cancelledAt: rec.cancelledAt || rec.paidAt,
          cancelledBy: rec.cancelledBy,
          reason: rec.cancellationReason,
          targetTab: 'billing_cashier',
        });
      });

    pharmacyInvoices
      .filter((inv) => inv.status === 'Annulée')
      .forEach((inv) => {
        entries.push({
          key: `INV-PH-${inv.id}`,
          kind: 'Facture Ph.',
          referenceId: inv.id,
          patientName: inv.patientName,
          amount: Number(inv.subtotal) || 0,
          cancelledAt: inv.cancelledAt || inv.createdAt,
          cancelledBy: inv.cancelledBy,
          reason: inv.cancellationReason,
          targetTab: 'pharmacy',
        });
      });

    pharmacyReceipts
      .filter((rec) => {
        const linked = pharmacyInvoices.find(
          (i) => i.id === rec.pharmacyInvoiceId
        );
        return rec.status === 'Annulé' && linked?.status !== 'Annulée';
      })
      .forEach((rec) => {
        entries.push({
          key: `REC-PH-${rec.id}`,
          kind: 'Reçu Ph.',
          referenceId: rec.id,
          patientName: rec.patientName,
          amount: Number(rec.amountDue) || 0,
          cancelledAt: rec.cancelledAt || rec.paidAt,
          cancelledBy: rec.cancelledBy,
          reason: rec.cancellationReason,
          targetTab: 'pharmacy',
        });
      });

    return entries.sort((a, b) => b.cancelledAt.localeCompare(a.cancelledAt));
  }, [invoices, receipts, pharmacyInvoices, pharmacyReceipts]);

  // Pharmacy alerts relative to today (or 2026-11-03 baseline if earlier)
  const referenceDate = new Date();
  const pharmacyAlerts = medications.filter((med) => {
    const exp = new Date(med.expiryDate);
    const diffDays = Math.ceil(
      (exp.getTime() - referenceDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    return diffDays <= 45 || med.stockQuantity <= med.minThreshold;
  });

  const handleExportMonthlyCSV = () => {
    const headers = [
      'Mois',
      'Consultations',
      'Admissions',
      'RDV En Ligne',
      'Recettes Nettes Facturees (FCFA)',
      'Encaissements Nets Caisse (FCFA)',
      'Factures Annulees (Nb)',
      'Montant Factures Annulees (FCFA)',
      'Recus Annules (Nb)',
      'Montant Recus Annules (FCFA)',
      'Delivrances Pharmacie',
      'Taux Occupation Lits (%)',
    ];
    const rows = effectiveMonthlyStats.map((m) => [
      m.monthLabel,
      m.consultations,
      m.admissions,
      m.onlineBookings,
      m.revenueTotal,
      m.cashCollected,
      m.cancelledInvoicesCount,
      m.cancelledInvoicesAmount,
      m.cancelledReceiptsCount,
      m.cancelledReceiptsAmount,
      m.pharmacyDispensations,
      m.bedOccupancyRate,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `gcsante_activites_mensuelles_${currentMonth.monthKey}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const maxConsultations = Math.max(
    ...effectiveMonthlyStats.map((m) => m.consultations),
    600
  );
  const maxRevenue = Math.max(
    ...effectiveMonthlyStats.map((m) =>
      Math.max(m.revenueTotal, m.cashCollected)
    ),
    100000
  );

  const digitalShare =
    currentMonth.consultations > 0
      ? Math.round(
          (currentMonth.onlineBookings / currentMonth.consultations) * 100
        )
      : 0;
  const recoveryRate =
    currentMonth.revenueTotal > 0
      ? Math.round(
          (currentMonth.cashCollected / currentMonth.revenueTotal) * 100
        )
      : 0;

  const deptTotal =
    currentMonth.byDepartment.medecineGenerale +
    currentMonth.byDepartment.pediatrie +
    currentMonth.byDepartment.gynecoObstetrique +
    currentMonth.byDepartment.cardiologie +
    currentMonth.byDepartment.laboratoireImagerie;

  const calcShare = (count: number) =>
    deptTotal > 0 ? Math.round((count / deptTotal) * 100) : 0;

  const departments = [
    {
      label: 'Médecine Générale & Urgences',
      count: currentMonth.byDepartment.medecineGenerale,
      share: calcShare(currentMonth.byDepartment.medecineGenerale),
      barClass: 'bg-teal-700',
    },
    {
      label: 'Pédiatrie & Néonatologie',
      count: currentMonth.byDepartment.pediatrie,
      share: calcShare(currentMonth.byDepartment.pediatrie),
      barClass: 'bg-teal-600',
    },
    {
      label: 'Gynécologie-Obstétrique',
      count: currentMonth.byDepartment.gynecoObstetrique,
      share: calcShare(currentMonth.byDepartment.gynecoObstetrique),
      barClass: 'bg-slate-700',
    },
    {
      label: 'Laboratoire & Imagerie Médicale',
      count: currentMonth.byDepartment.laboratoireImagerie,
      share: calcShare(currentMonth.byDepartment.laboratoireImagerie),
      barClass: 'bg-slate-500',
    },
    {
      label: 'Cardiologie & Explorations',
      count: currentMonth.byDepartment.cardiologie,
      share: calcShare(currentMonth.byDepartment.cardiologie),
      barClass: 'bg-slate-400',
    },
  ];

  const hasCancellationsThisMonth =
    currentMonth.cancelledInvoicesCount > 0 ||
    currentMonth.cancelledReceiptsCount > 0;

  return (
    <div className="space-y-8">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tableau de bord statistique & suivi mensuel
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Analyse consolidée nette des consultations, admissions, encaissements caisse, annulations et délivrances pharmaceutiques.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="month-select"
              className="text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              Période d’analyse :
            </label>
            <select
              id="month-select"
              value={currentMonth.monthKey}
              onChange={(e) => setSelectedMonthKey(e.target.value)}
              className="px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {effectiveMonthlyStats.map((m) => (
                <option key={m.monthKey} value={m.monthKey}>
                  {m.monthLabel}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleExportMonthlyCSV}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exporter rapport CSV
          </button>
        </div>
      </div>

      {/* Top 4 Monthly KPI Strip (Single-Elevation Grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Consultations & RDV ({currentMonth.monthShort})</span>
            <Users className="w-4 h-4 text-teal-700" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {currentMonth.consultations}
            </span>
            <span className="text-xs font-mono tabular-nums text-emerald-700 font-medium">
              {calcDelta(currentMonth.consultations, prevMonth.consultations)} vs mois préc.
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>{currentMonth.onlineBookings} prises de RDV en ligne</span>
            <span className="mx-1.5">·</span>
            <span>{digitalShare}% digital</span>
          </div>
          {currentMonth.cancelledAppointmentsCount > 0 && (
            <p className="mt-1.5 text-[11px] font-medium text-red-700 font-mono tabular-nums">
              Hors {currentMonth.cancelledAppointmentsCount} RDV annulé(s)
            </p>
          )}
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Admissions & Occupation Lits</span>
            <BedDouble className="w-4 h-4 text-teal-700" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {currentMonth.admissions} séjours
            </span>
            <span className="text-xs font-mono tabular-nums text-emerald-700 font-medium">
              {currentMonth.bedOccupancyRate}% occup.
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>{activeAdmissions.length} patients hospitalisés ce jour</span>
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Recettes Caisse Nettes</span>
            <CreditCard className="w-4 h-4 text-teal-700" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
              {formatCFA(currentMonth.cashCollected)}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>Facturé net : {formatCFA(currentMonth.revenueTotal)}</span>
            <span className="mx-1.5">·</span>
            <span>Recouvrement {recoveryRate}%</span>
          </div>
          {hasCancellationsThisMonth && (
            <p className="mt-1.5 text-[11px] font-medium text-red-700 font-mono tabular-nums">
              Hors {currentMonth.cancelledInvoicesCount} fact. ·{' '}
              {currentMonth.cancelledReceiptsCount} reçu(s) annulé(s)
            </p>
          )}
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Dispensation Pharmacie</span>
            <Pill className="w-4 h-4 text-teal-700" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {currentMonth.pharmacyDispensations} ordonnances
            </span>
            <span className="text-xs font-mono tabular-nums text-amber-700 font-medium">
              {pharmacyAlerts.length} alertes lots
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>Hors ordonnances et reçus annulés</span>
          </div>
        </div>
      </div>

      {/* Main Analytical Row: 12-Month Interactive Bar Chart + Departmental Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* 12-Month Evolution Chart */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Évolution des activités mensuelles
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cliquez sur une barre mensuelle pour inspecter les indicateurs nets du mois (factures & reçus annulés exclus).
                </p>
              </div>

              {/* Interactive Segmented Control */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
                <button
                  onClick={() => setChartMetric('activity')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    chartMetric === 'activity'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Flux Cliniques (Actes & RDV)
                </button>
                <button
                  onClick={() => setChartMetric('finance')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    chartMetric === 'finance'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Recettes & Caisse (FCFA)
                </button>
              </div>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-6 mt-4 text-xs text-slate-600">
              {chartMetric === 'activity' ? (
                <>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-3 h-3 bg-teal-700 inline-block rounded-xs" />
                    Consultations totales
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-3 h-3 bg-teal-400 inline-block rounded-xs" />
                    Prises de RDV en ligne
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-3 h-3 bg-slate-800 inline-block rounded-xs" />
                    Admissions hospitalières
                  </span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-3 h-3 bg-teal-700 inline-block rounded-xs" />
                    Facturé net (hors annulées)
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-3 h-3 bg-emerald-500 inline-block rounded-xs" />
                    Encaissé net (reçus valides)
                  </span>
                </>
              )}
            </div>

            {/* Bar Chart Viewport */}
            <div className="mt-6 pt-4 h-64 flex items-end justify-between gap-2 border-b border-slate-200 pb-2">
              {effectiveMonthlyStats.map((stat) => {
                const isSelected = stat.monthKey === currentMonth.monthKey;
                if (chartMetric === 'activity') {
                  const consultHeight = Math.round(
                    (stat.consultations / maxConsultations) * 100
                  );
                  const onlineHeight = Math.round(
                    (stat.onlineBookings / maxConsultations) * 100
                  );
                  const admHeight =
                    stat.admissions > 0
                      ? Math.max(
                          Math.round((stat.admissions / maxConsultations) * 100),
                          8
                        )
                      : 0;

                  return (
                    <button
                      key={stat.monthKey}
                      type="button"
                      onClick={() => setSelectedMonthKey(stat.monthKey)}
                      title={`${stat.monthLabel} : ${stat.consultations} consultations, ${stat.onlineBookings} RDV en ligne, ${stat.admissions} admissions`}
                      className={`group flex-1 flex flex-col items-center h-full justify-end rounded-t-md px-1 py-1 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-teal-50/70 ring-1 ring-teal-600/30'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-full flex items-end justify-center gap-0.5 h-48">
                        <div
                          style={{ height: `${consultHeight}%` }}
                          className={`w-2.5 rounded-t-xs transition-opacity ${
                            isSelected
                              ? 'bg-teal-700'
                              : 'bg-teal-700/75 group-hover:bg-teal-700'
                          }`}
                        />
                        <div
                          style={{ height: `${onlineHeight}%` }}
                          className={`w-2.5 rounded-t-xs transition-opacity ${
                            isSelected
                              ? 'bg-teal-400'
                              : 'bg-teal-400/75 group-hover:bg-teal-400'
                          }`}
                        />
                        <div
                          style={{ height: `${admHeight}%` }}
                          className={`w-2 rounded-t-xs transition-opacity ${
                            isSelected
                              ? 'bg-slate-800'
                              : 'bg-slate-700/70 group-hover:bg-slate-800'
                          }`}
                        />
                      </div>
                      <span
                        className={`mt-2 text-[11px] font-mono tabular-nums ${
                          isSelected
                            ? 'font-bold text-teal-800'
                            : 'text-slate-500'
                        }`}
                      >
                        {stat.monthShort}
                      </span>
                    </button>
                  );
                } else {
                  const revHeight = Math.round(
                    (stat.revenueTotal / maxRevenue) * 100
                  );
                  const cashHeight = Math.round(
                    (stat.cashCollected / maxRevenue) * 100
                  );
                  const cancelledNote =
                    stat.cancelledInvoicesCount > 0 ||
                    stat.cancelledReceiptsCount > 0
                      ? ` | Annulé : ${stat.cancelledInvoicesCount} fact. (${formatCFA(
                          stat.cancelledInvoicesAmount
                        )}), ${stat.cancelledReceiptsCount} reçu(s) (${formatCFA(
                          stat.cancelledReceiptsAmount
                        )})`
                      : '';

                  return (
                    <button
                      key={stat.monthKey}
                      type="button"
                      onClick={() => setSelectedMonthKey(stat.monthKey)}
                      title={`${stat.monthLabel} — Facturé net : ${formatCFA(
                        stat.revenueTotal
                      )} | Encaissé net : ${formatCFA(
                        stat.cashCollected
                      )}${cancelledNote}`}
                      className={`group flex-1 flex flex-col items-center h-full justify-end rounded-t-md px-1 py-1 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-teal-50/70 ring-1 ring-teal-600/30'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-full flex items-end justify-center gap-1 h-48">
                        <div
                          style={{ height: `${revHeight}%` }}
                          className={`w-3 rounded-t-xs ${
                            isSelected
                              ? 'bg-teal-700'
                              : 'bg-teal-700/75 group-hover:bg-teal-700'
                          }`}
                        />
                        <div
                          style={{ height: `${cashHeight}%` }}
                          className={`w-3 rounded-t-xs ${
                            isSelected
                              ? 'bg-emerald-500'
                              : 'bg-emerald-500/75 group-hover:bg-emerald-500'
                          }`}
                        />
                      </div>
                      <span
                        className={`mt-2 text-[11px] font-mono tabular-nums ${
                          isSelected
                            ? 'font-bold text-teal-800'
                            : 'text-slate-500'
                        }`}
                      >
                        {stat.monthShort}
                      </span>
                    </button>
                  );
                }
              })}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
            <div>
              Mois sélectionné :{' '}
              <strong className="text-slate-900">
                {currentMonth.monthLabel}
              </strong>
            </div>
            <div className="font-mono tabular-nums">
              <span>Facturé net : {formatCFA(currentMonth.revenueTotal)}</span>
              <span className="mx-2">·</span>
              <span>Encaissé net : {formatCFA(currentMonth.cashCollected)}</span>
            </div>
          </div>
        </div>

        {/* Departmental Distribution */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Répartition par unité médicale
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Volume d’actes enregistrés pour {currentMonth.monthLabel}
            </p>

            <div className="mt-6 space-y-4">
              {departments.map((dept) => (
                <div key={dept.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">
                      {dept.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {dept.count} actes · {dept.share}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden">
                    <div
                      className={`h-full ${dept.barClass}`}
                      style={{ width: `${dept.share}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-500">Total actes cliniques du mois</span>
            <span className="font-mono font-bold tabular-nums text-slate-900">
              {deptTotal} actes
            </span>
          </div>
        </div>
      </div>

      {/* Operational Action Queues: Caisse, Admissions & Pharmacie */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pending Cashier Queue */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Patients attendus à la Caisse
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-amber-700 font-medium">
                {pendingCashierInvoices.length + pendingPharmacyInvoices.length}{' '}
                en attente
              </span>
            </div>

            <div className="mt-3 divide-y divide-slate-100">
              {pendingCashierInvoices.length === 0 ? (
                <p className="py-6 text-xs text-slate-500 text-center">
                  Aucune facture Bureau d’entrée en attente d’encaissement.
                  {pendingPharmacyInvoices.length > 0 && (
                    <span className="block mt-1 text-amber-700 font-medium">
                      {pendingPharmacyInvoices.length} facture(s) Pharmacie en attente.
                    </span>
                  )}
                </p>
              ) : (
                pendingCashierInvoices.slice(0, 4).map((inv) => (
                  <div
                    key={inv.id}
                    className="py-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        {inv.patientName}
                      </p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {inv.id} · Couverture {inv.insuranceCoverageRate}%
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold font-mono tabular-nums text-slate-900">
                        {formatCFA(inv.patientPayable)}
                      </p>
                      <p className="text-[11px] text-amber-700">
                        Part patient à régler
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <button
            onClick={() => onNavigate('billing_cashier')}
            className="mt-4 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
          >
            Ouvrir le guichet de Caisse & Reçus
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Active Hospital Admissions */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Admissions en cours & Lits
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-teal-700 font-medium">
                {activeAdmissions.length} séjours actifs
              </span>
            </div>

            <div className="mt-3 divide-y divide-slate-100">
              {activeAdmissions.length === 0 ? (
                <p className="py-6 text-xs text-slate-500 text-center">
                  Aucune admission en cours actuellement.
                </p>
              ) : (
                activeAdmissions.slice(0, 4).map((adm) => (
                  <div
                    key={adm.id}
                    className="py-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        {adm.patientName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {adm.roomBed} · {adm.department}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-600">
                      {adm.id}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <button
            onClick={() => onNavigate('admissions')}
            className="mt-4 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
          >
            Gérer les admissions & imprimer fiches
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Pharmacy Stock & Expiry Alerts */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Vigilance Pharmacie (Stocks & Lots)
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-red-700 font-medium">
                {pharmacyAlerts.length} lots signalés
              </span>
            </div>

            <div className="mt-3 divide-y divide-slate-100">
              {pharmacyAlerts.length === 0 ? (
                <p className="py-6 text-xs text-slate-500 text-center">
                  Aucune alerte de stock ou de péremption.
                </p>
              ) : (
                pharmacyAlerts.slice(0, 3).map((med) => {
                  const isExpired = new Date(med.expiryDate) < referenceDate;
                  return (
                    <div
                      key={med.id}
                      className="py-3 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-900">
                          {med.name}
                        </p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {med.batchNumber} · Exp. {med.expiryDate}
                        </p>
                      </div>
                      <div className="text-right">
                        <p
                          className={`text-xs font-mono tabular-nums font-semibold ${
                            isExpired ? 'text-red-700' : 'text-amber-700'
                          }`}
                        >
                          {isExpired
                            ? 'Périmé'
                            : `${med.stockQuantity} u. en stock`}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <button
            onClick={() => onNavigate('pharmacy')}
            className="mt-4 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
          >
            Contrôler les stocks & délivrances
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Suivi des Factures & Reçus Annulés (Bureau d'entrée & Pharmacie) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Ban className="w-4 h-4 text-red-600 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Suivi des factures & reçus annulés
              </h3>
              <p className="text-xs text-slate-500">
                Ces annulations sont automatiquement déduites des recettes facturées et des encaissements nets.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
            <span className="text-slate-600">
              Factures annulées ({currentMonth.monthShort}) :{' '}
              <strong className="text-red-700">
                {currentMonth.cancelledInvoicesCount} (
                {formatCFA(currentMonth.cancelledInvoicesAmount)})
              </strong>
            </span>
            <span className="text-slate-600">
              Reçus annulés ({currentMonth.monthShort}) :{' '}
              <strong className="text-red-700">
                {currentMonth.cancelledReceiptsCount} (
                {formatCFA(currentMonth.cancelledReceiptsAmount)})
              </strong>
            </span>
          </div>
        </div>

        {cancelledAuditEntries.length === 0 ? (
          <div className="px-5 py-6 text-center text-xs text-slate-500">
            Aucune facture ni reçu annulé enregistré.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-5">Type</th>
                  <th className="py-2.5 px-4">Référence</th>
                  <th className="py-2.5 px-4">Patient</th>
                  <th className="py-2.5 px-4">Date annulation</th>
                  <th className="py-2.5 px-4">Motif / Auteur</th>
                  <th className="py-2.5 px-5 text-right">Montant déduit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cancelledAuditEntries.slice(0, 8).map((entry) => (
                  <tr
                    key={entry.key}
                    onClick={() => onNavigate(entry.targetTab)}
                    className="hover:bg-red-50/30 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-5 font-semibold text-red-700 whitespace-nowrap">
                      {entry.kind}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-900 font-semibold whitespace-nowrap">
                      {entry.referenceId}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {entry.patientName}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {entry.cancelledAt}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      <span>{entry.reason || '—'}</span>
                      {entry.cancelledBy && (
                        <span className="block text-[10px] text-slate-400">
                          Par {entry.cancelledBy}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono font-bold text-red-700 line-through whitespace-nowrap">
                      {formatCFA(entry.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
