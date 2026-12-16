import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileDown,
  FileText,
  RotateCcw,
  Search,
  Warehouse,
} from 'lucide-react';
import {
  ActiveUserProfile,
  DocumentHeaderConfig,
  InventoryCountItem,
  MedicationBatch,
  MedicationCatalogItem,
  StockInventory,
  StorageLocation,
} from '../types/gcsante';
import { formatCFA } from '../data/initialData';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';
import { exportStockInventoryPdf } from '../utils/pharmacyPdfExport';

interface PharmacyInventoryViewProps {
  activeUser: ActiveUserProfile;
  documentHeaderConfig: DocumentHeaderConfig;
  medications: MedicationBatch[];
  medicationCatalog: MedicationCatalogItem[];
  visibleStorageLocations: StorageLocation[];
  stockInventories: StockInventory[];
  onCreateStockInventory: (inventory: StockInventory) => void;
}

const PRESET_INVENTORY_NOTES = [
  'Inventaire mensuel de clôture',
  'Inventaire trimestriel général',
  'Contrôle de stock inopiné',
  'Inventaire annuel de fin d’exercice',
];

export const PharmacyInventoryView: React.FC<PharmacyInventoryViewProps> = ({
  activeUser,
  documentHeaderConfig,
  medications,
  medicationCatalog,
  visibleStorageLocations,
  stockInventories,
  onCreateStockInventory,
}) => {
  const [viewMode, setViewMode] = useState<'new' | 'history'>('new');

  // Scope for new inventory session
  const [selectedDepot, setSelectedDepot] = useState<string>(
    visibleStorageLocations[0]?.name || 'ALL'
  );
  const [inventoryDateInput, setInventoryDateInput] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [inventoryNotes, setInventoryNotes] = useState<string>(
    PRESET_INVENTORY_NOTES[0]
  );
  const [applyStockAdjustment, setApplyStockAdjustment] =
    useState<boolean>(true);

  // Counting sheet filters & draft physical values keyed by medication batch id
  const [countSearch, setCountSearch] = useState<string>('');
  const [varianceFilter, setVarianceFilter] = useState<
    'ALL' | 'VARIANCE' | 'MATCH'
  >('ALL');
  const [physicalByBatchId, setPhysicalByBatchId] = useState<
    Record<string, string>
  >({});
  const [noteByBatchId, setNoteByBatchId] = useState<Record<string, string>>(
    {}
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [inventoryNotice, setInventoryNotice] = useState<string | null>(null);

  // History state
  const [historySearch, setHistorySearch] = useState<string>('');
  const [historyDepotFilter, setHistoryDepotFilter] = useState<string>('ALL');
  const [selectedInventoryId, setSelectedInventoryId] = useState<string>(
    stockInventories[0]?.id || ''
  );

  // Sync selected depot if user's visible locations change
  useEffect(() => {
    const allowedNames = new Set(visibleStorageLocations.map((l) => l.name));
    if (selectedDepot !== 'ALL' && !allowedNames.has(selectedDepot)) {
      setSelectedDepot(visibleStorageLocations[0]?.name || 'ALL');
    }
  }, [visibleStorageLocations, selectedDepot]);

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

  // All lots inside the chosen inventory scope
  const scopedBatches = useMemo(() => {
    const allowedNames = new Set(visibleStorageLocations.map((l) => l.name));
    return medications
      .filter((m) => {
        if (allowedNames.size > 0 && !allowedNames.has(m.storageLocation)) {
          return false;
        }
        if (selectedDepot !== 'ALL' && m.storageLocation !== selectedDepot) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [medications, visibleStorageLocations, selectedDepot]);

  // Build computed count items for every lot in the selected scope
  const computedLines: InventoryCountItem[] = useMemo(() => {
    return scopedBatches.map((batch) => {
      const rawInput = physicalByBatchId[batch.id];
      const parsed =
        rawInput !== undefined && rawInput.trim() !== ''
          ? Math.max(0, parseInt(rawInput, 10) || 0)
          : batch.stockQuantity;
      const variance = parsed - batch.stockQuantity;
      const purchasePrice = resolveBatchPurchasePrice(batch);
      return {
        medicationId: batch.id,
        catalogId: batch.catalogId,
        codeCip: batch.codeCip,
        medicationName: batch.name,
        dci: batch.dci,
        batchNumber: batch.batchNumber,
        expiryDate: batch.expiryDate,
        storageLocation: batch.storageLocation,
        theoreticalQuantity: batch.stockQuantity,
        physicalQuantity: parsed,
        variance,
        purchasePrice,
        varianceValue: variance * purchasePrice,
        note: noteByBatchId[batch.id]?.trim() || undefined,
      };
    });
  }, [scopedBatches, physicalByBatchId, noteByBatchId, medicationCatalog]);

  const filteredLines = useMemo(() => {
    const q = countSearch.trim().toLowerCase();
    return computedLines.filter((line) => {
      if (varianceFilter === 'VARIANCE' && line.variance === 0) return false;
      if (varianceFilter === 'MATCH' && line.variance !== 0) return false;
      if (!q) return true;
      return (
        line.medicationName.toLowerCase().includes(q) ||
        line.dci.toLowerCase().includes(q) ||
        line.batchNumber.toLowerCase().includes(q) ||
        line.codeCip.toLowerCase().includes(q) ||
        line.storageLocation.toLowerCase().includes(q)
      );
    });
  }, [computedLines, countSearch, varianceFilter]);

  const sessionStats = useMemo(() => {
    const totalLinesCounted = computedLines.length;
    const linesWithVariance = computedLines.filter(
      (l) => l.variance !== 0
    ).length;
    const totalTheoreticalUnits = computedLines.reduce(
      (s, l) => s + l.theoreticalQuantity,
      0
    );
    const totalPhysicalUnits = computedLines.reduce(
      (s, l) => s + l.physicalQuantity,
      0
    );
    const totalVarianceUnits = totalPhysicalUnits - totalTheoreticalUnits;
    const totalVarianceValue = computedLines.reduce(
      (s, l) => s + l.varianceValue,
      0
    );
    return {
      totalLinesCounted,
      linesWithVariance,
      matchingLines: totalLinesCounted - linesWithVariance,
      totalTheoreticalUnits,
      totalPhysicalUnits,
      totalVarianceUnits,
      totalVarianceValue,
    };
  }, [computedLines]);

  const handleResetCounts = () => {
    setPhysicalByBatchId({});
    setNoteByBatchId({});
    setFormError(null);
  };

  const handleChangeDepot = (nextDepot: string) => {
    setSelectedDepot(nextDepot);
    setPhysicalByBatchId({});
    setNoteByBatchId({});
    setFormError(null);
  };

  const handleValidateInventory = () => {
    setFormError(null);
    if (computedLines.length === 0) {
      setFormError(
        'Aucun lot à inventorier dans le dépôt sélectionné. Choisissez un autre dépôt.'
      );
      return;
    }

    const nowTime = new Date().toTimeString().slice(0, 5);
    const nextSeq = stockInventories.length + 1;
    const inventoryId = `INV-2026-${String(nextSeq).padStart(3, '0')}`;
    const depotLabel =
      selectedDepot === 'ALL'
        ? `Tous les dépôts (${visibleStorageLocations.length})`
        : selectedDepot;

    const newInventory: StockInventory = {
      id: inventoryId,
      inventoryDate: `${inventoryDateInput || '2026-11-03'} ${nowTime}`,
      storageLocation: depotLabel,
      conductedBy: `${activeUser.fullName} (${activeUser.counterLabel})`,
      notes: inventoryNotes.trim() || undefined,
      applyStockAdjustment,
      items: computedLines,
      totalLinesCounted: sessionStats.totalLinesCounted,
      linesWithVariance: sessionStats.linesWithVariance,
      totalTheoreticalUnits: sessionStats.totalTheoreticalUnits,
      totalPhysicalUnits: sessionStats.totalPhysicalUnits,
      totalVarianceUnits: sessionStats.totalVarianceUnits,
      totalVarianceValue: sessionStats.totalVarianceValue,
      status: applyStockAdjustment
        ? 'Validé & Régularisé'
        : 'Validé (Sans ajustement)',
    };

    onCreateStockInventory(newInventory);
    setPhysicalByBatchId({});
    setNoteByBatchId({});
    setSelectedInventoryId(newInventory.id);
    setInventoryNotice(
      `Inventaire ${newInventory.id} clôturé (${newInventory.totalLinesCounted} lot(s), ${newInventory.linesWithVariance} écart(s)). ${
        applyStockAdjustment
          ? 'Les stocks réels ont été régularisés.'
          : 'Enregistré sans modification des stocks.'
      }`
    );
  };

  // History filtering
  const filteredInventories = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return stockInventories.filter((inv) => {
      if (
        historyDepotFilter !== 'ALL' &&
        !inv.storageLocation.includes(historyDepotFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        inv.id.toLowerCase().includes(q) ||
        inv.storageLocation.toLowerCase().includes(q) ||
        inv.conductedBy.toLowerCase().includes(q) ||
        (inv.notes || '').toLowerCase().includes(q) ||
        inv.items.some(
          (it) =>
            it.medicationName.toLowerCase().includes(q) ||
            it.batchNumber.toLowerCase().includes(q)
        )
      );
    });
  }, [stockInventories, historySearch, historyDepotFilter]);

  const activeInventory =
    stockInventories.find((inv) => inv.id === selectedInventoryId) ||
    filteredInventories[0] ||
    stockInventories[0] ||
    null;

  const formatSignedUnits = (n: number) => (n > 0 ? `+${n}` : String(n));
  const formatSignedCFA = (n: number) =>
    n > 0 ? `+${formatCFA(n)}` : formatCFA(n);

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 no-print">
        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Inventaires clôturés
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {stockInventories.length}
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Lots dans la séance active
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {sessionStats.totalLinesCounted}
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Écarts détectés (séance)
          </span>
          <span
            className={`text-xl font-bold font-mono tabular-nums mt-1 block ${
              sessionStats.linesWithVariance > 0
                ? 'text-amber-700'
                : 'text-emerald-700'
            }`}
          >
            {sessionStats.linesWithVariance} ligne(s)
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Impact valorisé (séance)
          </span>
          <span
            className={`text-xl font-bold font-mono tabular-nums mt-1 block ${
              sessionStats.totalVarianceValue < 0
                ? 'text-red-700'
                : sessionStats.totalVarianceValue > 0
                ? 'text-emerald-700'
                : 'text-slate-900'
            }`}
          >
            {formatSignedCFA(sessionStats.totalVarianceValue)}
          </span>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setViewMode('new')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'new'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Nouvel inventaire physique
          </button>
          <button
            type="button"
            onClick={() => setViewMode('history')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'history'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Historique & PV PDF ({stockInventories.length})
          </button>
        </div>

        {inventoryNotice && (
          <div className="px-3.5 py-2 bg-teal-50 border border-teal-200 rounded-lg flex flex-wrap items-center gap-3 text-xs text-teal-950">
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="font-medium">{inventoryNotice}</span>
            <div className="flex items-center gap-2.5 shrink-0">
              {activeInventory && (
                <button
                  type="button"
                  onClick={() =>
                    exportStockInventoryPdf(
                      activeInventory,
                      documentHeaderConfig
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Imprimer le PV (PDF)
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setViewMode('history');
                  setInventoryNotice(null);
                }}
                className="text-teal-800 hover:underline font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Voir l’historique
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ====================================================================
          MODE 1 : NOUVEL INVENTAIRE PHYSIQUE & RÉGULARISATION DES ÉCARTS
         ==================================================================== */}
      {viewMode === 'new' && (
        <div className="space-y-6">
          {/* 1. Paramètres de la séance d'inventaire */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">
                1. Périmètre & Paramètres de l’Inventaire
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Sélectionnez le dépôt à inventorier, saisissez les quantités
                physiques comptées en rayon puis validez pour calculer les
                écarts et régulariser les stocks.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dépôt à inventorier *
                </label>
                <select
                  value={selectedDepot}
                  onChange={(e) => handleChangeDepot(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {visibleStorageLocations.length > 1 && (
                    <option value="ALL">
                      Tous les dépôts autorisés ({visibleStorageLocations.length}
                      )
                    </option>
                  )}
                  {visibleStorageLocations.map((loc) => (
                    <option key={loc.id} value={loc.name}>
                      {loc.name} ({loc.type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date d’inventaire *
                </label>
                <input
                  type="date"
                  value={inventoryDateInput}
                  onChange={(e) => setInventoryDateInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Motif / Observation générale
                </label>
                <input
                  type="text"
                  list="inventory-note-presets"
                  value={inventoryNotes}
                  onChange={(e) => setInventoryNotes(e.target.value)}
                  placeholder="Ex: Inventaire mensuel de clôture"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <datalist id="inventory-note-presets">
                  {PRESET_INVENTORY_NOTES.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </div>
            </div>

            <label className="inline-flex items-center gap-2.5 text-xs text-slate-700 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={applyStockAdjustment}
                onChange={(e) => setApplyStockAdjustment(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>
                <strong className="text-slate-900">
                  Régulariser automatiquement le stock réel
                </strong>{' '}
                — aligner les quantités en stock sur le comptage physique dès la
                clôture de l’inventaire.
              </span>
            </label>
          </div>

          {/* 2. Feuille de comptage physique */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={countSearch}
                  onChange={(e) => setCountSearch(e.target.value)}
                  placeholder="Filtrer par médicament, DCI, CIP ou lot..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setVarianceFilter('ALL')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      varianceFilter === 'ALL'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tous ({sessionStats.totalLinesCounted})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVarianceFilter('VARIANCE')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      varianceFilter === 'VARIANCE'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Avec écart ({sessionStats.linesWithVariance})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVarianceFilter('MATCH')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      varianceFilter === 'MATCH'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Conformes ({sessionStats.matchingLines})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleResetCounts}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Réinitialiser comptages
                </button>
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="mx-4 mt-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-900"
              >
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {filteredLines.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Aucun lot ne correspond à ce filtre dans le dépôt sélectionné.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <th className="py-3 px-3.5">Médicament & DCI</th>
                      <th className="py-3 px-3">Lot & Péremption</th>
                      {selectedDepot === 'ALL' && (
                        <th className="py-3 px-3">Dépôt</th>
                      )}
                      <th className="py-3 px-3 text-right">Stock théorique</th>
                      <th className="py-3 px-3 text-right">Stock physique</th>
                      <th className="py-3 px-3 text-right">Écart</th>
                      <th className="py-3 px-3 text-right">Valeur écart</th>
                      <th className="py-3 px-3">Observation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredLines.map((line) => {
                      const hasVariance = line.variance !== 0;
                      const rawValue =
                        physicalByBatchId[line.medicationId] !== undefined
                          ? physicalByBatchId[line.medicationId]
                          : String(line.theoreticalQuantity);

                      return (
                        <tr
                          key={line.medicationId}
                          className={
                            hasVariance
                              ? 'bg-amber-50/40 hover:bg-amber-50/70'
                              : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="py-2.5 px-3.5">
                            <div className="font-semibold text-slate-900">
                              {line.medicationName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {line.dci} · {line.codeCip}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            <div>{line.batchNumber}</div>
                            <div className="text-slate-500">
                              Exp. {line.expiryDate}
                            </div>
                          </td>
                          {selectedDepot === 'ALL' && (
                            <td className="py-2.5 px-3 text-[11px] text-slate-600">
                              {line.storageLocation}
                            </td>
                          )}
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 font-medium">
                            {line.theoreticalQuantity}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <input
                              type="number"
                              min={0}
                              value={rawValue}
                              onChange={(e) => {
                                setPhysicalByBatchId((prev) => ({
                                  ...prev,
                                  [line.medicationId]: e.target.value,
                                }));
                              }}
                              aria-label={`Stock physique pour ${line.medicationName}`}
                              className={`w-22 px-2 py-1 text-right text-xs font-mono tabular-nums bg-white border rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                                hasVariance
                                  ? 'border-amber-500 font-bold text-slate-900'
                                  : 'border-slate-300 text-slate-900'
                              }`}
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {line.variance === 0 ? (
                              <span className="text-slate-500">0 · Conforme</span>
                            ) : line.variance > 0 ? (
                              <span className="font-semibold text-emerald-700">
                                +{line.variance} · Excédent
                              </span>
                            ) : (
                              <span className="font-semibold text-red-700">
                                {line.variance} · Manquant
                              </span>
                            )}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                              line.varianceValue < 0
                                ? 'font-semibold text-red-700'
                                : line.varianceValue > 0
                                ? 'font-semibold text-emerald-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {formatSignedCFA(line.varianceValue)}
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={noteByBatchId[line.medicationId] || ''}
                              onChange={(e) =>
                                setNoteByBatchId((prev) => ({
                                  ...prev,
                                  [line.medicationId]: e.target.value,
                                }))
                              }
                              placeholder="Ex: Casse, erreur..."
                              className="w-36 px-2 py-1 text-[11px] bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-teal-600"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Footer Summary & Commit Button */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-700 font-mono tabular-nums">
                <span>
                  Théorique :{' '}
                  <strong className="text-slate-900">
                    {sessionStats.totalTheoreticalUnits} u.
                  </strong>
                </span>
                <span>
                  Physique :{' '}
                  <strong className="text-slate-900">
                    {sessionStats.totalPhysicalUnits} u.
                  </strong>
                </span>
                <span>
                  Écart net :{' '}
                  <strong
                    className={
                      sessionStats.totalVarianceUnits < 0
                        ? 'text-red-700'
                        : sessionStats.totalVarianceUnits > 0
                        ? 'text-emerald-700'
                        : 'text-slate-900'
                    }
                  >
                    {formatSignedUnits(sessionStats.totalVarianceUnits)} u.
                  </strong>
                </span>
                <span>
                  Valorisation écart :{' '}
                  <strong
                    className={
                      sessionStats.totalVarianceValue < 0
                        ? 'text-red-700'
                        : sessionStats.totalVarianceValue > 0
                        ? 'text-emerald-700'
                        : 'text-teal-800'
                    }
                  >
                    {formatSignedCFA(sessionStats.totalVarianceValue)}
                  </strong>
                </span>
              </div>

              <button
                type="button"
                onClick={handleValidateInventory}
                disabled={computedLines.length === 0}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4" />
                Valider & Clôturer l’inventaire
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODE 2 : HISTORIQUE DES INVENTAIRES & PV PDF
         ==================================================================== */}
      {viewMode === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Ledger */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Rechercher N° INV, dépôt, médicament..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <select
                value={historyDepotFilter}
                onChange={(e) => setHistoryDepotFilter(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="ALL">Tous les dépôts</option>
                {visibleStorageLocations.map((loc) => (
                  <option key={loc.id} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>

            {filteredInventories.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Aucun inventaire trouvé pour ce filtre.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 max-h-[620px] overflow-y-auto">
                {filteredInventories.map((inv) => {
                  const isSelected = activeInventory?.id === inv.id;
                  return (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => setSelectedInventoryId(inv.id)}
                      className={`w-full p-4 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-teal-50/70'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold font-mono text-slate-900">
                          {inv.id}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                          {inv.inventoryDate}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-semibold text-teal-900">
                        {inv.storageLocation}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                        <span>
                          {inv.totalLinesCounted} lot(s) ·{' '}
                          {inv.linesWithVariance} écart(s)
                        </span>
                        <span
                          className={`font-semibold ${
                            inv.totalVarianceValue < 0
                              ? 'text-red-700'
                              : inv.totalVarianceValue > 0
                              ? 'text-emerald-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {formatSignedCFA(inv.totalVarianceValue)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Official Inventory PV Preview */}
          <div className="lg:col-span-7">
            {!activeInventory ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                <Warehouse className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-500">
                  Sélectionnez un inventaire dans l’historique pour consulter et
                  exporter son Procès-Verbal en PDF.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70 no-print">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">
                      Procès-Verbal d’Inventaire · {activeInventory.id}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {activeInventory.status} · {activeInventory.storageLocation}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      exportStockInventoryPdf(
                        activeInventory,
                        documentHeaderConfig
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Imprimer le PV (PDF)
                  </button>
                </div>

                <div className="p-6 space-y-5">
                  <PrintableDocumentHeader
                    config={documentHeaderConfig}
                    serviceSubtitle="Pharmacie Hospitalière · Procès-Verbal d’Inventaire du Stock"
                    documentTitle={`PV D’INVENTAIRE N° ${activeInventory.id}`}
                    documentDateLabel={`Date : ${activeInventory.inventoryDate}`}
                    documentExtraLine={activeInventory.status}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-3 border-y border-slate-200 text-xs">
                    <div className="space-y-0.5">
                      <span className="text-[11px] text-slate-500 block">
                        Dépôt inventorié
                      </span>
                      <span className="font-bold text-teal-800 block">
                        {activeInventory.storageLocation}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[11px] text-slate-500 block">
                        Réalisé par
                      </span>
                      <span className="font-medium text-slate-800 block">
                        {activeInventory.conductedBy}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[11px] text-slate-500 block">
                        Bilan des comptages
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 block">
                        {activeInventory.totalLinesCounted} lot(s) ·{' '}
                        {activeInventory.linesWithVariance} écart(s) · Net :{' '}
                        {formatSignedUnits(activeInventory.totalVarianceUnits)} u.
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[11px] text-slate-500 block">
                        Impact valorisé (Prix d’achat)
                      </span>
                      <span
                        className={`font-mono tabular-nums font-bold block ${
                          activeInventory.totalVarianceValue < 0
                            ? 'text-red-700'
                            : activeInventory.totalVarianceValue > 0
                            ? 'text-emerald-700'
                            : 'text-slate-900'
                        }`}
                      >
                        {formatSignedCFA(activeInventory.totalVarianceValue)}
                      </span>
                    </div>
                    {activeInventory.notes && (
                      <div className="sm:col-span-2 space-y-0.5">
                        <span className="text-[11px] text-slate-500 block">
                          Observations
                        </span>
                        <span className="text-slate-800 block">
                          {activeInventory.notes}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Inventory Details Table */}
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                          <th className="py-2.5 px-3">Médicament & Lot</th>
                          <th className="py-2.5 px-2.5 text-right">Théor.</th>
                          <th className="py-2.5 px-2.5 text-right">Phys.</th>
                          <th className="py-2.5 px-2.5 text-right">Écart</th>
                          <th className="py-2.5 px-3 text-right">Val. Écart</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {activeInventory.items.map((item, idx) => (
                          <tr key={`${item.medicationId}-${idx}`}>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900">
                                {item.medicationName}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {item.batchNumber} · Exp. {item.expiryDate}
                              </div>
                              {item.note && (
                                <div className="text-[11px] text-slate-600 mt-0.5">
                                  Note : {item.note}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600">
                              {item.theoreticalQuantity}
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                              {item.physicalQuantity}
                            </td>
                            <td
                              className={`py-2.5 px-2.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                                item.variance < 0
                                  ? 'text-red-700'
                                  : item.variance > 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-500'
                              }`}
                            >
                              {formatSignedUnits(item.variance)}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                                item.varianceValue < 0
                                  ? 'text-red-700'
                                  : item.varianceValue > 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-500'
                              }`}
                            >
                              {formatSignedCFA(item.varianceValue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-50 border-t border-slate-200 font-semibold font-mono tabular-nums">
                          <td className="py-2.5 px-3 font-sans text-slate-700">
                            Total ({activeInventory.totalLinesCounted} lot(s))
                          </td>
                          <td className="py-2.5 px-2.5 text-right text-slate-700">
                            {activeInventory.totalTheoreticalUnits}
                          </td>
                          <td className="py-2.5 px-2.5 text-right text-slate-900">
                            {activeInventory.totalPhysicalUnits}
                          </td>
                          <td className="py-2.5 px-2.5 text-right text-slate-900">
                            {formatSignedUnits(
                              activeInventory.totalVarianceUnits
                            )}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right whitespace-nowrap ${
                              activeInventory.totalVarianceValue < 0
                                ? 'text-red-700'
                                : activeInventory.totalVarianceValue > 0
                                ? 'text-emerald-700'
                                : 'text-teal-800'
                            }`}
                          >
                            {formatSignedCFA(activeInventory.totalVarianceValue)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Signature blocks */}
                  <div className="grid grid-cols-3 gap-4 pt-6 text-xs text-slate-600">
                    <div className="border-t border-slate-300 pt-2">
                      <span className="font-semibold text-slate-800 block">
                        Agent Inventaire
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Comptage & Signature
                      </span>
                    </div>
                    <div className="border-t border-slate-300 pt-2">
                      <span className="font-semibold text-slate-800 block">
                        Responsable Pharmacie
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Contrôle des écarts
                      </span>
                    </div>
                    <div className="border-t border-slate-300 pt-2">
                      <span className="font-semibold text-slate-800 block">
                        Visa Gérance / Direction
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Approbation finale
                      </span>
                    </div>
                  </div>

                  {documentHeaderConfig.footerLegalNote && (
                    <div className="pt-3 border-t border-slate-200 text-[10px] text-slate-500 text-center">
                      {documentHeaderConfig.footerLegalNote}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
