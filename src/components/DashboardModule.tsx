import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BedDouble,
  CalendarCheck,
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
} from '../types/gcsante';
import { formatCFA } from '../data/initialData';

interface DashboardModuleProps {
  monthlyStats: MonthlyActivityStat[];
  admissions: Admission[];
  appointments: Appointment[];
  invoices: Invoice[];
  medications: MedicationBatch[];
  onNavigate: (tab: NavigationTab) => void;
}

export const DashboardModule: React.FC<DashboardModuleProps> = ({
  monthlyStats,
  admissions,
  appointments,
  invoices,
  medications,
  onNavigate,
}) => {
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(
    monthlyStats[monthlyStats.length - 1]?.monthKey || '2026-11'
  );
  const [chartMetric, setChartMetric] = useState<'activity' | 'finance'>('activity');

  const emptyMonthStat: MonthlyActivityStat = {
    monthKey: selectedMonthKey,
    monthLabel: selectedMonthKey,
    monthShort: selectedMonthKey,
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
  };
  const selectedIndex = monthlyStats.findIndex((m) => m.monthKey === selectedMonthKey);
  const currentMonth =
    monthlyStats[selectedIndex] ||
    monthlyStats[monthlyStats.length - 1] ||
    emptyMonthStat;
  const prevMonth =
    selectedIndex > 0 ? monthlyStats[selectedIndex - 1] : currentMonth;

  const calcDelta = (curr: number, prev: number) => {
    if (!prev) return '+0.0%';
    const diff = ((curr - prev) / prev) * 100;
    return `${diff >= 0 ? '+' : ''}${diff.toFixed(1)}%`;
  };

  const pendingCashierInvoices = invoices.filter((inv) => inv.status === 'En attente caisse');
  const activeAdmissions = admissions.filter((adm) => adm.status === 'En cours');

  // Pharmacy alerts relative to 2026-11-03
  const referenceDate = new Date('2026-11-03T00:00:00');
  const pharmacyAlerts = medications.filter((med) => {
    const exp = new Date(med.expiryDate);
    const diffDays = Math.ceil((exp.getTime() - referenceDate.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays <= 45 || med.stockQuantity <= med.minThreshold;
  });

  const handleExportMonthlyCSV = () => {
    const headers = [
      'Mois',
      'Consultations',
      'Admissions',
      'RDV En Ligne',
      'Recettes Facturees (FCFA)',
      'Encaissements Caisse (FCFA)',
      'Delivrances Pharmacie',
      'Taux Occupation Lits (%)',
    ];
    const rows = monthlyStats.map((m) => [
      m.monthLabel,
      m.consultations,
      m.admissions,
      m.onlineBookings,
      m.revenueTotal,
      m.cashCollected,
      m.pharmacyDispensations,
      m.bedOccupancyRate,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `gcsante_activites_mensuelles_${selectedMonthKey}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const maxConsultations = Math.max(...monthlyStats.map((m) => m.consultations), 600);
  const maxRevenue = Math.max(...monthlyStats.map((m) => m.revenueTotal), 15000000);

  const deptTotal =
    currentMonth.byDepartment.medecineGenerale +
    currentMonth.byDepartment.pediatrie +
    currentMonth.byDepartment.gynecoObstetrique +
    currentMonth.byDepartment.cardiologie +
    currentMonth.byDepartment.laboratoireImagerie;

  const departments = [
    {
      label: 'Médecine Générale & Urgences',
      count: currentMonth.byDepartment.medecineGenerale,
      share: Math.round((currentMonth.byDepartment.medecineGenerale / deptTotal) * 100),
      barClass: 'bg-teal-700',
    },
    {
      label: 'Pédiatrie & Néonatologie',
      count: currentMonth.byDepartment.pediatrie,
      share: Math.round((currentMonth.byDepartment.pediatrie / deptTotal) * 100),
      barClass: 'bg-teal-600',
    },
    {
      label: 'Gynécologie-Obstétrique',
      count: currentMonth.byDepartment.gynecoObstetrique,
      share: Math.round((currentMonth.byDepartment.gynecoObstetrique / deptTotal) * 100),
      barClass: 'bg-slate-700',
    },
    {
      label: 'Laboratoire & Imagerie Médicale',
      count: currentMonth.byDepartment.laboratoireImagerie,
      share: Math.round((currentMonth.byDepartment.laboratoireImagerie / deptTotal) * 100),
      barClass: 'bg-slate-500',
    },
    {
      label: 'Cardiologie & Explorations',
      count: currentMonth.byDepartment.cardiologie,
      share: Math.round((currentMonth.byDepartment.cardiologie / deptTotal) * 100),
      barClass: 'bg-slate-400',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tableau de bord statistique & suivi mensuel
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Analyse consolidée des consultations, admissions hospitalières, encaissements caisse et délivrances pharmaceutiques.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="month-select" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Période d’analyse :
            </label>
            <select
              id="month-select"
              value={selectedMonthKey}
              onChange={(e) => setSelectedMonthKey(e.target.value)}
              className="px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {monthlyStats.map((m) => (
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
            <span>{Math.round((currentMonth.onlineBookings / currentMonth.consultations) * 100)}% digital</span>
          </div>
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
            <span>Recettes Caisse Encaissées</span>
            <CreditCard className="w-4 h-4 text-teal-700" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
              {formatCFA(currentMonth.cashCollected)}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>Facturé : {formatCFA(currentMonth.revenueTotal)}</span>
            <span className="mx-1.5">·</span>
            <span>Recouvrement {Math.round((currentMonth.cashCollected / currentMonth.revenueTotal) * 100)}%</span>
          </div>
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
            <span>Suivi des lots & péremptions actif</span>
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
                  Évolution des activités mensuelles sur 12 mois
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cliquez sur une barre mensuelle pour inspecter les indicateurs détaillés du mois.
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
            <div className="flex items-center gap-6 mt-4 text-xs text-slate-600">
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
                    Montant total facturé
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-3 h-3 bg-emerald-500 inline-block rounded-xs" />
                    Règlements encaissés en caisse
                  </span>
                </>
              )}
            </div>

            {/* Bar Chart Viewport */}
            <div className="mt-6 pt-4 h-64 flex items-end justify-between gap-2 border-b border-slate-200 pb-2">
              {monthlyStats.map((stat) => {
                const isSelected = stat.monthKey === selectedMonthKey;
                if (chartMetric === 'activity') {
                  const consultHeight = Math.round((stat.consultations / maxConsultations) * 100);
                  const onlineHeight = Math.round((stat.onlineBookings / maxConsultations) * 100);
                  const admHeight = Math.max(Math.round((stat.admissions / maxConsultations) * 100), 8);

                  return (
                    <button
                      key={stat.monthKey}
                      type="button"
                      onClick={() => setSelectedMonthKey(stat.monthKey)}
                      title={`${stat.monthLabel} : ${stat.consultations} consultations, ${stat.onlineBookings} RDV en ligne, ${stat.admissions} admissions`}
                      className={`group flex-1 flex flex-col items-center h-full justify-end rounded-t-md px-1 py-1 transition-colors cursor-pointer ${
                        isSelected ? 'bg-teal-50/70 ring-1 ring-teal-600/30' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-full flex items-end justify-center gap-0.5 h-48">
                        <div
                          style={{ height: `${consultHeight}%` }}
                          className={`w-2.5 rounded-t-xs transition-opacity ${
                            isSelected ? 'bg-teal-700' : 'bg-teal-700/75 group-hover:bg-teal-700'
                          }`}
                        />
                        <div
                          style={{ height: `${onlineHeight}%` }}
                          className={`w-2.5 rounded-t-xs transition-opacity ${
                            isSelected ? 'bg-teal-400' : 'bg-teal-400/75 group-hover:bg-teal-400'
                          }`}
                        />
                        <div
                          style={{ height: `${admHeight}%` }}
                          className={`w-2 rounded-t-xs transition-opacity ${
                            isSelected ? 'bg-slate-800' : 'bg-slate-700/70 group-hover:bg-slate-800'
                          }`}
                        />
                      </div>
                      <span
                        className={`mt-2 text-[11px] font-mono tabular-nums ${
                          isSelected ? 'font-bold text-teal-800' : 'text-slate-500'
                        }`}
                      >
                        {stat.monthShort}
                      </span>
                    </button>
                  );
                } else {
                  const revHeight = Math.round((stat.revenueTotal / maxRevenue) * 100);
                  const cashHeight = Math.round((stat.cashCollected / maxRevenue) * 100);

                  return (
                    <button
                      key={stat.monthKey}
                      type="button"
                      onClick={() => setSelectedMonthKey(stat.monthKey)}
                      title={`${stat.monthLabel} — Facturé : ${formatCFA(stat.revenueTotal)} | Encaissé : ${formatCFA(stat.cashCollected)}`}
                      className={`group flex-1 flex flex-col items-center h-full justify-end rounded-t-md px-1 py-1 transition-colors cursor-pointer ${
                        isSelected ? 'bg-teal-50/70 ring-1 ring-teal-600/30' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-full flex items-end justify-center gap-1 h-48">
                        <div
                          style={{ height: `${revHeight}%` }}
                          className={`w-3 rounded-t-xs ${
                            isSelected ? 'bg-teal-700' : 'bg-teal-700/75 group-hover:bg-teal-700'
                          }`}
                        />
                        <div
                          style={{ height: `${cashHeight}%` }}
                          className={`w-3 rounded-t-xs ${
                            isSelected ? 'bg-emerald-500' : 'bg-emerald-500/75 group-hover:bg-emerald-500'
                          }`}
                        />
                      </div>
                      <span
                        className={`mt-2 text-[11px] font-mono tabular-nums ${
                          isSelected ? 'font-bold text-teal-800' : 'text-slate-500'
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
              Mois sélectionné : <strong className="text-slate-900">{currentMonth.monthLabel}</strong>
            </div>
            <div className="font-mono tabular-nums">
              <span>Consultations : {currentMonth.consultations}</span>
              <span className="mx-2">·</span>
              <span>Admissions : {currentMonth.admissions}</span>
              <span className="mx-2">·</span>
              <span>Encaissements : {formatCFA(currentMonth.cashCollected)}</span>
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
                    <span className="font-medium text-slate-800">{dept.label}</span>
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
            <span className="font-mono font-bold tabular-nums text-slate-900">{deptTotal} actes</span>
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
                {pendingCashierInvoices.length} en attente
              </span>
            </div>

            <div className="mt-3 divide-y divide-slate-100">
              {pendingCashierInvoices.length === 0 ? (
                <p className="py-6 text-xs text-slate-500 text-center">
                  Aucune facture en attente d’encaissement.
                </p>
              ) : (
                pendingCashierInvoices.map((inv) => (
                  <div key={inv.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">{inv.patientName}</p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {inv.id} · Couverture {inv.insuranceCoverageRate}%
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold font-mono tabular-nums text-slate-900">
                        {formatCFA(inv.patientPayable)}
                      </p>
                      <p className="text-[11px] text-amber-700">Part patient à régler</p>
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
              {activeAdmissions.map((adm) => (
                <div key={adm.id} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{adm.patientName}</p>
                    <p className="text-xs text-slate-500">
                      {adm.roomBed} · {adm.department}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-600">
                    {adm.id}
                  </span>
                </div>
              ))}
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
              <span className="text-xs font-mono tabular-nums text-crimson-600 text-red-700 font-medium">
                {pharmacyAlerts.length} lots signalés
              </span>
            </div>

            <div className="mt-3 divide-y divide-slate-100">
              {pharmacyAlerts.slice(0, 3).map((med) => {
                const isExpired = new Date(med.expiryDate) < referenceDate;
                return (
                  <div key={med.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">{med.name}</p>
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
                        {isExpired ? 'Périmé' : `${med.stockQuantity} u. en stock`}
                      </p>
                    </div>
                  </div>
                );
              })}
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
    </div>
  );
};
