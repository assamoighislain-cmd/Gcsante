import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  FileDown,
  History,
  Lock,
  RotateCcw,
  Search,
  Warehouse,
  X,
} from 'lucide-react';
import {
  ActiveUserProfile,
  DispensationRecord,
  DocumentHeaderConfig,
  GoodsReceipt,
  MedicationBatch,
  MedicationCatalogItem,
  MonthlyStockClosing,
  MonthlyStockClosingItem,
  StockInventory,
  StockTransfer,
  StorageLocation,
} from '../types/gcsante';
import {
  formatCFA,
  formatMonthKeyLabel,
  getDaysInMonth,
  getNextMonthKey,
} from '../data/initialData';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';
import { exportMonthlyStockClosingPdf } from '../utils/pharmacyPdfExport';

interface PharmacyMonthlyClosingViewProps {
  activeUser: ActiveUserProfile;
  documentHeaderConfig: DocumentHeaderConfig;
  medications: MedicationBatch[];
  medicationCatalog: MedicationCatalogItem[];
  visibleStorageLocations: StorageLocation[];
  goodsReceipts: GoodsReceipt[];
  stockTransfers: StockTransfer[];
  dispensations: DispensationRecord[];
  stockInventories: StockInventory[];
  monthlyStockClosings: MonthlyStockClosing[];
  onCloseMonthlyStock: (closing: MonthlyStockClosing) => void;
}

const PRESET_CLOSING_NOTES = [
  'Clôture mensuelle standard — report intégral du stock final en stock initial du mois suivant.',
  'Clôture mensuelle après inventaire physique, saisie des pertes et contrôle des péremptions.',
  'Clôture de fin de période validée par la gestion de stock pharmacie.',
];

const LOSS_REASON_OPTIONS = [
  'Péremption',
  'Casse / Détérioration',
  'Avarie / Emballage endommagé',
  'Rupture chaîne du froid',
  'Manquant / Vol',
  'Autre perte constatée',
];

export const PharmacyMonthlyClosingView: React.FC<
  PharmacyMonthlyClosingViewProps
> = ({
  activeUser,
  documentHeaderConfig,
  medications,
  medicationCatalog,
  visibleStorageLocations,
  goodsReceipts,
  stockTransfers,
  dispensations,
  stockInventories,
  monthlyStockClosings,
  onCloseMonthlyStock,
}) => {
  const [viewMode, setViewMode] = useState<'current' | 'history'>('current');
  const [depotFilter, setDepotFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activityFilter, setActivityFilter] = useState<
    'ALL' | 'MOVED' | 'LOSSES' | 'STOCKOUT' | 'NON_ZERO'
  >('ALL');
  const [closingNotes, setClosingNotes] = useState<string>(
    PRESET_CLOSING_NOTES[0]
  );

  // Draft loss quantities, reasons, and stockout days keyed by medicationId for the current open month
  const [lossInputByMedId, setLossInputByMedId] = useState<
    Record<string, string>
  >({});
  const [lossReasonByMedId, setLossReasonByMedId] = useState<
    Record<string, string>
  >({});
  const [stockoutDaysInputByMedId, setStockoutDaysInputByMedId] = useState<
    Record<string, string>
  >({});

  const [confirmModalOpen, setConfirmModalOpen] = useState<boolean>(false);
  const [closingNotice, setClosingNotice] = useState<{
    message: string;
    closing: MonthlyStockClosing;
  } | null>(null);

  // History view state
  const [selectedHistoryId, setSelectedHistoryId] = useState<string>(
    monthlyStockClosings[0]?.id || ''
  );
  const [historyDepotFilter, setHistoryDepotFilter] = useState<string>('ALL');
  const [historySearch, setHistorySearch] = useState<string>('');

  const sortedClosings = useMemo(
    () =>
      [...monthlyStockClosings].sort((a, b) =>
        b.monthKey.localeCompare(a.monthKey)
      ),
    [monthlyStockClosings]
  );

  const latestClosing = sortedClosings[0] || null;
  const activeMonthKey = latestClosing
    ? latestClosing.nextMonthKey
    : '2026-11';
  const activeMonthLabel = formatMonthKeyLabel(activeMonthKey);
  const daysInActiveMonth = getDaysInMonth(activeMonthKey);
  const nextMonthKey = getNextMonthKey(activeMonthKey);
  const nextMonthLabel = formatMonthKeyLabel(nextMonthKey);

  const resolveBatchPurchasePrice = (batch: MedicationBatch): number => {
    if (typeof batch.purchasePrice === 'number' && batch.purchasePrice > 0) {
      return batch.purchasePrice;
    }
    const cat = medicationCatalog.find(
      (c) => c.id === batch.catalogId || c.codeCip === batch.codeCip
    );
    const supMatch =
      (batch.supplierId &&
        cat?.suppliers?.find((s) => s.supplierId === batch.supplierId)) ||
      cat?.suppliers?.[0];
    return supMatch ? supMatch.purchasePrice : 0;
  };

  // Identify records not yet included in any previously closed month
  const openPeriodRecords = useMemo(() => {
    const closedReceiptIds = new Set<string>();
    const closedTransferIds = new Set<string>();
    const closedDispensationIds = new Set<string>();
    const closedInventoryIds = new Set<string>();

    for (const c of sortedClosings) {
      (c.includedReceiptIds || []).forEach((id) => closedReceiptIds.add(id));
      (c.includedTransferIds || []).forEach((id) => closedTransferIds.add(id));
      (c.includedDispensationIds || []).forEach((id) =>
        closedDispensationIds.add(id)
      );
      (c.includedInventoryIds || []).forEach((id) =>
        closedInventoryIds.add(id)
      );
    }

    return {
      receipts: goodsReceipts.filter((r) => !closedReceiptIds.has(r.id)),
      transfers: stockTransfers.filter((t) => !closedTransferIds.has(t.id)),
      dispensations: dispensations.filter(
        (d) => !closedDispensationIds.has(d.id)
      ),
      inventories: stockInventories.filter(
        (inv) => !closedInventoryIds.has(inv.id)
      ),
    };
  }, [
    sortedClosings,
    goodsReceipts,
    stockTransfers,
    dispensations,
    stockInventories,
  ]);

  // Compute complete open-month ledger where Initial Stock = Previous Month Final Stock
  // and Final Stock = Stock Before Loss - Declared Loss
  const currentMonthItems: (MonthlyStockClosingItem & {
    stockBeforeLoss: number;
  })[] = useMemo(() => {
    const prevByMedId = new Map<string, MonthlyStockClosingItem>();
    if (latestClosing) {
      for (const item of latestClosing.items) {
        prevByMedId.set(item.medicationId, item);
      }
    }

    const items: (MonthlyStockClosingItem & { stockBeforeLoss: number })[] = [];
    const seenMedIds = new Set<string>();

    for (const batch of medications) {
      seenMedIds.add(batch.id);
      const prevItem = prevByMedId.get(batch.id);
      const initialStock = prevItem ? prevItem.finalStock : 0;
      const purchasePrice =
        resolveBatchPurchasePrice(batch) || prevItem?.purchasePrice || 0;

      // 1. Goods receipts entering this batch & depot during the open month
      let receiptsIn = 0;
      for (const rec of openPeriodRecords.receipts) {
        for (const it of rec.items) {
          const sameMed =
            (batch.catalogId && it.catalogId === batch.catalogId) ||
            it.codeCip === batch.codeCip;
          const sameBatch =
            it.batchNumber.toLowerCase() === batch.batchNumber.toLowerCase();
          const sameDepot = it.storageLocation === batch.storageLocation;
          if (sameMed && sameBatch && sameDepot) {
            receiptsIn += it.quantityReceived;
          }
        }
      }

      // 2. Depot-to-depot transfers entering or leaving this batch during the open month
      let transfersIn = 0;
      let transfersOut = 0;
      for (const tr of openPeriodRecords.transfers) {
        for (const it of tr.items) {
          if (it.sourceMedicationId === batch.id) {
            transfersOut += it.quantityTransferred;
          }
          if (tr.destinationLocation === batch.storageLocation) {
            const sameMed =
              (batch.catalogId && it.catalogId === batch.catalogId) ||
              it.codeCip === batch.codeCip;
            const sameBatch =
              it.batchNumber.toLowerCase() === batch.batchNumber.toLowerCase();
            if (sameMed && sameBatch) {
              transfersIn += it.quantityTransferred;
            }
          }
        }
      }

      // 3. Dispensations leaving this batch during the open month
      let dispensationsOut = 0;
      for (const disp of openPeriodRecords.dispensations) {
        for (const it of disp.items) {
          if (it.medicationId === batch.id) {
            dispensationsOut += it.quantity;
          }
        }
      }

      // 4. Inventory adjustments applied during the open month
      let inventoryAdjustment = 0;
      for (const inv of openPeriodRecords.inventories) {
        if (!inv.applyStockAdjustment) continue;
        for (const it of inv.items) {
          if (it.medicationId === batch.id) {
            inventoryAdjustment += it.variance;
          }
        }
      }

      const trackedEntries = receiptsIn + transfersIn;
      const trackedExits = dispensationsOut + transfersOut;
      const computedStock =
        initialStock + trackedEntries - trackedExits + inventoryAdjustment;
      const delta = batch.stockQuantity - computedStock;

      // Reconcile any direct restocks / manual adjustments so SI + Entrées - Sorties + Ajust. === stockBeforeLoss
      const entriesQty = trackedEntries + (delta > 0 ? delta : 0);
      const exitsQty = trackedExits + (delta < 0 ? Math.abs(delta) : 0);
      const stockBeforeLoss = Math.max(0, batch.stockQuantity);

      // Parse declared loss for this batch (clamped between 0 and available stockBeforeLoss)
      const rawLoss = lossInputByMedId[batch.id];
      const parsedLoss =
        rawLoss !== undefined && rawLoss.trim() !== ''
          ? Math.min(stockBeforeLoss, Math.max(0, parseInt(rawLoss, 10) || 0))
          : 0;
      const lossReason =
        parsedLoss > 0
          ? lossReasonByMedId[batch.id] || LOSS_REASON_OPTIONS[0]
          : undefined;
      const finalStock = Math.max(0, stockBeforeLoss - parsedLoss);

      // Parse declared stockout days for this batch (clamped between 0 and daysInActiveMonth)
      const rawStockout = stockoutDaysInputByMedId[batch.id];
      const parsedStockoutDays =
        rawStockout !== undefined && rawStockout.trim() !== ''
          ? Math.min(daysInActiveMonth, Math.max(0, parseInt(rawStockout, 10) || 0))
          : 0;

      items.push({
        medicationId: batch.id,
        catalogId: batch.catalogId,
        codeCip: batch.codeCip,
        medicationName: batch.name,
        dci: batch.dci,
        batchNumber: batch.batchNumber,
        expiryDate: batch.expiryDate,
        storageLocation: batch.storageLocation,
        initialStock,
        entriesQty,
        exitsQty,
        inventoryAdjustment,
        lossQty: parsedLoss,
        lossReason,
        lossValue: parsedLoss * purchasePrice,
        stockoutDays: parsedStockoutDays,
        stockBeforeLoss,
        finalStock,
        purchasePrice,
        initialStockValue: initialStock * purchasePrice,
        finalStockValue: finalStock * purchasePrice,
      });
    }

    // Defensive continuity: include any previously closed batch no longer in active list
    if (latestClosing) {
      for (const prev of latestClosing.items) {
        if (!seenMedIds.has(prev.medicationId) && prev.finalStock > 0) {
          items.push({
            ...prev,
            initialStock: prev.finalStock,
            entriesQty: 0,
            exitsQty: prev.finalStock,
            inventoryAdjustment: 0,
            lossQty: 0,
            lossReason: undefined,
            lossValue: 0,
            stockoutDays: 0,
            stockBeforeLoss: 0,
            finalStock: 0,
            initialStockValue: prev.finalStock * prev.purchasePrice,
            finalStockValue: 0,
          });
        }
      }
    }

    return items.sort((a, b) =>
      a.medicationName.localeCompare(b.medicationName)
    );
  }, [
    medications,
    latestClosing,
    openPeriodRecords,
    medicationCatalog,
    lossInputByMedId,
    lossReasonByMedId,
    stockoutDaysInputByMedId,
    daysInActiveMonth,
  ]);

  const currentTotals = useMemo(() => {
    return currentMonthItems.reduce(
      (acc, item) => ({
        initialUnits: acc.initialUnits + item.initialStock,
        entriesUnits: acc.entriesUnits + item.entriesQty,
        exitsUnits: acc.exitsUnits + item.exitsQty,
        adjustmentUnits: acc.adjustmentUnits + item.inventoryAdjustment,
        lossUnits: acc.lossUnits + item.lossQty,
        lossValue: acc.lossValue + item.lossValue,
        linesWithLoss: acc.linesWithLoss + (item.lossQty > 0 ? 1 : 0),
        stockoutDays: acc.stockoutDays + item.stockoutDays,
        linesWithStockout:
          acc.linesWithStockout + (item.stockoutDays > 0 ? 1 : 0),
        finalUnits: acc.finalUnits + item.finalStock,
        initialValue: acc.initialValue + item.initialStockValue,
        finalValue: acc.finalValue + item.finalStockValue,
      }),
      {
        initialUnits: 0,
        entriesUnits: 0,
        exitsUnits: 0,
        adjustmentUnits: 0,
        lossUnits: 0,
        lossValue: 0,
        linesWithLoss: 0,
        stockoutDays: 0,
        linesWithStockout: 0,
        finalUnits: 0,
        initialValue: 0,
        finalValue: 0,
      }
    );
  }, [currentMonthItems]);

  const filteredCurrentItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return currentMonthItems.filter((item) => {
      if (depotFilter !== 'ALL' && item.storageLocation !== depotFilter) {
        return false;
      }
      if (
        activityFilter === 'MOVED' &&
        item.entriesQty === 0 &&
        item.exitsQty === 0 &&
        item.inventoryAdjustment === 0 &&
        item.lossQty === 0
      ) {
        return false;
      }
      if (activityFilter === 'LOSSES' && item.lossQty === 0) {
        return false;
      }
      if (activityFilter === 'STOCKOUT' && item.stockoutDays === 0) {
        return false;
      }
      if (
        activityFilter === 'NON_ZERO' &&
        item.initialStock === 0 &&
        item.finalStock === 0 &&
        item.lossQty === 0 &&
        item.stockoutDays === 0
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.medicationName.toLowerCase().includes(q) ||
        item.dci.toLowerCase().includes(q) ||
        item.batchNumber.toLowerCase().includes(q) ||
        item.codeCip.toLowerCase().includes(q) ||
        item.storageLocation.toLowerCase().includes(q)
      );
    });
  }, [currentMonthItems, depotFilter, activityFilter, searchQuery]);

  const filteredTotals = useMemo(() => {
    return filteredCurrentItems.reduce(
      (acc, item) => ({
        initialUnits: acc.initialUnits + item.initialStock,
        entriesUnits: acc.entriesUnits + item.entriesQty,
        exitsUnits: acc.exitsUnits + item.exitsQty,
        adjustmentUnits: acc.adjustmentUnits + item.inventoryAdjustment,
        lossUnits: acc.lossUnits + item.lossQty,
        lossValue: acc.lossValue + item.lossValue,
        stockoutDays: acc.stockoutDays + item.stockoutDays,
        finalUnits: acc.finalUnits + item.finalStock,
        initialValue: acc.initialValue + item.initialStockValue,
        finalValue: acc.finalValue + item.finalStockValue,
      }),
      {
        initialUnits: 0,
        entriesUnits: 0,
        exitsUnits: 0,
        adjustmentUnits: 0,
        lossUnits: 0,
        lossValue: 0,
        stockoutDays: 0,
        finalUnits: 0,
        initialValue: 0,
        finalValue: 0,
      }
    );
  }, [filteredCurrentItems]);

  const handleLossInputChange = (
    medicationId: string,
    rawValue: string,
    maxAvailable: number
  ) => {
    if (rawValue === '') {
      setLossInputByMedId((prev) => {
        const next = { ...prev };
        delete next[medicationId];
        return next;
      });
      return;
    }
    const parsed = Math.max(0, Math.min(maxAvailable, parseInt(rawValue, 10) || 0));
    setLossInputByMedId((prev) => ({
      ...prev,
      [medicationId]: String(parsed),
    }));
    if (parsed > 0 && !lossReasonByMedId[medicationId]) {
      setLossReasonByMedId((prev) => ({
        ...prev,
        [medicationId]: LOSS_REASON_OPTIONS[0],
      }));
    }
  };

  const handleStockoutDaysChange = (medicationId: string, rawValue: string) => {
    if (rawValue === '') {
      setStockoutDaysInputByMedId((prev) => {
        const next = { ...prev };
        delete next[medicationId];
        return next;
      });
      return;
    }
    const parsed = Math.max(
      0,
      Math.min(daysInActiveMonth, parseInt(rawValue, 10) || 0)
    );
    setStockoutDaysInputByMedId((prev) => ({
      ...prev,
      [medicationId]: String(parsed),
    }));
  };

  const handleResetDraftInputs = () => {
    setLossInputByMedId({});
    setLossReasonByMedId({});
    setStockoutDaysInputByMedId({});
  };

  const handleConfirmCloseMonth = () => {
    const now = new Date();
    const closedAtStr = now.toISOString().slice(0, 16).replace('T', ' ');
    const closingId = `CLOT-${activeMonthKey}`;

    const cleanedItems: MonthlyStockClosingItem[] = currentMonthItems.map(
      ({ stockBeforeLoss: _ignored, ...rest }) => rest
    );

    const newClosing: MonthlyStockClosing = {
      id: closingId,
      monthKey: activeMonthKey,
      monthLabel: activeMonthLabel,
      nextMonthKey,
      nextMonthLabel,
      closedAt: closedAtStr,
      closedAtEpoch: now.getTime(),
      closedBy: `${activeUser.fullName} (${activeUser.counterLabel})`,
      notes: closingNotes.trim() || undefined,
      includedReceiptIds: openPeriodRecords.receipts.map((r) => r.id),
      includedTransferIds: openPeriodRecords.transfers.map((t) => t.id),
      includedDispensationIds: openPeriodRecords.dispensations.map((d) => d.id),
      includedInventoryIds: openPeriodRecords.inventories.map((inv) => inv.id),
      items: cleanedItems,
      totalInitialUnits: currentTotals.initialUnits,
      totalEntriesUnits: currentTotals.entriesUnits,
      totalExitsUnits: currentTotals.exitsUnits,
      totalAdjustmentUnits: currentTotals.adjustmentUnits,
      totalLossUnits: currentTotals.lossUnits,
      totalLossValue: currentTotals.lossValue,
      totalStockoutDays: currentTotals.stockoutDays,
      itemsWithStockout: currentTotals.linesWithStockout,
      totalFinalUnits: currentTotals.finalUnits,
      totalInitialValue: currentTotals.initialValue,
      totalFinalValue: currentTotals.finalValue,
      status: 'Clôturé & Reporté',
    };

    onCloseMonthlyStock(newClosing);
    setLossInputByMedId({});
    setLossReasonByMedId({});
    setStockoutDaysInputByMedId({});
    setConfirmModalOpen(false);
    setSelectedHistoryId(newClosing.id);
    setClosingNotice({
      message: `Clôture de ${activeMonthLabel} validée (${newClosing.totalFinalUnits} u. · ${formatCFA(
        newClosing.totalFinalValue
      )}${
        newClosing.totalLossUnits > 0
          ? ` après déduction de ${newClosing.totalLossUnits} u. de pertes valorisées à ${formatCFA(
              newClosing.totalLossValue
            )}`
          : ''
      }${
        newClosing.totalStockoutDays > 0
          ? ` · ${newClosing.totalStockoutDays} j de rupture sur ${newClosing.itemsWithStockout} lot(s)`
          : ''
      }). Le stock final a été reporté automatiquement en stock initial de ${nextMonthLabel}.`,
      closing: newClosing,
    });
  };

  // History selected closing & filtered rows
  const selectedHistoryClosing =
    sortedClosings.find((c) => c.id === selectedHistoryId) ||
    sortedClosings[0] ||
    null;

  const filteredHistoryItems = useMemo(() => {
    if (!selectedHistoryClosing) return [];
    const q = historySearch.trim().toLowerCase();
    return selectedHistoryClosing.items.filter((item) => {
      if (
        historyDepotFilter !== 'ALL' &&
        item.storageLocation !== historyDepotFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.medicationName.toLowerCase().includes(q) ||
        item.dci.toLowerCase().includes(q) ||
        item.batchNumber.toLowerCase().includes(q) ||
        item.storageLocation.toLowerCase().includes(q) ||
        (item.lossReason || '').toLowerCase().includes(q)
      );
    });
  }, [selectedHistoryClosing, historyDepotFilter, historySearch]);

  const historyDepotOptions = useMemo(() => {
    if (!selectedHistoryClosing) return [];
    return Array.from(
      new Set(selectedHistoryClosing.items.map((i) => i.storageLocation))
    ).sort();
  }, [selectedHistoryClosing]);

  const carryoverGapUnits = latestClosing
    ? currentTotals.initialUnits - latestClosing.totalFinalUnits
    : 0;

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Mode Switcher + Active Period Context */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setViewMode('current')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'current'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarCheck2 className="w-3.5 h-3.5 text-teal-700" />
            Période en cours · {activeMonthLabel}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('history')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'history'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-3.5 h-3.5 text-teal-700" />
            Historique des clôtures ({sortedClosings.length})
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>Formule :</span>
          <span className="font-semibold text-slate-800">
            SF = SI + Entrées − Sorties + Ajust. − Pertes
          </span>
        </div>
      </div>

      {/* Confirmation Notice after Closing a Month */}
      {closingNotice && (
        <div className="px-4 py-3.5 bg-teal-50 border border-teal-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-teal-950">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <span className="font-medium leading-relaxed">
              {closingNotice.message}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                exportMonthlyStockClosingPdf(
                  closingNotice.closing,
                  documentHeaderConfig
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              PDF {closingNotice.closing.monthLabel}
            </button>
            <button
              type="button"
              onClick={() => setClosingNotice(null)}
              className="text-teal-800 hover:text-teal-950 font-semibold px-2 py-1 cursor-pointer"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODE 1 : PÉRIODE EN COURS, SAISIE DES PERTES & CLÔTURE MENSUELLE
          ======================================================================== */}
      {viewMode === 'current' && (
        <div className="space-y-6">
          {/* Carryover Continuity Verification Bar */}
          {latestClosing && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
                <div>
                  <span className="text-[11px] font-medium text-slate-500 block">
                    Stock Final clôturé ({latestClosing.monthLabel})
                  </span>
                  <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                    {latestClosing.totalFinalUnits} u. ·{' '}
                    {formatCFA(latestClosing.totalFinalValue)}
                  </span>
                </div>

                <div className="hidden sm:flex items-center text-teal-700">
                  <ArrowRight className="w-4 h-4" />
                </div>

                <div>
                  <span className="text-[11px] font-medium text-teal-700 block">
                    Stock Initial reporté ({activeMonthLabel})
                  </span>
                  <span className="text-sm font-bold font-mono tabular-nums text-teal-900">
                    {currentTotals.initialUnits} u. ·{' '}
                    {formatCFA(currentTotals.initialValue)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {carryoverGapUnits === 0
                    ? 'Report vérifié (écart : 0 u.)'
                    : `Écart report : ${carryoverGapUnits} u.`}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Clôturer {activeMonthLabel} → {nextMonthLabel}
                </button>
              </div>
            </div>
          )}

          {/* 6-Column Divided KPI Strip (including Pertes & Jours de rupture) */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-4">
              <span className="text-xs text-slate-500 block">
                Stock Initial ({activeMonthLabel})
              </span>
              <span className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {currentTotals.initialUnits} u.
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 block mt-0.5">
                {formatCFA(currentTotals.initialValue)}
              </span>
            </div>

            <div className="p-4">
              <span className="text-xs text-slate-500 block">
                Entrées du mois
              </span>
              <span className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-1 block">
                +{currentTotals.entriesUnits} u.
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                {openPeriodRecords.receipts.length} bon(s) de réception
              </span>
            </div>

            <div className="p-4">
              <span className="text-xs text-slate-500 block">
                Sorties & Ajustements
              </span>
              <span className="text-lg font-bold font-mono tabular-nums text-amber-700 mt-1 block">
                -{currentTotals.exitsUnits} u.
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 block mt-0.5">
                Ajust. : {currentTotals.adjustmentUnits > 0 ? '+' : ''}
                {currentTotals.adjustmentUnits} u.
              </span>
            </div>

            <div className="p-4">
              <span className="text-xs font-medium text-red-700 block">
                Pertes saisies
              </span>
              <span
                className={`text-lg font-bold font-mono tabular-nums mt-1 block ${
                  currentTotals.lossUnits > 0
                    ? 'text-red-700'
                    : 'text-slate-700'
                }`}
              >
                {currentTotals.lossUnits > 0
                  ? `-${currentTotals.lossUnits} u.`
                  : '0 u.'}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 block mt-0.5">
                {formatCFA(currentTotals.lossValue)} ·{' '}
                {currentTotals.linesWithLoss} lot(s)
              </span>
            </div>

            <div className="p-4">
              <span className="text-xs font-medium text-amber-800 block">
                Jours de rupture
              </span>
              <span
                className={`text-lg font-bold font-mono tabular-nums mt-1 block ${
                  currentTotals.stockoutDays > 0
                    ? 'text-amber-700'
                    : 'text-slate-700'
                }`}
              >
                {currentTotals.stockoutDays} j
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 block mt-0.5">
                {currentTotals.linesWithStockout} lot(s) · max{' '}
                {daysInActiveMonth} j
              </span>
            </div>

            <div className="p-4">
              <span className="text-xs font-medium text-teal-800 block">
                Stock Final (→ {nextMonthLabel})
              </span>
              <span className="text-lg font-bold font-mono tabular-nums text-teal-800 mt-1 block">
                {currentTotals.finalUnits} u.
              </span>
              <span className="text-[11px] font-mono tabular-nums text-teal-700 block mt-0.5">
                {formatCFA(currentTotals.finalValue)}
              </span>
            </div>
          </div>

          {/* Open Period Stock Ledger Table with Inline Loss & Stockout Days Entry */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                <div className="relative flex-1 min-w-[200px] max-w-xs">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher médicament, DCI, lot..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <select
                  value={depotFilter}
                  onChange={(e) => setDepotFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="ALL">
                    Tous les dépôts ({visibleStorageLocations.length})
                  </option>
                  {visibleStorageLocations.map((loc) => (
                    <option key={loc.id} value={loc.name}>
                      {loc.name}
                    </option>
                  ))}
                </select>

                {(currentTotals.lossUnits > 0 ||
                  currentTotals.stockoutDays > 0) && (
                  <button
                    type="button"
                    onClick={handleResetDraftInputs}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Réinitialiser saisies
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
                <button
                  type="button"
                  onClick={() => setActivityFilter('ALL')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activityFilter === 'ALL'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tous ({currentMonthItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActivityFilter('LOSSES')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activityFilter === 'LOSSES'
                      ? 'bg-white text-red-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Avec pertes ({currentTotals.linesWithLoss})
                </button>
                <button
                  type="button"
                  onClick={() => setActivityFilter('STOCKOUT')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activityFilter === 'STOCKOUT'
                      ? 'bg-white text-amber-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Ruptures ({currentTotals.linesWithStockout})
                </button>
                <button
                  type="button"
                  onClick={() => setActivityFilter('MOVED')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activityFilter === 'MOVED'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Mouvementés
                </button>
                <button
                  type="button"
                  onClick={() => setActivityFilter('NON_ZERO')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activityFilter === 'NON_ZERO'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Stock actif
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                    <th className="py-3 px-4">Médicament & DCI</th>
                    <th className="py-3 px-3">Lot & Dépôt</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">
                      SI ({latestClosing ? 'M-1' : 'Départ'})
                    </th>
                    <th className="py-3 px-2.5 text-right">Entr.</th>
                    <th className="py-3 px-2.5 text-right">Sort.</th>
                    <th className="py-3 px-2.5 text-right">Ajust.</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">
                      Pertes à déduire & Motif
                    </th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">
                      J. rupture
                    </th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">
                      Stock Final (→ M+1)
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      Valeur Finale (Achat)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredCurrentItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="py-10 px-4 text-center text-xs text-slate-500"
                      >
                        Aucun lot ne correspond à ce filtre pour{' '}
                        {activeMonthLabel}.
                      </td>
                    </tr>
                  ) : (
                    filteredCurrentItems.map((item) => {
                      const hasLoss = item.lossQty > 0;
                      const hasStockout = item.stockoutDays > 0;
                      const rawInput = lossInputByMedId[item.medicationId] ?? '';
                      const rawStockoutInput =
                        stockoutDaysInputByMedId[item.medicationId] ?? '';
                      return (
                        <tr
                          key={`${item.medicationId}-${item.storageLocation}`}
                          className={
                            hasLoss
                              ? 'bg-red-50/35 hover:bg-red-50/55'
                              : hasStockout
                              ? 'bg-amber-50/35 hover:bg-amber-50/55'
                              : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">
                              {item.medicationName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {item.dci} ·{' '}
                              <span className="font-mono">{item.codeCip}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-mono font-medium text-slate-800">
                              {item.batchNumber}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {item.storageLocation}
                            </div>
                          </td>
                          <td className="py-3 px-2.5 text-right font-mono tabular-nums font-medium text-slate-700">
                            {item.initialStock}
                          </td>
                          <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                            {item.entriesQty > 0 ? (
                              <span className="font-semibold text-emerald-700">
                                +{item.entriesQty}
                              </span>
                            ) : (
                              <span className="text-slate-400">0</span>
                            )}
                          </td>
                          <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                            {item.exitsQty > 0 ? (
                              <span className="font-semibold text-amber-700">
                                -{item.exitsQty}
                              </span>
                            ) : (
                              <span className="text-slate-400">0</span>
                            )}
                          </td>
                          <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                            {item.inventoryAdjustment !== 0 ? (
                              <span
                                className={`font-semibold ${
                                  item.inventoryAdjustment < 0
                                    ? 'text-red-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {item.inventoryAdjustment > 0 ? '+' : ''}
                                {item.inventoryAdjustment}
                              </span>
                            ) : (
                              <span className="text-slate-400">0</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex flex-col items-end gap-1.5">
                              <div className="inline-flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  max={item.stockBeforeLoss}
                                  disabled={item.stockBeforeLoss === 0}
                                  value={rawInput}
                                  placeholder="0"
                                  aria-label={`Pertes pour ${item.medicationName} (${item.batchNumber})`}
                                  onChange={(e) =>
                                    handleLossInputChange(
                                      item.medicationId,
                                      e.target.value,
                                      item.stockBeforeLoss
                                    )
                                  }
                                  className={`w-20 px-2 py-1 text-right text-xs font-mono tabular-nums border rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 disabled:text-slate-400 ${
                                    hasLoss
                                      ? 'border-red-300 bg-white text-red-700 font-bold'
                                      : 'border-slate-300 bg-white text-slate-900'
                                  }`}
                                />
                                <span className="text-[11px] text-slate-400 font-mono">
                                  / {item.stockBeforeLoss}
                                </span>
                              </div>
                              {hasLoss && (
                                <div className="flex flex-col items-end gap-1">
                                  <select
                                    value={
                                      lossReasonByMedId[item.medicationId] ||
                                      LOSS_REASON_OPTIONS[0]
                                    }
                                    onChange={(e) =>
                                      setLossReasonByMedId((prev) => ({
                                        ...prev,
                                        [item.medicationId]: e.target.value,
                                      }))
                                    }
                                    className="w-44 px-2 py-1 text-[11px] bg-white border border-red-200 text-slate-800 rounded-md focus:outline-none focus:ring-1 focus:ring-red-500"
                                  >
                                    {LOSS_REASON_OPTIONS.map((reason) => (
                                      <option key={reason} value={reason}>
                                        {reason}
                                      </option>
                                    ))}
                                  </select>
                                  <span className="text-[10px] font-mono tabular-nums text-red-700">
                                    -{formatCFA(item.lossValue)}
                                  </span>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={daysInActiveMonth}
                                value={rawStockoutInput}
                                placeholder="0"
                                aria-label={`Jours de rupture pour ${item.medicationName} (${item.batchNumber})`}
                                onChange={(e) =>
                                  handleStockoutDaysChange(
                                    item.medicationId,
                                    e.target.value
                                  )
                                }
                                className={`w-14 px-2 py-1 text-right text-xs font-mono tabular-nums border rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                                  hasStockout
                                    ? 'border-amber-300 bg-white text-amber-800 font-bold'
                                    : 'border-slate-300 bg-white text-slate-900'
                                }`}
                              />
                              <span className="text-[11px] text-slate-400 font-mono whitespace-nowrap">
                                / {daysInActiveMonth}j
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-2.5 text-right font-mono tabular-nums font-bold text-teal-900">
                            {item.finalStock}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {formatCFA(item.finalStockValue)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {filteredCurrentItems.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-300 font-semibold text-slate-900">
                      <td colSpan={2} className="py-3 px-4">
                        Total {activeMonthLabel} ({filteredCurrentItems.length}{' '}
                        lot(s))
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                        {filteredTotals.initialUnits}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums text-emerald-700">
                        +{filteredTotals.entriesUnits}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums text-amber-700">
                        -{filteredTotals.exitsUnits}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                        {filteredTotals.adjustmentUnits > 0 ? '+' : ''}
                        {filteredTotals.adjustmentUnits}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-red-700">
                        {filteredTotals.lossUnits > 0
                          ? `-${filteredTotals.lossUnits} u. (${formatCFA(
                              filteredTotals.lossValue
                            )})`
                          : '0 u.'}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums text-amber-800 whitespace-nowrap">
                        {filteredTotals.stockoutDays > 0
                          ? `${filteredTotals.stockoutDays} j`
                          : '0 j'}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums font-bold text-teal-800">
                        {filteredTotals.finalUnits}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold">
                        {formatCFA(filteredTotals.finalValue)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* End-of-Month Closing Footer Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-slate-900">
                  Validation de fin de mois — Clôture de {activeMonthLabel}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                  En clôturant <strong>{activeMonthLabel}</strong>
                  {currentTotals.lossUnits > 0 ? (
                    <>
                      , les{' '}
                      <strong className="font-mono text-red-700">
                        {currentTotals.lossUnits} unité(s) de perte
                      </strong>{' '}
                      (
                      <strong className="font-mono text-red-700">
                        {formatCFA(currentTotals.lossValue)}
                      </strong>
                      ) sont définitivement déduites du stock, et le stock final
                      net de{' '}
                    </>
                  ) : (
                    <>
                      , le stock final de chaque médicament et dépôt (
                    </>
                  )}
                  <strong className="font-mono">
                    {currentTotals.finalUnits} u.
                  </strong>{' '}
                  ·{' '}
                  <strong className="font-mono">
                    {formatCFA(currentTotals.finalValue)}
                  </strong>
                  {currentTotals.lossUnits === 0 && ')'} est archivé et reporté
                  automatiquement comme{' '}
                  <strong>Stock Initial de {nextMonthLabel}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                Clôturer {activeMonthLabel} & Ouvrir {nextMonthLabel}
              </button>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Observations de clôture mensuelle (affichées sur l’état PDF)
              </label>
              <input
                type="text"
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
                placeholder="Saisissez une note de clôture de fin de mois..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <div className="flex flex-wrap gap-2">
                {PRESET_CLOSING_NOTES.map((note) => (
                  <button
                    key={note}
                    type="button"
                    onClick={() => setClosingNotes(note)}
                    className="text-[11px] text-slate-600 hover:text-teal-800 bg-slate-100 hover:bg-teal-50 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                  >
                    {note}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODE 2 : HISTORIQUE DES CLÔTURES, PERTES & REPORT INTER-MOIS
          ======================================================================== */}
      {viewMode === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Closed Months Archive */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Mois clôturés ({sortedClosings.length})
              </span>
              <Warehouse className="w-4 h-4 text-teal-700" />
            </div>

            {sortedClosings.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Aucune clôture mensuelle enregistrée pour le moment.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 max-h-[640px] overflow-y-auto">
                {sortedClosings.map((closing) => {
                  const isSelected = selectedHistoryClosing?.id === closing.id;
                  const lossUnits = closing.totalLossUnits || 0;
                  const stockoutDays = closing.totalStockoutDays || 0;
                  return (
                    <button
                      key={closing.id}
                      type="button"
                      onClick={() => {
                        setSelectedHistoryId(closing.id);
                        setHistoryDepotFilter('ALL');
                      }}
                      className={`w-full text-left p-4 transition-colors cursor-pointer space-y-1.5 ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {closing.monthLabel}
                        </span>
                        <span className="text-[11px] font-mono font-semibold text-teal-800">
                          {closing.id}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        SI : {closing.totalInitialUnits} u. · +
                        {closing.totalEntriesUnits} / -{closing.totalExitsUnits}
                        {lossUnits > 0 ? (
                          <span className="text-red-700 font-semibold">
                            {' '}
                            · Pertes : -{lossUnits}
                          </span>
                        ) : null}
                        {stockoutDays > 0 ? (
                          <span className="text-amber-700 font-semibold">
                            {' '}
                            · Rupt. : {stockoutDays} j
                          </span>
                        ) : null}{' '}
                        · SF :{' '}
                        <strong className="text-slate-800">
                          {closing.totalFinalUnits} u.
                        </strong>
                      </div>
                      <div className="flex items-center justify-between text-[11px] pt-1">
                        <span className="text-teal-700 font-medium">
                          → Reporté en {closing.nextMonthLabel}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatCFA(closing.totalFinalValue)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Official Monthly Closing Statement + PDF Download */}
          <div className="lg:col-span-8 space-y-4">
            {selectedHistoryClosing ? (
              <>
                <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                    <span>
                      Clôture{' '}
                      <strong className="text-slate-900">
                        {selectedHistoryClosing.monthLabel}
                      </strong>{' '}
                      — Stock final reporté en stock initial de{' '}
                      <strong className="text-teal-800">
                        {selectedHistoryClosing.nextMonthLabel}
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      exportMonthlyStockClosingPdf(
                        selectedHistoryClosing,
                        documentHeaderConfig
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Télécharger en PDF
                  </button>
                </div>

                {/* Printable Closing Statement */}
                <div className="bg-white border border-slate-300 rounded-xl p-6 space-y-5 text-slate-900">
                  <PrintableDocumentHeader
                    config={documentHeaderConfig}
                    serviceSubtitle="Pharmacie Hospitalière · État de Clôture Mensuelle, Pertes, Ruptures & Report de Stock"
                    documentTitle={`CLÔTURE STOCK — ${selectedHistoryClosing.monthLabel.toUpperCase()}`}
                    documentDateLabel={`Clôturé le ${selectedHistoryClosing.closedAt}`}
                    documentExtraLine={`Réf. ${selectedHistoryClosing.id} · Report → ${selectedHistoryClosing.nextMonthLabel}`}
                  />

                  {/* Continuity Summary Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-slate-50/70 text-xs">
                    <div className="p-3">
                      <span className="text-[11px] text-slate-500 block">
                        Stock Initial (M-1)
                      </span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {selectedHistoryClosing.totalInitialUnits} u.
                      </span>
                      <span className="block text-[11px] font-mono text-slate-500 tabular-nums">
                        {formatCFA(selectedHistoryClosing.totalInitialValue)}
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="text-[11px] text-slate-500 block">
                        Entrées
                      </span>
                      <span className="font-mono font-bold text-emerald-700 tabular-nums">
                        +{selectedHistoryClosing.totalEntriesUnits} u.
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="text-[11px] text-slate-500 block">
                        Sorties & Ajust.
                      </span>
                      <span className="font-mono font-bold text-amber-700 tabular-nums">
                        -{selectedHistoryClosing.totalExitsUnits} u.
                        {selectedHistoryClosing.totalAdjustmentUnits !== 0
                          ? ` (${
                              selectedHistoryClosing.totalAdjustmentUnits > 0
                                ? '+'
                                : ''
                            }${selectedHistoryClosing.totalAdjustmentUnits})`
                          : ''}
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="text-[11px] font-medium text-red-700 block">
                        Pertes constatées
                      </span>
                      <span className="font-mono font-bold text-red-700 tabular-nums">
                        {(selectedHistoryClosing.totalLossUnits || 0) > 0
                          ? `-${selectedHistoryClosing.totalLossUnits} u.`
                          : '0 u.'}
                      </span>
                      <span className="block text-[11px] font-mono text-red-700/80 tabular-nums">
                        {formatCFA(selectedHistoryClosing.totalLossValue || 0)}
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="text-[11px] font-medium text-amber-800 block">
                        Jours de rupture
                      </span>
                      <span className="font-mono font-bold text-amber-700 tabular-nums">
                        {selectedHistoryClosing.totalStockoutDays || 0} j
                      </span>
                      <span className="block text-[11px] font-mono text-slate-500 tabular-nums">
                        {selectedHistoryClosing.itemsWithStockout || 0} lot(s)
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="text-[11px] font-medium text-teal-800 block">
                        Stock Final (= SI{' '}
                        {selectedHistoryClosing.nextMonthLabel})
                      </span>
                      <span className="font-mono font-bold text-teal-900 tabular-nums">
                        {selectedHistoryClosing.totalFinalUnits} u.
                      </span>
                      <span className="block text-[11px] font-mono text-teal-700 tabular-nums">
                        {formatCFA(selectedHistoryClosing.totalFinalValue)}
                      </span>
                    </div>
                  </div>

                  {/* Filter inside Archived Statement */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="relative flex-1 max-w-xs">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={historySearch}
                        onChange={(e) => setHistorySearch(e.target.value)}
                        placeholder="Filtrer médicament, lot ou motif perte..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <select
                      value={historyDepotFilter}
                      onChange={(e) => setHistoryDepotFilter(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="ALL">
                        Tous les dépôts ({historyDepotOptions.length})
                      </option>
                      {historyDepotOptions.map((dep) => (
                        <option key={dep} value={dep}>
                          {dep}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-900 text-white text-[11px] font-semibold">
                          <th className="py-2.5 px-3">Médicament & Lot</th>
                          <th className="py-2.5 px-3">Dépôt</th>
                          <th className="py-2.5 px-2 text-right">SI</th>
                          <th className="py-2.5 px-2 text-right">Entr.</th>
                          <th className="py-2.5 px-2 text-right">Sort.</th>
                          <th className="py-2.5 px-2 text-right">Ajust.</th>
                          <th className="py-2.5 px-2 text-right">Pertes</th>
                          <th className="py-2.5 px-2 text-right whitespace-nowrap">
                            J. rupt.
                          </th>
                          <th className="py-2.5 px-2 text-right">SF</th>
                          <th className="py-2.5 px-3 text-right">
                            Valeur Finale
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredHistoryItems.map((item) => {
                          const lossQty = item.lossQty || 0;
                          const stockoutDays = item.stockoutDays || 0;
                          return (
                            <tr
                              key={`${item.medicationId}-${item.storageLocation}`}
                              className={
                                lossQty > 0
                                  ? 'bg-red-50/30'
                                  : stockoutDays > 0
                                  ? 'bg-amber-50/30'
                                  : ''
                              }
                            >
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-slate-900">
                                  {item.medicationName}
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono">
                                  {item.batchNumber}
                                </div>
                                {lossQty > 0 && item.lossReason && (
                                  <div className="text-[11px] text-red-700 font-medium mt-0.5">
                                    Perte : {item.lossReason}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-[11px] text-slate-600">
                                {item.storageLocation}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                                {item.initialStock}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-700">
                                {item.entriesQty > 0
                                  ? `+${item.entriesQty}`
                                  : '0'}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono tabular-nums text-amber-700">
                                {item.exitsQty > 0 ? `-${item.exitsQty}` : '0'}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                                {item.inventoryAdjustment > 0 ? '+' : ''}
                                {item.inventoryAdjustment}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                                {lossQty > 0 ? (
                                  <span className="font-bold text-red-700">
                                    -{lossQty}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">0</span>
                                )}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                                {stockoutDays > 0 ? (
                                  <span className="font-bold text-amber-700">
                                    {stockoutDays} j
                                  </span>
                                ) : (
                                  <span className="text-slate-400">0</span>
                                )}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-teal-900">
                                {item.finalStock}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                                {formatCFA(item.finalStockValue)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {selectedHistoryClosing.notes && (
                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                      <strong className="text-slate-800">Observations :</strong>{' '}
                      {selectedHistoryClosing.notes}
                    </p>
                  )}

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Clôturé par : {selectedHistoryClosing.closedBy}</span>
                    <span className="font-mono text-teal-800 font-semibold">
                      Stock Final reporté →{' '}
                      {selectedHistoryClosing.nextMonthLabel}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
                Sélectionnez un mois clôturé à gauche pour consulter son état
                détaillé et le télécharger en PDF.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Modal for Month-End Closing, Loss Deduction, Stockout Days & Carryover */}
      {confirmModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Confirmer la clôture de {activeMonthLabel}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Validation des pertes, jours de rupture et report en stock
                  initial de {nextMonthLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs text-slate-700">
              <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50">
                <div className="p-3.5">
                  <span className="text-[11px] text-red-700 font-medium block">
                    Pertes déduites
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-red-700 block mt-0.5">
                    {currentTotals.lossUnits > 0
                      ? `-${currentTotals.lossUnits} u.`
                      : '0 u.'}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-600">
                    {formatCFA(currentTotals.lossValue)}
                  </span>
                </div>
                <div className="p-3.5">
                  <span className="text-[11px] text-amber-800 font-medium block">
                    Jours de rupture
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-amber-700 block mt-0.5">
                    {currentTotals.stockoutDays} j
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-600">
                    {currentTotals.linesWithStockout} lot(s)
                  </span>
                </div>
                <div className="p-3.5">
                  <span className="text-[11px] text-slate-500 block">
                    Stock Final {activeMonthLabel}
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-slate-900 block mt-0.5">
                    {currentTotals.finalUnits} u.
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-600">
                    {formatCFA(currentTotals.finalValue)}
                  </span>
                </div>
                <div className="p-3.5">
                  <span className="text-[11px] font-medium text-teal-700 block">
                    Stock Initial {nextMonthLabel}
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-teal-800 block mt-0.5">
                    {currentTotals.finalUnits} u.
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-teal-700">
                    {formatCFA(currentTotals.finalValue)}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 text-slate-600 leading-relaxed">
                {currentTotals.lossUnits > 0 && (
                  <p>
                    • Les{' '}
                    <strong className="text-red-700">
                      {currentTotals.lossUnits} unité(s) déclarées en perte
                    </strong>{' '}
                    sur {currentTotals.linesWithLoss} lot(s) seront déduites
                    définitivement du stock actif de la pharmacie.
                  </p>
                )}
                {currentTotals.stockoutDays > 0 && (
                  <p>
                    •{' '}
                    <strong className="text-amber-800">
                      {currentTotals.stockoutDays} jour(s) de rupture
                    </strong>{' '}
                    enregistrés sur {currentTotals.linesWithStockout} lot(s)
                    seront archivés dans l’état de clôture et le rapport PDF.
                  </p>
                )}
                <p>
                  • Les soldes des{' '}
                  <strong>{currentMonthItems.length} lot(s)</strong> (tous
                  dépôts confondus) seront archivés sous la référence{' '}
                  <strong className="font-mono text-slate-900">
                    CLOT-{activeMonthKey}
                  </strong>
                  .
                </p>
                <p>
                  • La période active basculera immédiatement sur{' '}
                  <strong className="text-slate-900">{nextMonthLabel}</strong>{' '}
                  avec un stock initial strictement égal au stock final de{' '}
                  {activeMonthLabel}.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setConfirmModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCloseMonth}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Valider la clôture & Reporter
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
