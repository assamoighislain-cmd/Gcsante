import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileDown,
  Layers,
  PackageCheck,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActiveUserProfile,
  DocumentHeaderConfig,
  HospitalService,
  MedicationBatch,
  Practitioner,
  ServiceDotation,
  ServiceDotationItem,
  StorageLocation,
} from '../types/gcsante';
import { formatCFA } from '../data/initialData';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';
import { printDocumentWithLayout } from '../utils/documentLayoutEngine';
import {
  exportServiceDotationPdf,
  exportServiceDotationsSummaryPdf,
} from '../utils/pharmacyPdfExport';

interface PharmacyServiceDotationsViewProps {
  activeUser: ActiveUserProfile;
  documentHeaderConfig: DocumentHeaderConfig;
  hospitalServices: HospitalService[];
  practitioners: Practitioner[];
  medications: MedicationBatch[];
  visibleStorageLocations: StorageLocation[];
  serviceDotations: ServiceDotation[];
  onCreateServiceDotation: (dotation: ServiceDotation) => void;
  onCancelServiceDotation: (dotationId: string, cancelledBy: string) => void;
}

type PeriodPreset = 'this_month' | 'prev_month' | 'this_year' | 'all' | 'custom';
type ReportViewMode = 'bons' | 'services' | 'medicaments';

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentTimeString(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
}

function getMonthRange(offsetMonths: number): { from: string; to: string } {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  const last = new Date(
    now.getFullYear(),
    now.getMonth() + offsetMonths + 1,
    0
  );
  const fmt = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
  return { from: fmt(first), to: fmt(last) };
}

function getYearRange(): { from: string; to: string } {
  const y = new Date().getFullYear();
  return { from: `${y}-01-01`, to: `${y}-12-31` };
}

function generateDotationId(existing: ServiceDotation[]): string {
  const year = new Date().getFullYear();
  let maxNum = 0;
  for (const d of existing) {
    const m = new RegExp(`^DOT-${year}-(\\d+)$`, 'i').exec(d.id);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `DOT-${year}-${String(maxNum + 1).padStart(3, '0')}`;
}

export const PharmacyServiceDotationsView: React.FC<
  PharmacyServiceDotationsViewProps
> = ({
  activeUser,
  documentHeaderConfig,
  hospitalServices,
  practitioners,
  medications,
  visibleStorageLocations,
  serviceDotations,
  onCreateServiceDotation,
  onCancelServiceDotation,
}) => {
  const activeServices = useMemo(
    () => hospitalServices.filter((s) => s.active !== false),
    [hospitalServices]
  );
  const activePractitioners = useMemo(
    () => practitioners.filter((p) => p.active !== false),
    [practitioners]
  );

  // New dotation form state
  const [showForm, setShowForm] = useState(false);
  const [serviceId, setServiceId] = useState('');
  const [sourceLocation, setSourceLocation] = useState(
    visibleStorageLocations[0]?.name || ''
  );
  const [dotationDate, setDotationDate] = useState(getTodayDateString());
  const [dotationTime, setDotationTime] = useState(getCurrentTimeString());
  const [requestedBy, setRequestedBy] = useState('');
  const [notes, setNotes] = useState('');
  const [medSearch, setMedSearch] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [qtyInput, setQtyInput] = useState('1');
  const [draftItems, setDraftItems] = useState<ServiceDotationItem[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Tracking & period filters
  const defaultMonth = getMonthRange(0);
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('this_month');
  const [dateFrom, setDateFrom] = useState(defaultMonth.from);
  const [dateTo, setDateTo] = useState(defaultMonth.to);
  const [serviceFilter, setServiceFilter] = useState('ALL');
  const [depotFilter, setDepotFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Validée' | 'Annulée'>(
    'ALL'
  );
  const [historySearch, setHistorySearch] = useState('');
  const [reportView, setReportView] = useState<ReportViewMode>('bons');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [printableDotation, setPrintableDotation] =
    useState<ServiceDotation | null>(null);

  const resetForm = () => {
    setServiceId('');
    setSourceLocation(visibleStorageLocations[0]?.name || '');
    setDotationDate(getTodayDateString());
    setDotationTime(getCurrentTimeString());
    setRequestedBy('');
    setNotes('');
    setMedSearch('');
    setSelectedBatchId('');
    setQtyInput('1');
    setDraftItems([]);
    setFormError(null);
  };

  const applyPeriodPreset = (preset: PeriodPreset) => {
    setPeriodPreset(preset);
    if (preset === 'this_month') {
      const r = getMonthRange(0);
      setDateFrom(r.from);
      setDateTo(r.to);
    } else if (preset === 'prev_month') {
      const r = getMonthRange(-1);
      setDateFrom(r.from);
      setDateTo(r.to);
    } else if (preset === 'this_year') {
      const r = getYearRange();
      setDateFrom(r.from);
      setDateTo(r.to);
    } else if (preset === 'all') {
      setDateFrom('');
      setDateTo('');
    }
  };

  // Available batches in the selected source depot
  const availableBatches = useMemo(() => {
    const q = medSearch.trim().toLowerCase();
    return medications
      .filter((m) => {
        if (sourceLocation && m.storageLocation !== sourceLocation) {
          return false;
        }
        const alreadyDrafted =
          draftItems.find((i) => i.sourceMedicationId === m.id)?.quantity || 0;
        if (m.stockQuantity - alreadyDrafted <= 0) return false;
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          m.dci.toLowerCase().includes(q) ||
          m.codeCip.toLowerCase().includes(q) ||
          m.batchNumber.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  }, [medications, sourceLocation, draftItems, medSearch]);

  const selectedBatch = useMemo(
    () => medications.find((m) => m.id === selectedBatchId) || null,
    [medications, selectedBatchId]
  );

  const selectedBatchAvailableQty = useMemo(() => {
    if (!selectedBatch) return 0;
    const already =
      draftItems.find((i) => i.sourceMedicationId === selectedBatch.id)
        ?.quantity || 0;
    return Math.max(0, selectedBatch.stockQuantity - already);
  }, [selectedBatch, draftItems]);

  const handleAddDraftItem = () => {
    setFormError(null);
    if (!selectedBatch) {
      setFormError('Veuillez sélectionner un médicament / lot disponible.');
      return;
    }
    const qty = Math.floor(Number(qtyInput));
    if (!Number.isFinite(qty) || qty < 1) {
      setFormError('La quantité doit être un entier supérieur ou égal à 1.');
      return;
    }
    if (qty > selectedBatchAvailableQty) {
      setFormError(
        `Stock insuffisant sur le lot ${selectedBatch.batchNumber} (${selectedBatchAvailableQty} disponible(s)).`
      );
      return;
    }
    setDraftItems((prev) => {
      const idx = prev.findIndex(
        (i) => i.sourceMedicationId === selectedBatch.id
      );
      if (idx > -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + qty };
        return next;
      }
      return [
        ...prev,
        {
          sourceMedicationId: selectedBatch.id,
          catalogId: selectedBatch.catalogId,
          codeCip: selectedBatch.codeCip,
          medicationName: selectedBatch.name,
          dci: selectedBatch.dci,
          formDosage: selectedBatch.formDosage,
          category: selectedBatch.category,
          batchNumber: selectedBatch.batchNumber,
          expiryDate: selectedBatch.expiryDate,
          quantity: qty,
          unitPrice: selectedBatch.unitPrice,
          purchasePrice: selectedBatch.purchasePrice || 0,
        },
      ];
    });
    setSelectedBatchId('');
    setMedSearch('');
    setQtyInput('1');
  };

  const draftTotals = useMemo(() => {
    return draftItems.reduce(
      (acc, item) => ({
        qty: acc.qty + item.quantity,
        purchaseValue: acc.purchaseValue + item.quantity * item.purchasePrice,
        saleValue: acc.saleValue + item.quantity * item.unitPrice,
      }),
      { qty: 0, purchaseValue: 0, saleValue: 0 }
    );
  }, [draftItems]);

  const handleSubmitDotation = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const service = hospitalServices.find((s) => s.id === serviceId);
    if (!service) {
      setFormError('Veuillez sélectionner un service bénéficiaire.');
      return;
    }
    if (!sourceLocation) {
      setFormError('Veuillez sélectionner un dépôt source.');
      return;
    }
    if (!dotationDate) {
      setFormError('La date de dotation est obligatoire.');
      return;
    }
    if (draftItems.length === 0) {
      setFormError('Ajoutez au moins un médicament à la dotation.');
      return;
    }

    const dotation: ServiceDotation = {
      id: generateDotationId(serviceDotations),
      dotationDate,
      dotationTime: dotationTime || getCurrentTimeString(),
      periodLabel: dotationDate.slice(0, 7),
      serviceId: service.id,
      serviceName: service.name,
      sourceLocation,
      requestedBy: requestedBy.trim() || undefined,
      deliveredBy: activeUser.fullName,
      notes: notes.trim() || undefined,
      items: draftItems,
      totalQuantity: draftTotals.qty,
      totalPurchaseValue: draftTotals.purchaseValue,
      totalSaleValue: draftTotals.saleValue,
      status: 'Validée',
    };

    onCreateServiceDotation(dotation);
    setFeedback(
      `Dotation ${dotation.id} enregistrée pour le service « ${service.name} » (${dotation.totalQuantity} unité(s) déduite(s) de ${sourceLocation}).`
    );
    // Ensure new dotation is visible in active period if outside current range
    if (
      (dateFrom && dotationDate < dateFrom) ||
      (dateTo && dotationDate > dateTo)
    ) {
      setPeriodPreset('all');
      setDateFrom('');
      setDateTo('');
    }
    setExpandedId(dotation.id);
    resetForm();
    setShowForm(false);
  };

  // Filtered dotations for tracking & summaries
  const filteredDotations = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return serviceDotations
      .filter((dot) => {
        if (dateFrom && dot.dotationDate < dateFrom) return false;
        if (dateTo && dot.dotationDate > dateTo) return false;
        if (serviceFilter !== 'ALL' && dot.serviceId !== serviceFilter) {
          return false;
        }
        if (depotFilter !== 'ALL' && dot.sourceLocation !== depotFilter) {
          return false;
        }
        if (statusFilter !== 'ALL' && dot.status !== statusFilter) return false;
        if (!q) return true;
        return (
          dot.id.toLowerCase().includes(q) ||
          dot.serviceName.toLowerCase().includes(q) ||
          (dot.requestedBy || '').toLowerCase().includes(q) ||
          dot.sourceLocation.toLowerCase().includes(q) ||
          dot.items.some(
            (i) =>
              i.medicationName.toLowerCase().includes(q) ||
              i.dci.toLowerCase().includes(q) ||
              i.batchNumber.toLowerCase().includes(q)
          )
        );
      })
      .sort((a, b) =>
        `${b.dotationDate} ${b.dotationTime || ''}`.localeCompare(
          `${a.dotationDate} ${a.dotationTime || ''}`
        )
      );
  }, [
    serviceDotations,
    dateFrom,
    dateTo,
    serviceFilter,
    depotFilter,
    statusFilter,
    historySearch,
  ]);

  // Validated dotations only for KPIs & consumption totals
  const validatedInPeriod = useMemo(
    () => filteredDotations.filter((d) => d.status === 'Validée'),
    [filteredDotations]
  );

  const kpis = useMemo(() => {
    let totalUnits = 0;
    let totalPurchaseValue = 0;
    let totalSaleValue = 0;
    const serviceSet = new Set<string>();
    for (const d of validatedInPeriod) {
      totalUnits += d.totalQuantity;
      totalPurchaseValue += d.totalPurchaseValue;
      totalSaleValue += d.totalSaleValue;
      serviceSet.add(d.serviceId);
    }
    return {
      count: validatedInPeriod.length,
      totalUnits,
      totalPurchaseValue,
      totalSaleValue,
      servicesCount: serviceSet.size,
    };
  }, [validatedInPeriod]);

  // Aggregated summary by service
  const summaryByService = useMemo(() => {
    const map = new Map<
      string,
      {
        serviceId: string;
        serviceName: string;
        dotationCount: number;
        totalUnits: number;
        totalPurchaseValue: number;
        totalSaleValue: number;
        lastDate: string;
      }
    >();
    for (const d of validatedInPeriod) {
      const current = map.get(d.serviceId) || {
        serviceId: d.serviceId,
        serviceName: d.serviceName,
        dotationCount: 0,
        totalUnits: 0,
        totalPurchaseValue: 0,
        totalSaleValue: 0,
        lastDate: d.dotationDate,
      };
      current.dotationCount += 1;
      current.totalUnits += d.totalQuantity;
      current.totalPurchaseValue += d.totalPurchaseValue;
      current.totalSaleValue += d.totalSaleValue;
      if (d.dotationDate > current.lastDate) current.lastDate = d.dotationDate;
      map.set(d.serviceId, current);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.totalPurchaseValue - a.totalPurchaseValue
    );
  }, [validatedInPeriod]);

  // Aggregated summary by medication
  const summaryByMedication = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        codeCip: string;
        medicationName: string;
        formDosage: string;
        totalUnits: number;
        totalPurchaseValue: number;
        totalSaleValue: number;
        services: Set<string>;
      }
    >();
    for (const d of validatedInPeriod) {
      for (const item of d.items) {
        const key = item.catalogId || item.codeCip || item.medicationName;
        const current = map.get(key) || {
          key,
          codeCip: item.codeCip,
          medicationName: item.medicationName,
          formDosage: item.formDosage,
          totalUnits: 0,
          totalPurchaseValue: 0,
          totalSaleValue: 0,
          services: new Set<string>(),
        };
        current.totalUnits += item.quantity;
        current.totalPurchaseValue += item.quantity * item.purchasePrice;
        current.totalSaleValue += item.quantity * item.unitPrice;
        current.services.add(d.serviceName);
        map.set(key, current);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalUnits - a.totalUnits);
  }, [validatedInPeriod]);

  const serviceOptionsForFilter = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of hospitalServices) {
      map.set(s.id, s.name);
    }
    for (const d of serviceDotations) {
      if (!map.has(d.serviceId)) map.set(d.serviceId, d.serviceName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [hospitalServices, serviceDotations]);

  const getPeriodLabelText = () => {
    if (periodPreset === 'this_month') return `Ce mois (${dateFrom} au ${dateTo})`;
    if (periodPreset === 'prev_month') return `Mois précédent (${dateFrom} au ${dateTo})`;
    if (periodPreset === 'this_year') return `Cette année (${dateFrom} au ${dateTo})`;
    if (periodPreset === 'all') return 'Toute la période';
    if (dateFrom && dateTo) return `${dateFrom} au ${dateTo}`;
    if (dateFrom) return `À partir du ${dateFrom}`;
    if (dateTo) return `Jusqu'au ${dateTo}`;
    return 'Période personnalisée';
  };

  const handleOpenPrintPreview = (dot: ServiceDotation) => {
    setPrintableDotation(dot);
  };

  const handleExportSummaryPdf = () => {
    const selectedServiceLabel =
      serviceFilter === 'ALL'
        ? 'Tous les services'
        : serviceOptionsForFilter.find((s) => s.id === serviceFilter)?.name ||
          serviceFilter;
    const selectedDepotLabel =
      depotFilter === 'ALL' ? 'Tous les dépôts' : depotFilter;

    exportServiceDotationsSummaryPdf(
      {
        mode: reportView,
        periodLabel: getPeriodLabelText(),
        serviceFilterLabel: selectedServiceLabel,
        depotFilterLabel: selectedDepotLabel,
        totalBons: kpis.count,
        totalUnits: kpis.totalUnits,
        totalPurchaseValue: kpis.totalPurchaseValue,
        totalSaleValue: kpis.totalSaleValue,
        bons: filteredDotations,
        byService: summaryByService,
        byMedication: summaryByMedication.map((m) => ({
          codeCip: m.codeCip,
          medicationName: m.medicationName,
          formDosage: m.formDosage,
          totalUnits: m.totalUnits,
          totalPurchaseValue: m.totalPurchaseValue,
          servicesLabel: Array.from(m.services).join(', '),
        })),
      },
      documentHeaderConfig
    );
  };

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <p className="text-xs text-slate-600">
          Attribuez des médicaments aux services médicaux et suivez les
          consommations cumulées par période, par service ou par médicament.
        </p>
        <button
          type="button"
          onClick={() => {
            if (!showForm) resetForm();
            setShowForm((v) => !v);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {showForm ? (
            <>
              <X className="w-4 h-4" />
              Fermer le formulaire
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" />
              Nouvelle dotation service
            </>
          )}
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 text-xs text-emerald-950 no-print">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="font-medium">{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* New Service Dotation Form */}
      {showForm && (
        <form
          onSubmit={handleSubmitDotation}
          className="bg-white border border-teal-200 rounded-xl p-5 space-y-4 shadow-xs no-print"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-teal-700" />
                Enregistrer une dotation en médicaments
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                La validation déduit automatiquement les quantités du lot
                sélectionné dans le dépôt source.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Service bénéficiaire *
              </label>
              <select
                required
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">— Sélectionner un service —</option>
                {activeServices.map((srv) => (
                  <option key={srv.id} value={srv.id}>
                    {srv.name} ({srv.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Dépôt source *
              </label>
              <select
                required
                value={sourceLocation}
                onChange={(e) => {
                  setSourceLocation(e.target.value);
                  setSelectedBatchId('');
                  setDraftItems([]);
                }}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {visibleStorageLocations.map((loc) => (
                  <option key={loc.id} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Date de dotation *
              </label>
              <input
                type="date"
                required
                value={dotationDate}
                onChange={(e) => setDotationDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Demandeur / Responsable
              </label>
              <input
                type="text"
                list="dotation-practitioners-list"
                value={requestedBy}
                onChange={(e) => setRequestedBy(e.target.value)}
                placeholder="Ex: Major / Médecin du service"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <datalist id="dotation-practitioners-list">
                {activePractitioners.map((p) => (
                  <option key={p.id} value={p.name} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Observations / Motif de la dotation
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Dotation hebdomadaire, réapprovisionnement chariot d’urgence..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Heure
              </label>
              <input
                type="time"
                value={dotationTime}
                onChange={(e) => setDotationTime(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {/* Add medication line */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <span className="block text-xs font-semibold text-slate-800">
              Ajouter un médicament depuis « {sourceLocation || '—'} »
            </span>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Filtrer les lots en stock
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={medSearch}
                    onChange={(e) => setMedSearch(e.target.value)}
                    placeholder="Nom, DCI, code ou n° lot..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="md:col-span-5">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Médicament / Lot disponible (FEFO)
                </label>
                <select
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">
                    — Choisir un lot ({availableBatches.length} disponible(s)) —
                  </option>
                  {availableBatches.map((m) => {
                    const used =
                      draftItems.find((i) => i.sourceMedicationId === m.id)
                        ?.quantity || 0;
                    const avail = m.stockQuantity - used;
                    return (
                      <option key={m.id} value={m.id}>
                        {m.name} · Lot {m.batchNumber} · Exp. {m.expiryDate} ·
                        Dispo : {avail}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="md:col-span-1">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Qté
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, selectedBatchAvailableQty)}
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={handleAddDraftItem}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter
                </button>
              </div>
            </div>
          </div>

          {/* Draft table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-3">Médicament</th>
                  <th className="py-2.5 px-3">Lot & Péremption</th>
                  <th className="py-2.5 px-3 text-right">Qté</th>
                  <th className="py-2.5 px-3 text-right">Valeur achat</th>
                  <th className="py-2.5 px-3 text-right">Retirer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {draftItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-6 text-center text-slate-500"
                    >
                      Aucun médicament ajouté pour le moment.
                    </td>
                  </tr>
                ) : (
                  draftItems.map((item) => (
                    <tr key={item.sourceMedicationId}>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">
                          {item.medicationName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.dci} · {item.formDosage}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">
                        {item.batchNumber} · Exp. {item.expiryDate}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {formatCFA(item.quantity * item.purchasePrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftItems((prev) =>
                              prev.filter(
                                (i) =>
                                  i.sourceMedicationId !==
                                  item.sourceMedicationId
                              )
                            )
                          }
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          title="Retirer cette ligne"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {draftItems.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 text-xs font-bold">
                    <td colSpan={2} className="py-2.5 px-3 text-slate-700">
                      Total dotation ({draftItems.length} ligne(s))
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {draftTotals.qty}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-teal-800">
                      {formatCFA(draftTotals.purchaseValue)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {formError && (
            <div className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Valider la dotation & décrémenter le stock
            </button>
          </div>
        </form>
      )}

      {/* Period Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <Calendar className="w-4 h-4 text-teal-700" />
            Période de suivi des dotations
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'this_month', label: 'Ce mois' },
                { id: 'prev_month', label: 'Mois précédent' },
                { id: 'this_year', label: 'Cette année' },
                { id: 'all', label: 'Tout' },
              ] as { id: PeriodPreset; label: string }[]
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPeriodPreset(preset.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  periodPreset === preset.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Du
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setPeriodPreset('custom');
                setDateFrom(e.target.value);
              }}
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Au
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setPeriodPreset('custom');
                setDateTo(e.target.value);
              }}
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Service
            </label>
            <select
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="ALL">Tous les services</option>
              {serviceOptionsForFilter.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Dépôt source
            </label>
            <select
              value={depotFilter}
              onChange={(e) => setDepotFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="ALL">Tous les dépôts</option>
              {visibleStorageLocations.map((loc) => (
                <option key={loc.id} value={loc.name}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Statut
            </label>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as 'ALL' | 'Validée' | 'Annulée'
                )
              }
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="ALL">Tous statuts</option>
              <option value="Validée">Validées</option>
              <option value="Annulée">Annulées</option>
            </select>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-500 block">
            Dotations validées
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {kpis.count}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-500 block">
            Unités dotées
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-teal-700 mt-1 block">
            {kpis.totalUnits}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-500 block">
            Coût d’achat doté
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {formatCFA(kpis.totalPurchaseValue)}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-500 block">
            Services dotés
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {kpis.servicesCount}
          </span>
        </div>
      </div>

      {/* View Switcher + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setReportView('bons')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              reportView === 'bons'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bons ({filteredDotations.length})
          </button>
          <button
            type="button"
            onClick={() => setReportView('services')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
              reportView === 'services'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            Par service ({summaryByService.length})
          </button>
          <button
            type="button"
            onClick={() => setReportView('medicaments')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
              reportView === 'medicaments'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Par médicament ({summaryByMedication.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Rechercher bon, service, lot, médicament..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <button
            type="button"
            onClick={handleExportSummaryPdf}
            disabled={filteredDotations.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
            title="Exporter le récapitulatif de la période en PDF"
          >
            <FileDown className="w-3.5 h-3.5" />
            PDF période
          </button>
        </div>
      </div>

      {/* Report View: Bons list */}
      {reportView === 'bons' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
          {filteredDotations.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-slate-500">
              Aucune dotation de service enregistrée sur la période sélectionnée.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredDotations.map((dot) => {
                const isExpanded = expandedId === dot.id;
                const isConfirmingCancel = confirmCancelId === dot.id;
                return (
                  <div key={dot.id} className="bg-white">
                    <div className="px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : dot.id)
                        }
                        className="flex-1 text-left flex items-start gap-3 cursor-pointer min-w-0"
                      >
                        <span className="mt-0.5 text-slate-400">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-teal-800">
                              {dot.id}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              {dot.serviceName}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                                dot.status === 'Validée'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-rose-50 text-rose-800 border-rose-200'
                              }`}
                            >
                              {dot.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                            {dot.dotationDate}
                            {dot.dotationTime ? ` ${dot.dotationTime}` : ''} ·{' '}
                            <span className="font-sans">
                              {dot.sourceLocation}
                              {dot.requestedBy
                                ? ` · Dem. : ${dot.requestedBy}`
                                : ''}
                            </span>
                          </p>
                        </div>
                      </button>

                      <div className="flex flex-wrap items-center gap-3 shrink-0 pl-7 lg:pl-0">
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-xs font-bold text-slate-900">
                            {dot.totalQuantity} unité(s)
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {formatCFA(dot.totalPurchaseValue)}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            exportServiceDotationPdf(dot, documentHeaderConfig)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-md cursor-pointer"
                          title="Télécharger le bon de dotation en PDF"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          PDF
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenPrintPreview(dot)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
                          title="Aperçu et impression du bon de dotation"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Imprimer
                        </button>

                        {dot.status === 'Validée' && (
                          isConfirmingCancel ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onCancelServiceDotation(
                                    dot.id,
                                    activeUser.fullName
                                  );
                                  setConfirmCancelId(null);
                                  setFeedback(
                                    `Dotation ${dot.id} annulée : les quantités ont été restituées au dépôt ${dot.sourceLocation}.`
                                  );
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md cursor-pointer"
                              >
                                Confirmer
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="px-2 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                              >
                                Non
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(dot.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-md cursor-pointer"
                              title="Annuler et restituer le stock"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Annuler
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-1 bg-slate-50/70 border-t border-slate-100 space-y-2.5">
                        {(dot.notes || dot.cancelledAt) && (
                          <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                            {dot.notes && (
                              <span>
                                <strong>Observations :</strong> {dot.notes}
                              </span>
                            )}
                            <span>
                              <strong>Délivré par :</strong> {dot.deliveredBy}
                            </span>
                            {dot.cancelledAt && (
                              <span className="text-rose-700">
                                <strong>Annulée le :</strong> {dot.cancelledAt}{' '}
                                par {dot.cancelledBy}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                                <th className="py-2 px-3">Médicament</th>
                                <th className="py-2 px-3">Lot & Exp.</th>
                                <th className="py-2 px-3 text-right">Qté</th>
                                <th className="py-2 px-3 text-right">
                                  Coût unitaire
                                </th>
                                <th className="py-2 px-3 text-right">
                                  Total achat
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {dot.items.map((item) => (
                                <tr key={item.sourceMedicationId}>
                                  <td className="py-2 px-3">
                                    <span className="font-semibold text-slate-900">
                                      {item.medicationName}
                                    </span>
                                    <span className="block text-[11px] text-slate-500">
                                      {item.codeCip} · {item.dci}
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                                    {item.batchNumber} · {item.expiryDate}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                                    {item.quantity}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                                    {formatCFA(item.purchasePrice)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">
                                    {formatCFA(
                                      item.quantity * item.purchasePrice
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Report View: Summary by Service */}
      {reportView === 'services' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Service médical</th>
                  <th className="py-2.5 px-4 text-right">Nb dotations</th>
                  <th className="py-2.5 px-4 text-right">Unités dotées</th>
                  <th className="py-2.5 px-4 text-right">Coût d’achat</th>
                  <th className="py-2.5 px-4 text-right">Part (%)</th>
                  <th className="py-2.5 px-4 text-right">Dernière dotation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {summaryByService.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-slate-500"
                    >
                      Aucune dotation validée sur cette période.
                    </td>
                  </tr>
                ) : (
                  summaryByService.map((row) => {
                    const share =
                      kpis.totalPurchaseValue > 0
                        ? (row.totalPurchaseValue / kpis.totalPurchaseValue) *
                          100
                        : 0;
                    return (
                      <tr key={row.serviceId} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {row.serviceName}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {row.dotationCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-teal-800 tabular-nums">
                          {row.totalUnits}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                          {formatCFA(row.totalPurchaseValue)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                          {share.toFixed(1)}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-500">
                          {row.lastDate}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Report View: Summary by Medication */}
      {reportView === 'medicaments' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Code & Médicament</th>
                  <th className="py-2.5 px-4">Services destinataires</th>
                  <th className="py-2.5 px-4 text-right">Quantité cumulée</th>
                  <th className="py-2.5 px-4 text-right">Valeur achat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {summaryByMedication.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-10 text-center text-slate-500"
                    >
                      Aucun médicament doté sur cette période.
                    </td>
                  </tr>
                ) : (
                  summaryByMedication.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {row.medicationName}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {row.codeCip} · {row.formDosage}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {Array.from(row.services).join(', ')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-teal-800 tabular-nums">
                        {row.totalUnits}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                        {formatCFA(row.totalPurchaseValue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Print Preview Modal for Bon de Dotation */}
      {printableDotation && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto print:static print:inset-auto print:p-0 print:bg-white print:block print:overflow-visible"
          role="dialog"
          aria-modal="true"
          aria-label={`Aperçu bon de dotation ${printableDotation.id}`}
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:border-0 print:shadow-none print:rounded-none print:overflow-visible">
            {/* Modal Toolbar (hidden in print) */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50 no-print shrink-0">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Bon de dotation · {printableDotation.id}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {printableDotation.serviceName} ·{' '}
                  {printableDotation.dotationDate}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportServiceDotationPdf(
                      printableDotation,
                      documentHeaderConfig
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Télécharger PDF
                </button>
                <button
                  type="button"
                  onClick={() => printDocumentWithLayout(documentHeaderConfig)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimer
                </button>
                <button
                  type="button"
                  onClick={() => setPrintableDotation(null)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg cursor-pointer"
                  title="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Preview Body containing #printable-document */}
            <div className="overflow-y-auto p-5 sm:p-8 bg-slate-100/60 print:p-0 print:bg-white print:overflow-visible">
              <div
                id="printable-document"
                className="bg-white border border-slate-200 rounded-lg shadow-xs p-6 sm:p-8 space-y-5 text-slate-900 max-w-3xl mx-auto print:max-w-none print:border-0 print:shadow-none print:rounded-none print:p-6"
              >
                <PrintableDocumentHeader
                  config={documentHeaderConfig}
                  serviceSubtitle={
                    documentHeaderConfig.pharmacyCashierHeaderNote ||
                    'Pharmacie Hospitalière · Dotation aux Services'
                  }
                  documentTitle={`BON DE DOTATION N° ${printableDotation.id}`}
                  documentDateLabel={`Date : ${printableDotation.dotationDate}${
                    printableDotation.dotationTime
                      ? ` ${printableDotation.dotationTime}`
                      : ''
                  }`}
                  documentExtraLine={
                    printableDotation.status === 'Annulée'
                      ? 'STATUT : ANNULÉE'
                      : `Période : ${printableDotation.periodLabel}`
                  }
                />

                {printableDotation.status === 'Annulée' && (
                  <div className="px-4 py-2 bg-rose-50 border border-rose-300 rounded-lg text-center text-xs font-bold text-rose-700">
                    DOTATION ANNULÉE
                    {printableDotation.cancelledAt
                      ? ` LE ${printableDotation.cancelledAt}`
                      : ''}
                    {printableDotation.cancelledBy
                      ? ` PAR ${printableDotation.cancelledBy}`
                      : ''}{' '}
                    — QUANTITÉS RESTITUÉES AU STOCK
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 text-xs border border-slate-200 rounded-lg p-3.5 bg-slate-50/60">
                  <div>
                    <span className="text-slate-500 block text-[11px]">
                      Service bénéficiaire :
                    </span>
                    <strong className="text-sm text-teal-800">
                      {printableDotation.serviceName}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">
                      Dépôt source :
                    </span>
                    <strong>{printableDotation.sourceLocation}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">
                      Demandeur (Service) :
                    </span>
                    <span>{printableDotation.requestedBy || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">
                      Délivré par (Pharmacie) :
                    </span>
                    <span>{printableDotation.deliveredBy}</span>
                  </div>
                </div>

                <table className="w-full text-left border-collapse text-xs border border-slate-300">
                  <thead>
                    <tr className="bg-slate-900 text-white border-b border-slate-300">
                      <th className="py-2 px-3">Médicament</th>
                      <th className="py-2 px-3">Lot / Péremption</th>
                      <th className="py-2 px-3 text-right">Qté</th>
                      <th className="py-2 px-3 text-right">PU Achat</th>
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {printableDotation.items.map((item) => (
                      <tr key={item.sourceMedicationId}>
                        <td className="py-2 px-3">
                          <strong>{item.medicationName}</strong>
                          <div className="text-[10px] text-slate-500">
                            {item.dci} · {item.formDosage}
                          </div>
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px]">
                          {item.batchNumber} · {item.expiryDate}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          {item.quantity}
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          {formatCFA(item.purchasePrice)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold">
                          {formatCFA(item.quantity * item.purchasePrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 border-t border-slate-300 font-bold">
                      <td colSpan={2} className="py-2 px-3">
                        Total dotation ({printableDotation.items.length}{' '}
                        médicament{printableDotation.items.length > 1 ? 's' : ''}
                        )
                      </td>
                      <td className="py-2 px-3 text-right font-mono">
                        {printableDotation.totalQuantity}
                      </td>
                      <td />
                      <td className="py-2 px-3 text-right font-mono">
                        {formatCFA(printableDotation.totalPurchaseValue)}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {printableDotation.notes && (
                  <p className="text-xs text-slate-700">
                    <strong>Observations :</strong> {printableDotation.notes}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-6 pt-6 text-xs print-avoid-break">
                  <div className="border border-slate-300 rounded p-4 text-center">
                    <div className="font-semibold">
                      Visa Pharmacie (Délivrant)
                    </div>
                    <div className="h-12" />
                    <div className="text-[10px] text-slate-500">
                      {printableDotation.deliveredBy}
                    </div>
                  </div>
                  <div className="border border-slate-300 rounded p-4 text-center">
                    <div className="font-semibold">
                      Visa Service ({printableDotation.serviceName})
                    </div>
                    <div className="h-12" />
                    <div className="text-[10px] text-slate-500">
                      {printableDotation.requestedBy || 'Responsable / Major'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
