import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  FileDown,
  FileSpreadsheet,
  Search,
  Warehouse,
} from 'lucide-react';
import {
  ActiveUserProfile,
  DispensationRecord,
  DocumentHeaderConfig,
  MedicationBatch,
  MedicationCatalogItem,
  MedicationCategory,
  PharmacyInvoice,
  PharmacyReceipt,
  StorageLocation,
} from '../types/gcsante';
import { formatCFA } from '../data/initialData';
import { exportSoldMedicationsSummaryPdf } from '../utils/pharmacyPdfExport';

interface PharmacySalesSummaryViewProps {
  activeUser: ActiveUserProfile;
  documentHeaderConfig: DocumentHeaderConfig;
  medications: MedicationBatch[];
  medicationCatalog: MedicationCatalogItem[];
  visibleStorageLocations: StorageLocation[];
  dispensations: DispensationRecord[];
  pharmacyInvoices: PharmacyInvoice[];
  pharmacyReceipts?: PharmacyReceipt[];
}

interface RawSaleLine {
  id: string;
  timestamp: string;
  dateKey: string;
  invoiceId: string;
  receiptId?: string;
  status: 'Payée & Délivrée' | 'En attente Caisse Pharmacie';
  patientName: string;
  prescriberName: string;
  medicationId: string;
  medicationName: string;
  dci: string;
  codeCip: string;
  category: MedicationCategory | 'Autre';
  batchNumber: string;
  storageLocation: string;
  quantity: number;
  unitPrice: number;
  purchasePrice: number;
  lineRevenue: number;
  linePurchaseCost: number;
  lineMargin: number;
}

interface AggregatedMedicationSale {
  groupKey: string;
  medicationName: string;
  dci: string;
  codeCip: string;
  category: string;
  storageLocations: string[];
  salesCount: number;
  quantitySold: number;
  totalRevenue: number;
  totalPurchaseCost: number;
  grossMargin: number;
  avgUnitPrice: number;
  avgPurchasePrice: number;
  marginRate: number;
  lines: RawSaleLine[];
}

const CATEGORY_OPTIONS: ('ALL' | MedicationCategory)[] = [
  'ALL',
  'Antibiotique',
  'Antalgique',
  'Antipaludique',
  'Cardiovasculaire',
  'Soluté / Perfusion',
  'Pédiatrie',
  'Antidiabétique',
];

function extractDateKey(timestamp: string): string {
  const match = (timestamp || '').trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '2026-11-01';
}

export const PharmacySalesSummaryView: React.FC<
  PharmacySalesSummaryViewProps
> = ({
  activeUser,
  documentHeaderConfig,
  medications,
  medicationCatalog,
  visibleStorageLocations,
  dispensations,
  pharmacyInvoices,
  pharmacyReceipts = [],
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const defaultDateTo = todayIso > '2026-11-30' ? todayIso : '2026-11-30';

  const [dateFrom, setDateFrom] = useState<string>('2026-10-01');
  const [dateTo, setDateTo] = useState<string>(defaultDateTo);
  const [depotFilter, setDepotFilter] = useState<string>(
    visibleStorageLocations.length === 1
      ? visibleStorageLocations[0].name
      : 'ALL'
  );
  const [categoryFilter, setCategoryFilter] = useState<
    'ALL' | MedicationCategory
  >('ALL');
  const [salesScope, setSalesScope] = useState<'PAID_ONLY' | 'ALL_INVOICED'>(
    'PAID_ONLY'
  );
  const [groupMode, setGroupMode] = useState<'BY_MED' | 'BY_MED_DEPOT'>(
    'BY_MED'
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const visibleDepotNames = useMemo(
    () => new Set(visibleStorageLocations.map((l) => l.name)),
    [visibleStorageLocations]
  );

  // Build normalized sale lines from paid dispensations (and optionally pending pharmacy invoices)
  const rawSaleLines = useMemo<RawSaleLine[]>(() => {
    const resolveMetadata = (medicationId: string, medicationName: string) => {
      const med = medications.find(
        (m) =>
          m.id === medicationId ||
          m.name.toLowerCase() === medicationName.toLowerCase()
      );
      const cat = medicationCatalog.find(
        (c) =>
          (med?.catalogId && c.id === med.catalogId) ||
          (med?.codeCip && c.codeCip === med.codeCip) ||
          c.name.toLowerCase() === medicationName.toLowerCase()
      );
      return {
        dci: med?.dci || cat?.dci || '—',
        codeCip: med?.codeCip || cat?.codeCip || '—',
        category: (med?.category || cat?.category || 'Autre') as
          | MedicationCategory
          | 'Autre',
        fallbackPurchasePrice:
          med?.purchasePrice || cat?.suppliers?.[0]?.purchasePrice || 0,
      };
    };

    const lines: RawSaleLine[] = [];

    // 1. Settled & delivered sales (dispensations) — defensively exclude any cancelled invoice or receipt
    const cancelledInvoiceIds = new Set(
      pharmacyInvoices
        .filter((inv) => inv.status === 'Annulée')
        .map((inv) => inv.id)
    );
    const cancelledReceiptIds = new Set(
      pharmacyReceipts
        .filter((rec) => rec.status === 'Annulé')
        .map((rec) => rec.id)
    );
    dispensations.forEach((disp) => {
      if (
        (disp.pharmacyInvoiceId &&
          cancelledInvoiceIds.has(disp.pharmacyInvoiceId)) ||
        (disp.pharmacyReceiptId &&
          cancelledReceiptIds.has(disp.pharmacyReceiptId))
      ) {
        return;
      }
      const dateKey = extractDateKey(disp.timestamp);
      disp.items.forEach((item, idx) => {
        const meta = resolveMetadata(item.medicationId, item.medicationName);
        const purchasePrice =
          typeof item.purchasePrice === 'number' && item.purchasePrice > 0
            ? item.purchasePrice
            : meta.fallbackPurchasePrice;
        const lineRevenue = item.quantity * item.unitPrice;
        const linePurchaseCost = item.quantity * purchasePrice;
        lines.push({
          id: `DEL-${disp.id}-${idx}`,
          timestamp: disp.timestamp,
          dateKey,
          invoiceId: disp.pharmacyInvoiceId || disp.id,
          receiptId: disp.pharmacyReceiptId,
          status: 'Payée & Délivrée',
          patientName: disp.patientName,
          prescriberName: disp.prescriberName,
          medicationId: item.medicationId,
          medicationName: item.medicationName,
          dci: meta.dci,
          codeCip: meta.codeCip,
          category: meta.category,
          batchNumber: item.batchNumber,
          storageLocation: item.storageLocation,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          purchasePrice,
          lineRevenue,
          linePurchaseCost,
          lineMargin: lineRevenue - linePurchaseCost,
        });
      });
    });

    // 2. Optionally include pending pharmacy invoices (not yet paid at pharmacy cashier)
    if (salesScope === 'ALL_INVOICED') {
      pharmacyInvoices
        .filter((inv) => inv.status === 'En attente Caisse Pharmacie')
        .forEach((inv) => {
          const dateKey = extractDateKey(inv.createdAt);
          inv.items.forEach((item, idx) => {
            const meta = resolveMetadata(item.medicationId, item.medicationName);
            const purchasePrice =
              typeof item.purchasePrice === 'number' && item.purchasePrice > 0
                ? item.purchasePrice
                : meta.fallbackPurchasePrice;
            const lineRevenue = item.quantity * item.unitPrice;
            const linePurchaseCost = item.quantity * purchasePrice;
            lines.push({
              id: `INV-${inv.id}-${idx}`,
              timestamp: inv.createdAt,
              dateKey,
              invoiceId: inv.id,
              status: 'En attente Caisse Pharmacie',
              patientName: inv.patientName,
              prescriberName: inv.prescriberName,
              medicationId: item.medicationId,
              medicationName: item.medicationName,
              dci: meta.dci,
              codeCip: meta.codeCip,
              category: meta.category,
              batchNumber: item.batchNumber,
              storageLocation: item.storageLocation,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              purchasePrice,
              lineRevenue,
              linePurchaseCost,
              lineMargin: lineRevenue - linePurchaseCost,
            });
          });
        });
    }

    return lines;
  }, [
    dispensations,
    pharmacyInvoices,
    pharmacyReceipts,
    medications,
    medicationCatalog,
    salesScope,
  ]);

  const filteredLines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rawSaleLines.filter((line) => {
      if (
        visibleStorageLocations.length > 0 &&
        activeUser.pole === 'pharmacie' &&
        activeUser.service === 'facturation' &&
        !visibleDepotNames.has(line.storageLocation)
      ) {
        return false;
      }
      if (dateFrom && line.dateKey < dateFrom) return false;
      if (dateTo && line.dateKey > dateTo) return false;
      if (depotFilter !== 'ALL' && line.storageLocation !== depotFilter) {
        return false;
      }
      if (categoryFilter !== 'ALL' && line.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        line.medicationName.toLowerCase().includes(q) ||
        line.dci.toLowerCase().includes(q) ||
        line.codeCip.toLowerCase().includes(q) ||
        line.batchNumber.toLowerCase().includes(q) ||
        line.storageLocation.toLowerCase().includes(q) ||
        line.patientName.toLowerCase().includes(q)
      );
    });
  }, [
    rawSaleLines,
    visibleStorageLocations.length,
    activeUser.pole,
    activeUser.service,
    visibleDepotNames,
    dateFrom,
    dateTo,
    depotFilter,
    categoryFilter,
    searchQuery,
  ]);

  // Group filtered sale lines into synthesis rows
  const aggregatedSales = useMemo<AggregatedMedicationSale[]>(() => {
    const map = new Map<string, AggregatedMedicationSale>();

    for (const line of filteredLines) {
      const medKey = line.medicationName.toLowerCase();
      const groupKey =
        groupMode === 'BY_MED_DEPOT'
          ? `${medKey}::${line.storageLocation.toLowerCase()}`
          : medKey;

      const existing = map.get(groupKey);
      if (!existing) {
        map.set(groupKey, {
          groupKey,
          medicationName: line.medicationName,
          dci: line.dci,
          codeCip: line.codeCip,
          category: line.category,
          storageLocations: [line.storageLocation],
          salesCount: 1,
          quantitySold: line.quantity,
          totalRevenue: line.lineRevenue,
          totalPurchaseCost: line.linePurchaseCost,
          grossMargin: line.lineMargin,
          avgUnitPrice: line.unitPrice,
          avgPurchasePrice: line.purchasePrice,
          marginRate:
            line.lineRevenue > 0
              ? (line.lineMargin / line.lineRevenue) * 100
              : 0,
          lines: [line],
        });
      } else {
        existing.salesCount += 1;
        existing.quantitySold += line.quantity;
        existing.totalRevenue += line.lineRevenue;
        existing.totalPurchaseCost += line.linePurchaseCost;
        existing.grossMargin += line.lineMargin;
        if (!existing.storageLocations.includes(line.storageLocation)) {
          existing.storageLocations.push(line.storageLocation);
        }
        existing.avgUnitPrice =
          existing.quantitySold > 0
            ? Math.round(existing.totalRevenue / existing.quantitySold)
            : 0;
        existing.avgPurchasePrice =
          existing.quantitySold > 0
            ? Math.round(existing.totalPurchaseCost / existing.quantitySold)
            : 0;
        existing.marginRate =
          existing.totalRevenue > 0
            ? (existing.grossMargin / existing.totalRevenue) * 100
            : 0;
        existing.lines.push(line);
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.totalRevenue - a.totalRevenue || b.quantitySold - a.quantitySold
    );
  }, [filteredLines, groupMode]);

  const totals = useMemo(() => {
    const distinctInvoices = new Set(filteredLines.map((l) => l.invoiceId)).size;
    const quantitySold = aggregatedSales.reduce(
      (s, r) => s + r.quantitySold,
      0
    );
    const totalRevenue = aggregatedSales.reduce(
      (s, r) => s + r.totalRevenue,
      0
    );
    const totalPurchaseCost = aggregatedSales.reduce(
      (s, r) => s + r.totalPurchaseCost,
      0
    );
    const totalGrossMargin = totalRevenue - totalPurchaseCost;
    const marginRate =
      totalRevenue > 0 ? (totalGrossMargin / totalRevenue) * 100 : 0;

    return {
      distinctMedications: aggregatedSales.length,
      distinctInvoices,
      quantitySold,
      totalRevenue,
      totalPurchaseCost,
      totalGrossMargin,
      marginRate,
    };
  }, [aggregatedSales, filteredLines]);

  // Per-depot sales summary breakdown (shown when viewing ALL depots)
  const depotBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        storageLocation: string;
        salesLines: number;
        quantitySold: number;
        totalRevenue: number;
        totalPurchaseCost: number;
        grossMargin: number;
      }
    >();
    for (const line of filteredLines) {
      const existing = map.get(line.storageLocation);
      if (!existing) {
        map.set(line.storageLocation, {
          storageLocation: line.storageLocation,
          salesLines: 1,
          quantitySold: line.quantity,
          totalRevenue: line.lineRevenue,
          totalPurchaseCost: line.linePurchaseCost,
          grossMargin: line.lineMargin,
        });
      } else {
        existing.salesLines += 1;
        existing.quantitySold += line.quantity;
        existing.totalRevenue += line.lineRevenue;
        existing.totalPurchaseCost += line.linePurchaseCost;
        existing.grossMargin += line.lineMargin;
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => b.totalRevenue - a.totalRevenue
    );
  }, [filteredLines]);

  // Cancelled pharmacy invoices & receipts excluded in the selected period
  const cancelledSummary = useMemo(() => {
    const cancelledInvoices = pharmacyInvoices.filter((inv) => {
      if (inv.status !== 'Annulée') return false;
      const dateKey = extractDateKey(inv.cancelledAt || inv.createdAt);
      if (dateFrom && dateKey < dateFrom) return false;
      if (dateTo && dateKey > dateTo) return false;
      return true;
    });
    const cancelledReceipts = pharmacyReceipts.filter((rec) => {
      if (rec.status !== 'Annulé') return false;
      const linked = pharmacyInvoices.find(
        (inv) => inv.id === rec.pharmacyInvoiceId
      );
      if (linked?.status === 'Annulée') return false;
      const dateKey = extractDateKey(rec.cancelledAt || rec.paidAt);
      if (dateFrom && dateKey < dateFrom) return false;
      if (dateTo && dateKey > dateTo) return false;
      return true;
    });
    return {
      invoicesCount: cancelledInvoices.length,
      invoicesAmount: cancelledInvoices.reduce(
        (s, inv) => s + (Number(inv.subtotal) || 0),
        0
      ),
      receiptsCount: cancelledReceipts.length,
      receiptsAmount: cancelledReceipts.reduce(
        (s, rec) => s + (Number(rec.amountDue) || 0),
        0
      ),
    };
  }, [pharmacyInvoices, pharmacyReceipts, dateFrom, dateTo]);

  const applyPeriodPreset = (preset: 'ALL' | 'NOV_2026' | 'OCT_2026' | 'TODAY') => {
    if (preset === 'ALL') {
      setDateFrom('2026-09-01');
      setDateTo(defaultDateTo);
    } else if (preset === 'NOV_2026') {
      setDateFrom('2026-11-01');
      setDateTo('2026-11-30');
    } else if (preset === 'OCT_2026') {
      setDateFrom('2026-10-01');
      setDateTo('2026-10-31');
    } else if (preset === 'TODAY') {
      setDateFrom(todayIso);
      setDateTo(todayIso);
    }
  };

  const handleExportPdf = () => {
    exportSoldMedicationsSummaryPdf(
      {
        dateFrom,
        dateTo,
        storageLocationLabel:
          depotFilter === 'ALL' ? 'Tous les lieux de stockage' : depotFilter,
        scopeLabel:
          salesScope === 'PAID_ONLY'
            ? 'Ventes encaissées & délivrées'
            : 'Toutes factures (incl. en attente)',
        rows: aggregatedSales.map((r) => ({
          medicationName: r.medicationName,
          dci: r.dci,
          codeCip: r.codeCip,
          storageLocationsLabel: r.storageLocations.join(', '),
          salesCount: r.salesCount,
          quantitySold: r.quantitySold,
          avgPurchasePrice: r.avgPurchasePrice,
          avgUnitPrice: r.avgUnitPrice,
          totalRevenue: r.totalRevenue,
          totalPurchaseCost: r.totalPurchaseCost,
          grossMargin: r.grossMargin,
          marginRate: r.marginRate,
        })),
        totalQuantitySold: totals.quantitySold,
        totalRevenue: totals.totalRevenue,
        totalPurchaseCost: totals.totalPurchaseCost,
        totalGrossMargin: totals.totalGrossMargin,
        generatedBy: `${activeUser.fullName} (${activeUser.roleLabel})`,
      },
      documentHeaderConfig
    );
  };

  const handleExportExcel = () => {
    const sheetRows = aggregatedSales.map((r) => ({
      'Code CIP': r.codeCip,
      Médicament: r.medicationName,
      DCI: r.dci,
      Catégorie: r.category,
      'Lieu(x) de stockage': r.storageLocations.join(' / '),
      'Nb ventes': r.salesCount,
      'Quantité vendue': r.quantitySold,
      'P.U. Achat moy.': r.avgPurchasePrice,
      'P.U. Vente moy.': r.avgUnitPrice,
      "Chiffre d'affaires": r.totalRevenue,
      "Coût d'achat": r.totalPurchaseCost,
      'Marge brute': r.grossMargin,
      'Taux marge (%)': Number(r.marginRate.toFixed(1)),
    }));
    const ws = XLSX.utils.json_to_sheet(sheetRows);
    ws['!cols'] = [
      { wch: 15 },
      { wch: 30 },
      { wch: 24 },
      { wch: 18 },
      { wch: 32 },
      { wch: 11 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 18 },
      { wch: 16 },
      { wch: 16 },
      { wch: 14 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Synthèse Ventes');
    XLSX.writeFile(
      wb,
      `synthese_medicaments_vendus_${dateFrom || 'debut'}_${
        dateTo || 'fin'
      }.xlsx`
    );
  };

  return (
    <div className="space-y-6">
      {/* Period, Depot & Scope Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Du (Date début)
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Au (Date fin)
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Lieu de stockage
              </label>
              <div className="relative">
                <Warehouse className="w-3.5 h-3.5 text-teal-700 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={depotFilter}
                  onChange={(e) => setDepotFilter(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {visibleStorageLocations.length > 1 && (
                    <option value="ALL">
                      Tous les lieux ({visibleStorageLocations.length})
                    </option>
                  )}
                  {visibleStorageLocations.map((loc) => (
                    <option key={loc.id} value={loc.name}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Catégorie thérapeutique
              </label>
              <select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(
                    e.target.value as 'ALL' | MedicationCategory
                  )
                }
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'ALL' ? 'Toutes les catégories' : cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={aggregatedSales.length === 0}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-teal-700" />
              Export Excel
            </button>
            <button
              type="button"
              disabled={aggregatedSales.length === 0}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              Imprimer PDF
            </button>
          </div>
        </div>

        {/* Search + Scope + Grouping + Quick Presets */}
        <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher médicament, DCI, CIP, patient..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setSalesScope('PAID_ONLY')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  salesScope === 'PAID_ONLY'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ventes encaissées
              </button>
              <button
                type="button"
                onClick={() => setSalesScope('ALL_INVOICED')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  salesScope === 'ALL_INVOICED'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Incl. en attente caisse
              </button>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setGroupMode('BY_MED')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  groupMode === 'BY_MED'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Par médicament
              </button>
              <button
                type="button"
                onClick={() => setGroupMode('BY_MED_DEPOT')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  groupMode === 'BY_MED_DEPOT'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Par médicament & dépôt
              </button>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => applyPeriodPreset('ALL')}
                className="px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-white rounded-md whitespace-nowrap cursor-pointer"
              >
                Tout
              </button>
              <button
                type="button"
                onClick={() => applyPeriodPreset('NOV_2026')}
                className="px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-white rounded-md whitespace-nowrap cursor-pointer"
              >
                Nov. 2026
              </button>
              <button
                type="button"
                onClick={() => applyPeriodPreset('TODAY')}
                className="px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-white rounded-md whitespace-nowrap cursor-pointer"
              >
                Aujourd’hui
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 5-Column Divided KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Spécialités vendues
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {totals.distinctMedications}
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">
            {totals.distinctInvoices} ordonnance(s) / facture(s)
          </span>
        </div>

        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Quantité totale vendue
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-teal-800 mt-1 block">
            {totals.quantitySold} u.
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">
            {filteredLines.length} ligne(s) de délivrance
          </span>
        </div>

        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Chiffre d’affaires (Vente)
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {formatCFA(totals.totalRevenue)}
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">
            Montant net (hors annulées)
          </span>
        </div>

        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Coût d’achat cumulé
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-700 mt-1 block">
            {formatCFA(totals.totalPurchaseCost)}
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">
            Valorisation au prix d’achat lot
          </span>
        </div>

        <div className="p-4 col-span-2 lg:col-span-1">
          <span className="text-xs font-medium text-emerald-800 block">
            Marge brute réalisée
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1 block">
            {formatCFA(totals.totalGrossMargin)}
          </span>
          <span className="text-[11px] font-mono tabular-nums text-emerald-700 block mt-0.5">
            Taux de marge : {totals.marginRate.toFixed(1)} %
          </span>
        </div>
      </div>

      {(cancelledSummary.invoicesCount > 0 ||
        cancelledSummary.receiptsCount > 0) && (
        <div className="px-4 py-2.5 bg-red-50/70 border border-red-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-red-900">
          <span className="font-medium">
            Exclusions appliquées sur la période sélectionnée :
          </span>
          <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
            <span>
              Factures annulées :{' '}
              <strong>
                {cancelledSummary.invoicesCount} (
                {formatCFA(cancelledSummary.invoicesAmount)})
              </strong>
            </span>
            <span>
              Reçus annulés :{' '}
              <strong>
                {cancelledSummary.receiptsCount} (
                {formatCFA(cancelledSummary.receiptsAmount)})
              </strong>
            </span>
          </div>
        </div>
      )}

      {/* Main Sold Medications Summary Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-900">
            Synthèse des médicaments vendus ({aggregatedSales.length} ligne
            {aggregatedSales.length > 1 ? 's' : ''})
          </span>
          <span className="text-[11px] text-slate-500">
            Cliquez sur une ligne pour consulter le détail des délivrances
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Médicament & DCI</th>
                <th className="py-3 px-3">Lieu(x) de stockage</th>
                <th className="py-3 px-2.5 text-right whitespace-nowrap">
                  Ventes
                </th>
                <th className="py-3 px-2.5 text-right whitespace-nowrap">
                  Qté vendue
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  P.U. Achat
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  P.U. Vente
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  CA Ventes
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  Coût d’achat
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Marge brute
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {aggregatedSales.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-10 px-4 text-center text-xs text-slate-500"
                  >
                    Aucune vente de médicament trouvée pour cette période et ce
                    lieu de stockage.
                  </td>
                </tr>
              ) : (
                aggregatedSales.map((row) => {
                  const isExpanded = expandedKey === row.groupKey;
                  return (
                    <React.Fragment key={row.groupKey}>
                      <tr
                        onClick={() =>
                          setExpandedKey(isExpanded ? null : row.groupKey)
                        }
                        className={`cursor-pointer transition-colors ${
                          isExpanded
                            ? 'bg-teal-50/50'
                            : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-start gap-2">
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            )}
                            <div>
                              <div className="font-semibold text-slate-900">
                                {row.medicationName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {row.dci} ·{' '}
                                <span className="font-mono">{row.codeCip}</span>{' '}
                                · {row.category}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[11px] font-medium text-teal-800">
                          {row.storageLocations.join(' · ')}
                        </td>
                        <td className="py-3 px-2.5 text-right font-mono tabular-nums text-slate-700">
                          {row.salesCount}
                        </td>
                        <td className="py-3 px-2.5 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                          {row.quantitySold} u.
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatCFA(row.avgPurchasePrice)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatCFA(row.avgUnitPrice)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                          {formatCFA(row.totalRevenue)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatCFA(row.totalPurchaseCost)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="font-bold text-emerald-700">
                            {formatCFA(row.grossMargin)}
                          </div>
                          <div className="text-[10px] text-emerald-700/80">
                            {row.marginRate.toFixed(1)} %
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={9} className="px-6 py-3">
                            <div className="text-[11px] font-semibold text-slate-700 mb-2">
                              Détail des ventes — {row.medicationName} (
                              {row.lines.length} opération
                              {row.lines.length > 1 ? 's' : ''})
                            </div>
                            <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
                              <table className="w-full text-left border-collapse text-[11px]">
                                <thead>
                                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                                    <th className="py-2 px-3">Date & Facture</th>
                                    <th className="py-2 px-3">Patient</th>
                                    <th className="py-2 px-3">Lot & Dépôt</th>
                                    <th className="py-2 px-3">Statut</th>
                                    <th className="py-2 px-3 text-right">Qté</th>
                                    <th className="py-2 px-3 text-right">
                                      CA Vente
                                    </th>
                                    <th className="py-2 px-3 text-right">
                                      Marge
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {row.lines.map((line) => (
                                    <tr key={line.id}>
                                      <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                                        <span className="text-slate-800">
                                          {line.timestamp}
                                        </span>{' '}
                                        ·{' '}
                                        <span className="text-teal-800 font-semibold">
                                          {line.invoiceId}
                                        </span>
                                      </td>
                                      <td className="py-2 px-3 text-slate-800">
                                        {line.patientName}
                                      </td>
                                      <td className="py-2 px-3 text-slate-600">
                                        <span className="font-mono text-slate-800">
                                          {line.batchNumber}
                                        </span>{' '}
                                        · {line.storageLocation}
                                      </td>
                                      <td className="py-2 px-3">
                                        <span
                                          className={
                                            line.status === 'Payée & Délivrée'
                                              ? 'text-emerald-700 font-medium'
                                              : 'text-amber-700 font-medium'
                                          }
                                        >
                                          {line.status}
                                        </span>
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                                        {line.quantity} u.
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                                        {formatCFA(line.lineRevenue)}
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                                        {formatCFA(line.lineMargin)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
            {aggregatedSales.length > 0 && (
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-300 font-semibold text-slate-900">
                  <td colSpan={3} className="py-3 px-4">
                    Total synthèse ({aggregatedSales.length} ligne
                    {aggregatedSales.length > 1 ? 's' : ''})
                  </td>
                  <td className="py-3 px-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                    {totals.quantitySold} u.
                  </td>
                  <td colSpan={2} />
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                    {formatCFA(totals.totalRevenue)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatCFA(totals.totalPurchaseCost)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                    {formatCFA(totals.totalGrossMargin)} (
                    {totals.marginRate.toFixed(1)}%)
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Per-Storage-Location Sales Breakdown when viewing ALL depots */}
      {depotFilter === 'ALL' && depotBreakdown.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900">
              Répartition des ventes par lieu de stockage
            </span>
            <span className="text-[11px] text-slate-500">
              {depotBreakdown.length} dépôt(s) actif(s) sur la période
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Lieu de stockage</th>
                  <th className="py-2.5 px-3 text-right">Lignes vendues</th>
                  <th className="py-2.5 px-3 text-right">Qté totale</th>
                  <th className="py-2.5 px-3 text-right">Chiffre d’affaires</th>
                  <th className="py-2.5 px-3 text-right">Coût d’achat</th>
                  <th className="py-2.5 px-3 text-right">Marge brute</th>
                  <th className="py-2.5 px-4 text-right">Part du CA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {depotBreakdown.map((dep) => {
                  const share =
                    totals.totalRevenue > 0
                      ? (dep.totalRevenue / totals.totalRevenue) * 100
                      : 0;
                  return (
                    <tr key={dep.storageLocation} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-semibold text-teal-900">
                        {dep.storageLocation}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {dep.salesLines}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {dep.quantitySold} u.
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatCFA(dep.totalRevenue)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {formatCFA(dep.totalPurchaseCost)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                        {formatCFA(dep.grossMargin)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {share.toFixed(1)} %
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
