import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  FileDown,
  FileSpreadsheet,
  Search,
  SlidersHorizontal,
  Warehouse,
} from 'lucide-react';
import {
  ActiveUserProfile,
  DispensationRecord,
  DocumentHeaderConfig,
  GoodsReceipt,
  ManualStockMovement,
  MedicationBatch,
  MonthlyStockClosing,
  ServiceDotation,
  StockInventory,
  StockTransfer,
  StorageLocation,
} from '../types/gcsante';
import { exportMovementJournalPdf } from '../utils/pharmacyPdfExport';

interface PharmacyMovementJournalViewProps {
  activeUser: ActiveUserProfile;
  documentHeaderConfig: DocumentHeaderConfig;
  medications: MedicationBatch[];
  visibleStorageLocations: StorageLocation[];
  goodsReceipts: GoodsReceipt[];
  stockTransfers: StockTransfer[];
  serviceDotations: ServiceDotation[];
  dispensations: DispensationRecord[];
  stockInventories: StockInventory[];
  monthlyStockClosings: MonthlyStockClosing[];
  manualStockMovements: ManualStockMovement[];
}

type MovementCategoryKey =
  | 'ALL'
  | 'RECEPTION'
  | 'TRANSFER_IN'
  | 'TRANSFER_OUT'
  | 'DOTATION'
  | 'SALE'
  | 'INVENTORY'
  | 'LOSS'
  | 'MANUAL';

interface RawMovementEvent {
  id: string;
  timestamp: string; // YYYY-MM-DD HH:mm
  dateKey: string; // YYYY-MM-DD
  category: Exclude<MovementCategoryKey, 'ALL'>;
  movementTypeLabel: string;
  reference: string;
  medicationId?: string;
  codeCip: string;
  medicationName: string;
  dci: string;
  batchNumber: string;
  storageLocation: string;
  qtyIn: number;
  qtyOut: number;
  detail: string;
  operatorName: string;
  anchorTheoretical?: number;
}

export interface ComputedMovementRow extends RawMovementEvent {
  initialStock: number;
  finalStock: number;
}

const MOVEMENT_TYPE_OPTIONS: {
  id: MovementCategoryKey;
  label: string;
}[] = [
  { id: 'ALL', label: 'Tous les mouvements' },
  { id: 'RECEPTION', label: 'Réception fournisseur' },
  { id: 'TRANSFER_IN', label: 'Transfert (Entrée)' },
  { id: 'TRANSFER_OUT', label: 'Transfert (Sortie)' },
  { id: 'DOTATION', label: 'Dotation service (Sortie)' },
  { id: 'SALE', label: 'Vente / Délivrance' },
  { id: 'INVENTORY', label: 'Ajustement inventaire' },
  { id: 'LOSS', label: 'Perte (Clôture)' },
  { id: 'MANUAL', label: 'Import Excel / Réappro.' },
];

function extractDateKey(timestamp: string): string {
  const clean = (timestamp || '').trim();
  const match = clean.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '2026-11-01';
}

function normalizeKey(str: string): string {
  return (str || '').trim().toLowerCase();
}

export const PharmacyMovementJournalView: React.FC<
  PharmacyMovementJournalViewProps
> = ({
  activeUser,
  documentHeaderConfig,
  medications,
  visibleStorageLocations,
  goodsReceipts,
  stockTransfers,
  serviceDotations,
  dispensations,
  stockInventories,
  monthlyStockClosings,
  manualStockMovements,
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
  const [typeFilter, setTypeFilter] = useState<MovementCategoryKey>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  const visibleDepotNames = useMemo(
    () => new Set(visibleStorageLocations.map((l) => l.name)),
    [visibleStorageLocations]
  );

  // Build full chronological journal with exact running Stock Initial -> Entrée / Sortie -> Stock Final
  const computedJournal = useMemo<ComputedMovementRow[]>(() => {
    const rawEvents: RawMovementEvent[] = [];

    // 1. Goods Receipts (Entrée fournisseur — uniquement après validation)
    goodsReceipts.forEach((rec) => {
      if (rec.status !== 'Validé & Entré en stock') return;
      const movementTimestamp = rec.validatedAt || rec.receiptDate;
      const dateKey = extractDateKey(movementTimestamp);
      rec.items.forEach((item, idx) => {
        rawEvents.push({
          id: `REC-${rec.id}-${idx}`,
          timestamp: movementTimestamp,
          dateKey,
          category: 'RECEPTION',
          movementTypeLabel: 'Réception fournisseur',
          reference: rec.id,
          codeCip: item.codeCip,
          medicationName: item.medicationName,
          dci: item.dci,
          batchNumber: item.batchNumber,
          storageLocation: item.storageLocation,
          qtyIn: item.quantityReceived,
          qtyOut: 0,
          detail: `${rec.supplierName} · BL ${rec.deliveryNoteRef}`,
          operatorName: rec.validatedBy || rec.receivedBy,
        });
      });
    });

    // 2. Stock Transfers (Sortie dépôt source + Entrée dépôt destination)
    stockTransfers.forEach((tr) => {
      const dateKey = extractDateKey(tr.transferDate);
      tr.items.forEach((item, idx) => {
        rawEvents.push({
          id: `TR-OUT-${tr.id}-${idx}`,
          timestamp: tr.transferDate,
          dateKey,
          category: 'TRANSFER_OUT',
          movementTypeLabel: 'Transfert (Sortie)',
          reference: tr.id,
          medicationId: item.sourceMedicationId,
          codeCip: item.codeCip,
          medicationName: item.medicationName,
          dci: item.dci,
          batchNumber: item.batchNumber,
          storageLocation: tr.sourceLocation,
          qtyIn: 0,
          qtyOut: item.quantityTransferred,
          detail: `Vers ${tr.destinationLocation} · ${tr.reason}`,
          operatorName: tr.initiatedBy,
        });

        rawEvents.push({
          id: `TR-IN-${tr.id}-${idx}`,
          timestamp: tr.transferDate,
          dateKey,
          category: 'TRANSFER_IN',
          movementTypeLabel: 'Transfert (Entrée)',
          reference: tr.id,
          codeCip: item.codeCip,
          medicationName: item.medicationName,
          dci: item.dci,
          batchNumber: item.batchNumber,
          storageLocation: tr.destinationLocation,
          qtyIn: item.quantityTransferred,
          qtyOut: 0,
          detail: `Depuis ${tr.sourceLocation} · ${tr.reason}`,
          operatorName: tr.initiatedBy,
        });
      });
    });

    // 2b. Service Dotations (Sortie vers un service hospitalier - uniquement Validée)
    serviceDotations.forEach((dot) => {
      if (dot.status !== 'Validée') return;
      const timestamp = `${dot.dotationDate}${
        dot.dotationTime ? ` ${dot.dotationTime}` : ' 00:00'
      }`;
      const dateKey = extractDateKey(dot.dotationDate);
      dot.items.forEach((item, idx) => {
        rawEvents.push({
          id: `DOT-${dot.id}-${idx}`,
          timestamp,
          dateKey,
          category: 'DOTATION',
          movementTypeLabel: 'Dotation service (Sortie)',
          reference: dot.id,
          medicationId: item.sourceMedicationId,
          codeCip: item.codeCip,
          medicationName: item.medicationName,
          dci: item.dci,
          batchNumber: item.batchNumber,
          storageLocation: dot.sourceLocation,
          qtyIn: 0,
          qtyOut: item.quantity,
          detail: `Service : ${dot.serviceName}${
            dot.requestedBy ? ` · Dem. : ${dot.requestedBy}` : ''
          }${dot.notes ? ` · ${dot.notes}` : ''}`,
          operatorName: dot.deliveredBy,
        });
      });
    });

    // 3. Dispensations / Sales (Sortie vente patient)
    dispensations.forEach((disp) => {
      const dateKey = extractDateKey(disp.timestamp);
      disp.items.forEach((item, idx) => {
        const matchedMed = medications.find((m) => m.id === item.medicationId);
        rawEvents.push({
          id: `DISP-${disp.id}-${idx}`,
          timestamp: disp.timestamp,
          dateKey,
          category: 'SALE',
          movementTypeLabel: 'Vente / Délivrance',
          reference: disp.pharmacyInvoiceId || disp.id,
          medicationId: item.medicationId,
          codeCip: matchedMed?.codeCip || '',
          medicationName: item.medicationName,
          dci: matchedMed?.dci || '',
          batchNumber: item.batchNumber,
          storageLocation: item.storageLocation,
          qtyIn: 0,
          qtyOut: item.quantity,
          detail: `Patient : ${disp.patientName} (${disp.id})`,
          operatorName: disp.pharmacistName,
        });
      });
    });

    // 4. Stock Inventory Adjustments (only variances applied to stock)
    stockInventories.forEach((inv) => {
      if (!inv.applyStockAdjustment) return;
      const dateKey = extractDateKey(inv.inventoryDate);
      inv.items.forEach((item, idx) => {
        if (item.variance === 0) return;
        const isSurplus = item.variance > 0;
        rawEvents.push({
          id: `INV-${inv.id}-${idx}`,
          timestamp: inv.inventoryDate,
          dateKey,
          category: 'INVENTORY',
          movementTypeLabel: isSurplus
            ? 'Ajustement inventaire (+)'
            : 'Ajustement inventaire (−)',
          reference: inv.id,
          medicationId: item.medicationId,
          codeCip: item.codeCip,
          medicationName: item.medicationName,
          dci: item.dci,
          batchNumber: item.batchNumber,
          storageLocation: item.storageLocation,
          qtyIn: isSurplus ? item.variance : 0,
          qtyOut: isSurplus ? 0 : Math.abs(item.variance),
          detail: item.note || inv.notes || 'Régularisation d’inventaire physique',
          operatorName: inv.conductedBy,
          anchorTheoretical: item.theoreticalQuantity,
        });
      });
    });

    // 5. Monthly Closing Losses (Sortie perte déclarée)
    monthlyStockClosings.forEach((closing) => {
      const dateKey = extractDateKey(closing.closedAt);
      closing.items.forEach((item, idx) => {
        if (!item.lossQty || item.lossQty <= 0) return;
        rawEvents.push({
          id: `LOSS-${closing.id}-${idx}`,
          timestamp: closing.closedAt,
          dateKey,
          category: 'LOSS',
          movementTypeLabel: 'Perte (Clôture)',
          reference: closing.id,
          medicationId: item.medicationId,
          codeCip: item.codeCip,
          medicationName: item.medicationName,
          dci: item.dci,
          batchNumber: item.batchNumber,
          storageLocation: item.storageLocation,
          qtyIn: 0,
          qtyOut: item.lossQty,
          detail: `${item.lossReason || 'Perte constatée'} · Clôture ${closing.monthLabel}`,
          operatorName: closing.closedBy,
        });
      });
    });

    // 6. Manual Stock Movements (Excel imports, direct restocks, manual batch additions)
    manualStockMovements.forEach((mov) => {
      rawEvents.push({
        id: mov.id,
        timestamp: mov.timestamp,
        dateKey: extractDateKey(mov.timestamp),
        category: 'MANUAL',
        movementTypeLabel: mov.movementType,
        reference: mov.reference,
        medicationId: mov.medicationId,
        codeCip: mov.codeCip,
        medicationName: mov.medicationName,
        dci: mov.dci,
        batchNumber: mov.batchNumber,
        storageLocation: mov.storageLocation,
        qtyIn: mov.qtyIn,
        qtyOut: mov.qtyOut,
        detail: mov.detail,
        operatorName: mov.operatorName,
      });
    });

    // Group events by (medication identity + batchNumber + storageLocation) to compute exact running stock balances
    const groups = new Map<string, RawMovementEvent[]>();
    const makeGroupKey = (ev: RawMovementEvent) => {
      const medKey =
        normalizeKey(ev.medicationName) || normalizeKey(ev.codeCip);
      return `${medKey}::${normalizeKey(ev.batchNumber)}::${normalizeKey(
        ev.storageLocation
      )}`;
    };

    rawEvents.forEach((ev) => {
      const key = makeGroupKey(ev);
      const bucket = groups.get(key);
      if (bucket) {
        bucket.push(ev);
      } else {
        groups.set(key, [ev]);
      }
    });

    const computed: ComputedMovementRow[] = [];

    groups.forEach((events) => {
      // Chronological order ASC
      events.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

      // Locate matching live batch in medications for ending anchor
      const sample = events[0];
      const liveBatch = medications.find(
        (m) =>
          normalizeKey(m.storageLocation) ===
            normalizeKey(sample.storageLocation) &&
          normalizeKey(m.batchNumber) === normalizeKey(sample.batchNumber) &&
          (normalizeKey(m.name) === normalizeKey(sample.medicationName) ||
            (sample.codeCip &&
              normalizeKey(m.codeCip) === normalizeKey(sample.codeCip)))
      );

      // Compute prefix deltas so opening + prefix[i] is always >= 0
      const prefixes: number[] = [0];
      let runningDelta = 0;
      for (const ev of events) {
        runningDelta += ev.qtyIn - ev.qtyOut;
        prefixes.push(runningDelta);
      }
      const minPrefix = Math.min(...prefixes);
      const totalDelta = prefixes[prefixes.length - 1];

      let openingStock: number;
      if (liveBatch) {
        openingStock = Math.max(-minPrefix, liveBatch.stockQuantity - totalDelta);
      } else if (
        events[0].anchorTheoretical !== undefined &&
        events[0].anchorTheoretical >= 0
      ) {
        openingStock = Math.max(-minPrefix, events[0].anchorTheoretical);
      } else {
        openingStock = Math.max(0, -minPrefix);
      }

      let cursor = openingStock;
      for (const ev of events) {
        const initialStock = cursor;
        const finalStock = initialStock + ev.qtyIn - ev.qtyOut;
        cursor = finalStock;
        computed.push({
          ...ev,
          initialStock,
          finalStock,
        });
      }
    });

    return computed;
  }, [
    goodsReceipts,
    stockTransfers,
    serviceDotations,
    dispensations,
    stockInventories,
    monthlyStockClosings,
    manualStockMovements,
    medications,
  ]);

  // All storage locations present in either visibleStorageLocations or movements (for full-access users)
  const depotOptions = useMemo(() => {
    const names = new Set<string>(visibleStorageLocations.map((l) => l.name));
    if (visibleStorageLocations.length > 1) {
      computedJournal.forEach((row) => {
        if (visibleDepotNames.has(row.storageLocation)) {
          names.add(row.storageLocation);
        }
      });
    }
    return Array.from(names);
  }, [visibleStorageLocations, computedJournal, visibleDepotNames]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = computedJournal.filter((row) => {
      // Respect storage location authorization for scoped pharmacy billing users
      if (
        visibleStorageLocations.length > 0 &&
        activeUser.pole === 'pharmacie' &&
        activeUser.service === 'facturation' &&
        !visibleDepotNames.has(row.storageLocation)
      ) {
        return false;
      }

      if (dateFrom && row.dateKey < dateFrom) return false;
      if (dateTo && row.dateKey > dateTo) return false;
      if (depotFilter !== 'ALL' && row.storageLocation !== depotFilter) {
        return false;
      }
      if (typeFilter !== 'ALL' && row.category !== typeFilter) return false;

      if (!q) return true;
      return (
        row.medicationName.toLowerCase().includes(q) ||
        row.dci.toLowerCase().includes(q) ||
        row.batchNumber.toLowerCase().includes(q) ||
        row.reference.toLowerCase().includes(q) ||
        row.storageLocation.toLowerCase().includes(q) ||
        row.detail.toLowerCase().includes(q) ||
        row.movementTypeLabel.toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) =>
      sortOrder === 'desc'
        ? b.timestamp.localeCompare(a.timestamp)
        : a.timestamp.localeCompare(b.timestamp)
    );
  }, [
    computedJournal,
    visibleStorageLocations.length,
    activeUser.pole,
    activeUser.service,
    visibleDepotNames,
    dateFrom,
    dateTo,
    depotFilter,
    typeFilter,
    searchQuery,
    sortOrder,
  ]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        entries: acc.entries + r.qtyIn,
        exits: acc.exits + r.qtyOut,
        entriesCount: acc.entriesCount + (r.qtyIn > 0 ? 1 : 0),
        exitsCount: acc.exitsCount + (r.qtyOut > 0 ? 1 : 0),
      }),
      { entries: 0, exits: 0, entriesCount: 0, exitsCount: 0 }
    );
  }, [filteredRows]);

  const netVariation = totals.entries - totals.exits;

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
    const selectedTypeLabel =
      MOVEMENT_TYPE_OPTIONS.find((t) => t.id === typeFilter)?.label ||
      'Tous les mouvements';
    exportMovementJournalPdf(
      {
        dateFrom,
        dateTo,
        storageLocationLabel:
          depotFilter === 'ALL' ? 'Tous les lieux de stockage' : depotFilter,
        movementTypeFilterLabel: selectedTypeLabel,
        rows: filteredRows.map((r) => ({
          timestamp: r.timestamp,
          reference: r.reference,
          movementTypeLabel: r.movementTypeLabel,
          medicationName: r.medicationName,
          batchNumber: r.batchNumber,
          storageLocation: r.storageLocation,
          initialStock: r.initialStock,
          qtyIn: r.qtyIn,
          qtyOut: r.qtyOut,
          finalStock: r.finalStock,
          detail: r.detail,
        })),
        totalIn: totals.entries,
        totalOut: totals.exits,
        generatedBy: `${activeUser.fullName} (${activeUser.roleLabel})`,
      },
      documentHeaderConfig
    );
  };

  const handleExportExcel = () => {
    const sheetRows = filteredRows.map((r) => ({
      Date: r.timestamp,
      Référence: r.reference,
      'Type mouvement': r.movementTypeLabel,
      Médicament: r.medicationName,
      DCI: r.dci,
      'N° Lot': r.batchNumber,
      'Lieu de stockage': r.storageLocation,
      'Stock initial': r.initialStock,
      'Quantité entrée': r.qtyIn,
      'Quantité sortie': r.qtyOut,
      'Stock final': r.finalStock,
      'Détail / Tiers': r.detail,
      Opérateur: r.operatorName,
    }));
    const ws = XLSX.utils.json_to_sheet(sheetRows);
    ws['!cols'] = [
      { wch: 17 },
      { wch: 16 },
      { wch: 24 },
      { wch: 28 },
      { wch: 22 },
      { wch: 15 },
      { wch: 28 },
      { wch: 13 },
      { wch: 15 },
      { wch: 15 },
      { wch: 13 },
      { wch: 36 },
      { wch: 26 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Journal Mouvements');
    XLSX.writeFile(
      wb,
      `journal_mouvements_${dateFrom || 'debut'}_${dateTo || 'fin'}.xlsx`
    );
  };

  const getTypeColorClass = (cat: RawMovementEvent['category'], qtyIn: number) => {
    if (cat === 'RECEPTION' || cat === 'TRANSFER_IN') return 'text-emerald-700';
    if (cat === 'SALE' || cat === 'TRANSFER_OUT' || cat === 'DOTATION') {
      return 'text-amber-800';
    }
    if (cat === 'LOSS') return 'text-red-700';
    if (cat === 'INVENTORY') return qtyIn > 0 ? 'text-emerald-700' : 'text-red-700';
    return 'text-teal-800';
  };

  return (
    <div className="space-y-6">
      {/* Period & Storage Location Filter Bar */}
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
                      Tous les lieux ({depotOptions.length})
                    </option>
                  )}
                  {depotOptions.map((locName) => (
                    <option key={locName} value={locName}>
                      {locName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Type de mouvement
              </label>
              <div className="relative">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={typeFilter}
                  onChange={(e) =>
                    setTypeFilter(e.target.value as MovementCategoryKey)
                  }
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {MOVEMENT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={filteredRows.length === 0}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-teal-700" />
              Export Excel
            </button>
            <button
              type="button"
              disabled={filteredRows.length === 0}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              Imprimer PDF
            </button>
          </div>
        </div>

        {/* Quick Period Presets + Search */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher médicament, lot, référence, patient ou fournisseur..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => applyPeriodPreset('ALL')}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Toute la période
              </button>
              <button
                type="button"
                onClick={() => applyPeriodPreset('OCT_2026')}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Oct. 2026
              </button>
              <button
                type="button"
                onClick={() => applyPeriodPreset('NOV_2026')}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Nov. 2026
              </button>
              <button
                type="button"
                onClick={() => applyPeriodPreset('TODAY')}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Aujourd’hui
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
              }
              className="px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap cursor-pointer"
            >
              Ordre : {sortOrder === 'desc' ? 'Plus récents' : 'Chronologique'}
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column Divided KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Mouvements filtrés
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {filteredRows.length}
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">
            {totals.entriesCount} entrée(s) · {totals.exitsCount} sortie(s)
          </span>
        </div>

        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Total Quantité entrée
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1 block">
            +{totals.entries} u.
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">
            Réceptions, transferts entrants, surplus
          </span>
        </div>

        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Total Quantité sortie
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1 block">
            -{totals.exits} u.
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">
            Ventes, transferts sortants, dotations, pertes
          </span>
        </div>

        <div className="p-4">
          <span className="text-xs font-medium text-teal-800 block">
            Variation nette période
          </span>
          <span
            className={`text-xl font-bold font-mono tabular-nums mt-1 block ${
              netVariation > 0
                ? 'text-teal-800'
                : netVariation < 0
                ? 'text-amber-800'
                : 'text-slate-700'
            }`}
          >
            {netVariation > 0 ? '+' : ''}
            {netVariation} u.
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5 truncate">
            {depotFilter === 'ALL' ? 'Tous dépôts autorisés' : depotFilter}
          </span>
        </div>
      </div>

      {/* Main Movement Journal Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-900">
            Journal des mouvements de stock ({filteredRows.length} opération
            {filteredRows.length > 1 ? 's' : ''})
          </span>
          <span className="text-slate-500 font-mono text-[11px]">
            Contrôle continu : Stock final = Stock initial + Entrée − Sortie
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Date & Réf.</th>
                <th className="py-3 px-3 whitespace-nowrap">Type mouvement</th>
                <th className="py-3 px-3">Médicament, Lot & Lieu de stockage</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  Stock initial
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  Quantité entrée
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  Quantité sortie
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  Stock final
                </th>
                <th className="py-3 px-4">Détail / Opérateur</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 px-4 text-center text-xs text-slate-500"
                  >
                    Aucun mouvement de stock enregistré sur cette période pour
                    les critères sélectionnés.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const isEntry = row.qtyIn > 0;
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {row.timestamp}
                        </div>
                        <div className="text-[11px] text-teal-800">
                          {row.reference}
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div
                          className={`inline-flex items-center gap-1.5 font-semibold ${getTypeColorClass(
                            row.category,
                            row.qtyIn
                          )}`}
                        >
                          {isEntry ? (
                            <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{row.movementTypeLabel}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">
                          {row.medicationName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          <span className="font-mono text-slate-700">
                            {row.batchNumber}
                          </span>{' '}
                          ·{' '}
                          <span className="text-teal-800 font-medium">
                            {row.storageLocation}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-700 whitespace-nowrap">
                        {row.initialStock}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {row.qtyIn > 0 ? (
                          <span className="font-bold text-emerald-700">
                            +{row.qtyIn}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {row.qtyOut > 0 ? (
                          <span
                            className={`font-bold ${
                              row.category === 'LOSS'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            -{row.qtyOut}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-teal-900 whitespace-nowrap">
                        {row.finalStock}
                      </td>

                      <td className="py-3 px-4 max-w-xs">
                        <div className="text-slate-800 truncate" title={row.detail}>
                          {row.detail}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {row.operatorName}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-300 font-semibold text-slate-900">
                  <td colSpan={3} className="py-3 px-4">
                    Total sur la période ({filteredRows.length} mouvement
                    {filteredRows.length > 1 ? 's' : ''})
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-400">
                    —
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                    +{totals.entries} u.
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-amber-700 whitespace-nowrap">
                    -{totals.exits} u.
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-teal-900 whitespace-nowrap">
                    {netVariation > 0 ? '+' : ''}
                    {netVariation} net
                  </td>
                  <td className="py-3 px-4" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
