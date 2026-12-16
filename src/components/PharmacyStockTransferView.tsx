import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  FileText,
  Plus,
  Search,
  Trash2,
  Warehouse,
} from 'lucide-react';
import {
  ActiveUserProfile,
  DocumentHeaderConfig,
  MedicationBatch,
  MedicationCatalogItem,
  StockTransfer,
  StockTransferItem,
  StorageLocation,
} from '../types/gcsante';
import { formatCFA } from '../data/initialData';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';
import { exportStockTransferPdf } from '../utils/pharmacyPdfExport';

interface PharmacyStockTransferViewProps {
  activeUser: ActiveUserProfile;
  documentHeaderConfig: DocumentHeaderConfig;
  medications: MedicationBatch[];
  medicationCatalog: MedicationCatalogItem[];
  storageLocations: StorageLocation[];
  visibleStorageLocations: StorageLocation[];
  stockTransfers: StockTransfer[];
  onCreateStockTransfer: (transfer: StockTransfer) => void;
}

const PRESET_REASONS = [
  'Réapprovisionnement dispensaire',
  'Dotation service Urgences & Bloc',
  'Dotation Hospitalisation / Pédiatrie',
  'Rééquilibrage inter-dépôts',
  'Retour vers Réserve Centrale',
];

export const PharmacyStockTransferView: React.FC<
  PharmacyStockTransferViewProps
> = ({
  activeUser,
  documentHeaderConfig,
  medications,
  medicationCatalog,
  storageLocations,
  visibleStorageLocations,
  stockTransfers,
  onCreateStockTransfer,
}) => {
  const [viewMode, setViewMode] = useState<'new' | 'history'>('new');

  // Available source locations (respecting user's authorized storage locations)
  const sourceLocationOptions =
    visibleStorageLocations.length > 0
      ? visibleStorageLocations
      : storageLocations;

  // Destination can be any storage location in the facility except the chosen source
  const allLocationOptions =
    storageLocations.length > 0 ? storageLocations : visibleStorageLocations;

  const [sourceLocation, setSourceLocation] = useState<string>(
    sourceLocationOptions[0]?.name || ''
  );
  const [destinationLocation, setDestinationLocation] = useState<string>(() => {
    const firstSource = sourceLocationOptions[0]?.name || '';
    const firstDest = allLocationOptions.find((l) => l.name !== firstSource);
    return firstDest?.name || '';
  });
  const [transferDateInput, setTransferDateInput] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [transferReference, setTransferReference] = useState<string>('');
  const [transferReason, setTransferReason] = useState<string>(
    PRESET_REASONS[0]
  );

  // Medication line entry state
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [medSearch, setMedSearch] = useState<string>('');
  const [medDropdownOpen, setMedDropdownOpen] = useState<boolean>(false);
  const [lineQuantity, setLineQuantity] = useState<string>('1');
  const [lineError, setLineError] = useState<string | null>(null);

  const [draftItems, setDraftItems] = useState<StockTransferItem[]>([]);
  const [transferNotice, setTransferNotice] = useState<string | null>(null);

  // History / Print state
  const [historySearch, setHistorySearch] = useState<string>('');
  const [historyDepotFilter, setHistoryDepotFilter] = useState<string>('ALL');
  const [selectedTransferId, setSelectedTransferId] = useState<string>(
    stockTransfers[0]?.id || ''
  );

  const medBoxRef = useRef<HTMLDivElement>(null);
  const medInputRef = useRef<HTMLInputElement>(null);
  const suppressNextFocusDropdownRef = useRef<boolean>(false);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (medBoxRef.current && !medBoxRef.current.contains(e.target as Node)) {
        setMedDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Keep source & destination valid whenever storage locations or user permissions change
  useEffect(() => {
    const validSourceNames = new Set(sourceLocationOptions.map((l) => l.name));
    let currentSource = sourceLocation;
    if (!currentSource || !validSourceNames.has(currentSource)) {
      currentSource = sourceLocationOptions[0]?.name || '';
      setSourceLocation(currentSource);
      setDraftItems([]);
    }
    const validDestNames = new Set(
      allLocationOptions
        .filter((l) => l.name !== currentSource)
        .map((l) => l.name)
    );
    if (!destinationLocation || !validDestNames.has(destinationLocation)) {
      const nextDest = allLocationOptions.find(
        (l) => l.name !== currentSource
      );
      setDestinationLocation(nextDest?.name || '');
    }
  }, [
    sourceLocationOptions,
    allLocationOptions,
    sourceLocation,
    destinationLocation,
  ]);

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

  // Batches currently in stock inside the selected source depot
  const sourceBatches = useMemo(() => {
    return medications.filter(
      (m) => m.storageLocation === sourceLocation && m.stockQuantity > 0
    );
  }, [medications, sourceLocation]);

  // Helper: remaining stock for a source batch after subtracting lines already queued in draftItems
  const getRemainingBatchStock = (batch: MedicationBatch): number => {
    const alreadyQueued = draftItems
      .filter((it) => it.sourceMedicationId === batch.id)
      .reduce((sum, it) => sum + it.quantityTransferred, 0);
    return Math.max(0, batch.stockQuantity - alreadyQueued);
  };

  const matchingSourceBatches = useMemo(() => {
    const q = medSearch.trim().toLowerCase();
    return sourceBatches
      .filter((b) => getRemainingBatchStock(b) > 0)
      .filter((b) => {
        if (!q) return true;
        return (
          b.name.toLowerCase().includes(q) ||
          b.dci.toLowerCase().includes(q) ||
          b.batchNumber.toLowerCase().includes(q) ||
          b.codeCip.toLowerCase().includes(q)
        );
      });
  }, [sourceBatches, draftItems, medSearch]);

  const selectedBatch = useMemo(
    () => sourceBatches.find((b) => b.id === selectedBatchId) || null,
    [sourceBatches, selectedBatchId]
  );

  const selectedBatchRemaining = selectedBatch
    ? getRemainingBatchStock(selectedBatch)
    : 0;

  const handleChangeSourceLocation = (nextSource: string) => {
    if (nextSource === sourceLocation) return;
    setSourceLocation(nextSource);
    setDraftItems([]);
    setSelectedBatchId('');
    setMedSearch('');
    setLineQuantity('1');
    setLineError(null);
    if (destinationLocation === nextSource) {
      const altDest = allLocationOptions.find((l) => l.name !== nextSource);
      setDestinationLocation(altDest?.name || '');
    }
  };

  const handleSwapLocations = () => {
    if (!sourceLocation || !destinationLocation) return;
    const canBeSource = sourceLocationOptions.some(
      (l) => l.name === destinationLocation
    );
    if (!canBeSource) return;
    const prevSource = sourceLocation;
    const prevDest = destinationLocation;
    setSourceLocation(prevDest);
    setDestinationLocation(prevSource);
    setDraftItems([]);
    setSelectedBatchId('');
    setMedSearch('');
    setLineQuantity('1');
    setLineError(null);
  };

  const canSwapLocations =
    Boolean(sourceLocation && destinationLocation) &&
    sourceLocationOptions.some((l) => l.name === destinationLocation);

  const handleSelectBatch = (batch: MedicationBatch) => {
    setSelectedBatchId(batch.id);
    setMedSearch(`${batch.name} · Lot ${batch.batchNumber}`);
    setMedDropdownOpen(false);
    setLineError(null);
    const rem = getRemainingBatchStock(batch);
    const currentQty = parseInt(lineQuantity, 10);
    if (!currentQty || currentQty <= 0 || currentQty > rem) {
      setLineQuantity(String(Math.min(Math.max(1, rem), 10)));
    }
  };

  const handleAddTransferLine = () => {
    setLineError(null);
    const targetBatch =
      selectedBatch ||
      (medSearch.trim() ? matchingSourceBatches[0] || null : null);

    if (!targetBatch) {
      setLineError(
        'Sélectionnez un médicament disponible dans le dépôt source.'
      );
      suppressNextFocusDropdownRef.current = false;
      medInputRef.current?.focus();
      return;
    }

    const available = getRemainingBatchStock(targetBatch);
    if (available <= 0) {
      setLineError(
        'Tout le stock disponible pour ce lot est déjà inclus dans le mouvement.'
      );
      return;
    }

    const qty = parseInt(lineQuantity, 10);
    if (!qty || Number.isNaN(qty) || qty <= 0) {
      setLineError('Veuillez saisir une quantité à transférer supérieure à 0.');
      return;
    }

    if (qty > available) {
      setLineError(
        `Quantité insuffisante dans ${sourceLocation}. Disponible restant sur le lot ${targetBatch.batchNumber} : ${available}.`
      );
      return;
    }

    const purchasePrice = resolveBatchPurchasePrice(targetBatch);

    setDraftItems((prev) => {
      const existingIdx = prev.findIndex(
        (it) => it.sourceMedicationId === targetBatch.id
      );
      if (existingIdx > -1) {
        const copy = [...prev];
        copy[existingIdx] = {
          ...copy[existingIdx],
          quantityTransferred: copy[existingIdx].quantityTransferred + qty,
        };
        return copy;
      }
      return [
        ...prev,
        {
          sourceMedicationId: targetBatch.id,
          catalogId: targetBatch.catalogId,
          codeCip: targetBatch.codeCip,
          medicationName: targetBatch.name,
          dci: targetBatch.dci,
          formDosage: targetBatch.formDosage,
          category: targetBatch.category,
          batchNumber: targetBatch.batchNumber,
          expiryDate: targetBatch.expiryDate,
          quantityTransferred: qty,
          unitPrice: targetBatch.unitPrice,
          purchasePrice,
          supplierId: targetBatch.supplierId,
          supplierName: targetBatch.supplierName,
        },
      ];
    });

    // Clear fields and return cursor to medication search for fast multi-line entry
    setSelectedBatchId('');
    setMedSearch('');
    setLineQuantity('1');
    setMedDropdownOpen(false);
    suppressNextFocusDropdownRef.current = true;
    requestAnimationFrame(() => {
      medInputRef.current?.focus();
    });
  };

  const handleUpdateDraftLineQty = (sourceMedId: string, nextQty: number) => {
    const batch = sourceBatches.find((b) => b.id === sourceMedId);
    const maxAllowed = batch ? batch.stockQuantity : nextQty;
    if (nextQty <= 0) {
      setDraftItems((prev) =>
        prev.filter((it) => it.sourceMedicationId !== sourceMedId)
      );
      return;
    }
    const clamped = Math.min(nextQty, maxAllowed);
    setDraftItems((prev) =>
      prev.map((it) =>
        it.sourceMedicationId === sourceMedId
          ? { ...it, quantityTransferred: clamped }
          : it
      )
    );
  };

  const handleRemoveDraftLine = (sourceMedId: string) => {
    setDraftItems((prev) =>
      prev.filter((it) => it.sourceMedicationId !== sourceMedId)
    );
  };

  const draftTotalQuantity = draftItems.reduce(
    (sum, it) => sum + it.quantityTransferred,
    0
  );
  const draftTotalPurchaseValue = draftItems.reduce(
    (sum, it) => sum + it.quantityTransferred * (it.purchasePrice || 0),
    0
  );

  const handleValidateTransfer = () => {
    setLineError(null);
    if (!sourceLocation || !destinationLocation) {
      setLineError(
        'Veuillez sélectionner un dépôt source et un dépôt destination.'
      );
      return;
    }
    if (sourceLocation === destinationLocation) {
      setLineError(
        'Le dépôt source et le dépôt destination doivent être différents.'
      );
      return;
    }
    if (draftItems.length === 0) {
      setLineError(
        'Ajoutez au moins un médicament avant de valider le mouvement.'
      );
      return;
    }

    // Double-check live stock availability before committing
    for (const item of draftItems) {
      const liveBatch = medications.find(
        (m) => m.id === item.sourceMedicationId
      );
      if (!liveBatch || liveBatch.stockQuantity < item.quantityTransferred) {
        setLineError(
          `Stock insuffisant pour ${item.medicationName} (${item.batchNumber}) dans ${sourceLocation}.`
        );
        return;
      }
    }

    const nowTime = new Date().toTimeString().slice(0, 5);
    const nextSeq = stockTransfers.length + 1;
    const transferId = `MVT-2026-${String(nextSeq).padStart(3, '0')}`;

    const newTransfer: StockTransfer = {
      id: transferId,
      transferDate: `${transferDateInput || '2026-11-03'} ${nowTime}`,
      sourceLocation,
      destinationLocation,
      reference: transferReference.trim() || undefined,
      reason: transferReason.trim() || 'Transfert inter-dépôts',
      initiatedBy: `${activeUser.fullName} (${activeUser.counterLabel})`,
      items: draftItems,
      totalQuantity: draftTotalQuantity,
      totalPurchaseValue: draftTotalPurchaseValue,
      status: 'Validé & Transféré',
    };

    onCreateStockTransfer(newTransfer);
    setDraftItems([]);
    setSelectedBatchId('');
    setMedSearch('');
    setLineQuantity('1');
    setTransferReference('');
    setSelectedTransferId(newTransfer.id);
    setTransferNotice(
      `Mouvement ${newTransfer.id} validé : ${newTransfer.items.length} médicament(s) (${newTransfer.totalQuantity} unités) transféré(s) de « ${sourceLocation} » vers « ${destinationLocation} ».`
    );
  };

  // History filtering
  const filteredTransfers = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return stockTransfers.filter((t) => {
      if (
        historyDepotFilter !== 'ALL' &&
        t.sourceLocation !== historyDepotFilter &&
        t.destinationLocation !== historyDepotFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.sourceLocation.toLowerCase().includes(q) ||
        t.destinationLocation.toLowerCase().includes(q) ||
        t.reason.toLowerCase().includes(q) ||
        (t.reference || '').toLowerCase().includes(q) ||
        t.initiatedBy.toLowerCase().includes(q) ||
        t.items.some(
          (it) =>
            it.medicationName.toLowerCase().includes(q) ||
            it.batchNumber.toLowerCase().includes(q)
        )
      );
    });
  }, [stockTransfers, historySearch, historyDepotFilter]);

  const activeTransfer =
    stockTransfers.find((t) => t.id === selectedTransferId) ||
    filteredTransfers[0] ||
    stockTransfers[0] ||
    null;

  const totalUnitsAllTransfers = stockTransfers.reduce(
    (sum, t) => sum + t.totalQuantity,
    0
  );
  const totalValueAllTransfers = stockTransfers.reduce(
    (sum, t) => sum + t.totalPurchaseValue,
    0
  );

  const destinationOptions = allLocationOptions.filter(
    (l) => l.name !== sourceLocation
  );

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 no-print">
        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Mouvements enregistrés
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {stockTransfers.length}
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Unités transférées (cumul)
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {totalUnitsAllTransfers}
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Valeur achat transférée
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-teal-800 mt-1 block">
            {formatCFA(totalValueAllTransfers)}
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs text-slate-500 block">
            Dépôts pharmaceutiques
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {allLocationOptions.length}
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
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Nouveau mouvement inter-dépôts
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
            Historique & Impression ({stockTransfers.length})
          </button>
        </div>

        {transferNotice && (
          <div className="px-3.5 py-2 bg-teal-50 border border-teal-200 rounded-lg flex flex-wrap items-center gap-3 text-xs text-teal-950">
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="font-medium">{transferNotice}</span>
            <div className="flex items-center gap-2.5 shrink-0">
              {activeTransfer && (
                <button
                  type="button"
                  onClick={() =>
                    exportStockTransferPdf(activeTransfer, documentHeaderConfig)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Imprimer en PDF
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setViewMode('history');
                  setTransferNotice(null);
                }}
                className="text-teal-800 hover:underline font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Voir l’aperçu
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ====================================================================
          MODE 1 : NOUVEAU MOUVEMENT DÉPÔT VERS DÉPÔT (MULTI-MÉDICAMENTS)
         ==================================================================== */}
      {viewMode === 'new' && (
        <div className="space-y-6">
          {/* 1. Trajet Dépôt Source -> Dépôt Destination */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  1. Dépôts & Informations du Mouvement
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Choisissez le dépôt d’origine et le dépôt de destination, puis
                  ajoutez un ou plusieurs médicaments à transférer dans le même
                  bon.
                </p>
              </div>
              {canSwapLocations && (
                <button
                  type="button"
                  onClick={handleSwapLocations}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Inverser les dépôts
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dépôt source (Origine) *
                </label>
                <select
                  value={sourceLocation}
                  onChange={(e) => handleChangeSourceLocation(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {sourceLocationOptions.map((loc) => (
                    <option key={loc.id} value={loc.name}>
                      {loc.name} ({loc.type})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  {sourceBatches.length} lot(s) en stock disponible(s) dans ce
                  dépôt
                </p>
              </div>

              <div className="hidden md:flex md:col-span-1 items-center justify-center pb-7 text-teal-700">
                <ArrowRight className="w-5 h-5" />
              </div>

              <div className="md:col-span-6">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dépôt destination *
                </label>
                <select
                  value={destinationLocation}
                  onChange={(e) => setDestinationLocation(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {destinationOptions.map((loc) => (
                    <option key={loc.id} value={loc.name}>
                      {loc.name} ({loc.type})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Les lots transférés seront crédités automatiquement sur ce
                  dépôt.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date du mouvement *
                </label>
                <input
                  type="date"
                  value={transferDateInput}
                  onChange={(e) => setTransferDateInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Référence interne (optionnel)
                </label>
                <input
                  type="text"
                  value={transferReference}
                  onChange={(e) => setTransferReference(e.target.value)}
                  placeholder="Ex: DOT-URG-1103"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Motif du transfert *
                </label>
                <input
                  type="text"
                  list="transfer-reason-presets"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  placeholder="Motif du mouvement"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <datalist id="transfer-reason-presets">
                  {PRESET_REASONS.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* 2. Sélection & Ajout de un ou plusieurs médicaments */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  2. Ajouter des Médicaments au Mouvement
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Recherchez dans le stock de{' '}
                  <span className="font-semibold text-slate-700">
                    {sourceLocation}
                  </span>{' '}
                  et ajoutez autant de lignes que nécessaire.
                </p>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {draftItems.length} médicament(s) · {draftTotalQuantity} unité(s)
              </span>
            </div>

            {lineError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-900"
              >
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <span>{lineError}</span>
              </div>
            )}

            {sourceBatches.length === 0 ? (
              <div className="p-6 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                Aucun lot en stock disponible actuellement dans{' '}
                <span className="font-semibold text-slate-900">
                  {sourceLocation}
                </span>
                . Sélectionnez un autre dépôt source ou enregistrez d’abord un
                Bon de réception.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
                {/* Searchable batch picker */}
                <div className="lg:col-span-7 relative" ref={medBoxRef}>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Médicament & Lot disponible dans {sourceLocation} *
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={medInputRef}
                      type="text"
                      value={medSearch}
                      onFocus={() => {
                        if (suppressNextFocusDropdownRef.current) {
                          suppressNextFocusDropdownRef.current = false;
                          return;
                        }
                        setMedDropdownOpen(true);
                      }}
                      onChange={(e) => {
                        setMedSearch(e.target.value);
                        setSelectedBatchId('');
                        setMedDropdownOpen(true);
                        setLineError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (
                            !selectedBatchId &&
                            matchingSourceBatches.length > 0
                          ) {
                            handleSelectBatch(matchingSourceBatches[0]);
                          } else {
                            handleAddTransferLine();
                          }
                        }
                      }}
                      placeholder="Rechercher par nom, DCI, code CIP ou N° lot..."
                      className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>

                  {medDropdownOpen && (
                    <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-64 overflow-y-auto divide-y divide-slate-100">
                      {matchingSourceBatches.length === 0 ? (
                        <div className="p-3 text-xs text-slate-500 text-center">
                          Aucun lot disponible correspondant dans ce dépôt.
                        </div>
                      ) : (
                        matchingSourceBatches.map((batch) => {
                          const rem = getRemainingBatchStock(batch);
                          const buyPrice = resolveBatchPurchasePrice(batch);
                          return (
                            <button
                              key={batch.id}
                              type="button"
                              onClick={() => handleSelectBatch(batch)}
                              className="w-full px-3 py-2.5 text-left hover:bg-teal-50/70 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  {batch.name}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {batch.dci} · Lot {batch.batchNumber} · Exp.{' '}
                                  {batch.expiryDate}
                                </div>
                              </div>
                              <div className="text-right shrink-0 font-mono tabular-nums">
                                <div className="text-xs font-bold text-teal-800">
                                  Dispo : {rem}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Achat : {formatCFA(buyPrice)}
                                </div>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* Quantity */}
                <div className="lg:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Quantité *
                    </label>
                    {selectedBatch && (
                      <button
                        type="button"
                        onClick={() =>
                          setLineQuantity(String(selectedBatchRemaining))
                        }
                        className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer tabular-nums"
                      >
                        Max : {selectedBatchRemaining}
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={selectedBatch ? selectedBatchRemaining : undefined}
                    value={lineQuantity}
                    onChange={(e) => setLineQuantity(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTransferLine();
                      }
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono tabular-nums"
                  />
                </div>

                {/* Add button */}
                <div className="lg:col-span-3">
                  <button
                    type="button"
                    onClick={handleAddTransferLine}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter au mouvement
                  </button>
                </div>
              </div>
            )}

            {/* Draft Transfer Lines Table */}
            <div className="pt-2">
              {draftItems.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-slate-300 rounded-lg text-xs text-slate-500">
                  Aucun médicament ajouté pour l’instant. Sélectionnez un ou
                  plusieurs médicaments ci-dessus pour composer le bon de
                  mouvement.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                          <th className="py-2.5 px-3">Médicament & DCI</th>
                          <th className="py-2.5 px-3">Lot & Péremption</th>
                          <th className="py-2.5 px-3 text-right">
                            Stock source
                          </th>
                          <th className="py-2.5 px-3 text-right">
                            Qté transférée
                          </th>
                          <th className="py-2.5 px-3 text-right">P.U. Achat</th>
                          <th className="py-2.5 px-3 text-right">
                            Valeur achat
                          </th>
                          <th className="py-2.5 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {draftItems.map((item) => {
                          const liveBatch = sourceBatches.find(
                            (b) => b.id === item.sourceMedicationId
                          );
                          const liveStock = liveBatch?.stockQuantity || 0;
                          const lineValue =
                            item.quantityTransferred *
                            (item.purchasePrice || 0);
                          return (
                            <tr
                              key={item.sourceMedicationId}
                              className="hover:bg-slate-50/70"
                            >
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-slate-900">
                                  {item.medicationName}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {item.dci} · {item.codeCip}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                                <div>{item.batchNumber}</div>
                                <div className="text-slate-500">
                                  Exp. {item.expiryDate}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                                {liveStock}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <input
                                  type="number"
                                  min={1}
                                  max={liveStock}
                                  value={item.quantityTransferred}
                                  onChange={(e) => {
                                    const parsed = parseInt(e.target.value, 10);
                                    if (!Number.isNaN(parsed)) {
                                      handleUpdateDraftLineQty(
                                        item.sourceMedicationId,
                                        parsed
                                      );
                                    }
                                  }}
                                  className="w-20 px-2 py-1 text-right text-xs font-mono tabular-nums bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-600"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                {formatCFA(item.purchasePrice || 0)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                {formatCFA(lineValue)}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemoveDraftLine(
                                      item.sourceMedicationId
                                    )
                                  }
                                  title="Retirer cette ligne"
                                  className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary & Validation Footer */}
                  <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-700">
                      <span>
                        Trajet :{' '}
                        <strong className="text-slate-900">
                          {sourceLocation}
                        </strong>{' '}
                        →{' '}
                        <strong className="text-teal-800">
                          {destinationLocation}
                        </strong>
                      </span>
                      <span className="font-mono tabular-nums">
                        Total :{' '}
                        <strong className="text-slate-900">
                          {draftItems.length} médicament(s) /{' '}
                          {draftTotalQuantity} unité(s)
                        </strong>
                      </span>
                      <span className="font-mono tabular-nums">
                        Valeur achat :{' '}
                        <strong className="text-teal-800">
                          {formatCFA(draftTotalPurchaseValue)}
                        </strong>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleValidateTransfer}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ClipboardCheck className="w-4 h-4" />
                      Valider le mouvement & Mettre à jour les stocks
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODE 2 : HISTORIQUE DES MOUVEMENTS & BON IMPRIMABLE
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
                  placeholder="Rechercher N° MVT, médicament, lot, dépôt..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <select
                value={historyDepotFilter}
                onChange={(e) => setHistoryDepotFilter(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="ALL">Tous les dépôts (Origine ou Destination)</option>
                {allLocationOptions.map((loc) => (
                  <option key={loc.id} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>

            {filteredTransfers.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Aucun mouvement trouvé pour ce filtre.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 max-h-[620px] overflow-y-auto">
                {filteredTransfers.map((tr) => {
                  const isSelected = activeTransfer?.id === tr.id;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => setSelectedTransferId(tr.id)}
                      className={`w-full p-4 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-teal-50/70'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold font-mono text-slate-900">
                          {tr.id}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                          {tr.transferDate}
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs text-slate-800 font-medium leading-snug">
                        <span>{tr.sourceLocation}</span>
                        <span className="mx-1.5 text-teal-700 font-bold">→</span>
                        <span className="text-teal-900">
                          {tr.destinationLocation}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                        <span>
                          {tr.items.length} médicament(s) · {tr.totalQuantity}{' '}
                          unités
                        </span>
                        <span className="font-semibold text-slate-700">
                          {formatCFA(tr.totalPurchaseValue)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Printable Voucher Preview */}
          <div className="lg:col-span-7">
            {!activeTransfer ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                <Warehouse className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-500">
                  Sélectionnez un mouvement dans l’historique pour afficher et
                  imprimer son bon de transfert inter-dépôts.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70 no-print">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">
                      Bon de Mouvement Inter-Dépôts · {activeTransfer.id}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Document officiel de traçabilité des transferts de stock
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      exportStockTransferPdf(
                        activeTransfer,
                        documentHeaderConfig
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Imprimer le bon (PDF)
                  </button>
                </div>

                {/* Printable Voucher Body */}
                <div className="p-6 space-y-5">
                  <PrintableDocumentHeader
                    config={documentHeaderConfig}
                    serviceSubtitle={
                      documentHeaderConfig.pharmacyCashierHeaderNote ||
                      'Pharmacie Hospitalière · Gestion des Stocks & Transferts Inter-Dépôts'
                    }
                    documentTitle={`BON DE MOUVEMENT N° ${activeTransfer.id}`}
                    documentDateLabel={`Date : ${activeTransfer.transferDate}`}
                    documentExtraLine={
                      activeTransfer.reference
                        ? `Réf. interne : ${activeTransfer.reference}`
                        : undefined
                    }
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-3 border-y border-slate-200 text-xs">
                    <div className="space-y-1">
                      <span className="text-[11px] text-slate-500 block">
                        Dépôt source (Origine)
                      </span>
                      <span className="font-bold text-slate-900 block">
                        {activeTransfer.sourceLocation}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] text-slate-500 block">
                        Dépôt destination
                      </span>
                      <span className="font-bold text-teal-800 block">
                        {activeTransfer.destinationLocation}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] text-slate-500 block">
                        Motif du mouvement
                      </span>
                      <span className="font-medium text-slate-800 block">
                        {activeTransfer.reason}
                        {activeTransfer.reference
                          ? ` · Réf. ${activeTransfer.reference}`
                          : ''}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] text-slate-500 block">
                        Établi par
                      </span>
                      <span className="font-medium text-slate-800 block">
                        {activeTransfer.initiatedBy}
                      </span>
                    </div>
                  </div>

                  {/* Transferred Medications Table */}
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                          <th className="py-2.5 px-3">Médicament & DCI</th>
                          <th className="py-2.5 px-3">Lot & Péremption</th>
                          <th className="py-2.5 px-3 text-right">Qté</th>
                          <th className="py-2.5 px-3 text-right">P.U. Achat</th>
                          <th className="py-2.5 px-3 text-right">
                            Valeur achat
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {activeTransfer.items.map((item, idx) => (
                          <tr key={`${item.sourceMedicationId}-${idx}`}>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900">
                                {item.medicationName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {item.dci} · {item.codeCip}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                              <div>{item.batchNumber}</div>
                              <div className="text-slate-500">
                                Exp. {item.expiryDate}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                              {item.quantityTransferred}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                              {formatCFA(item.purchasePrice || 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                              {formatCFA(
                                item.quantityTransferred *
                                  (item.purchasePrice || 0)
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-50 border-t border-slate-200 font-semibold">
                          <td colSpan={2} className="py-2.5 px-3 text-slate-700">
                            Total mouvement ({activeTransfer.items.length}{' '}
                            médicament(s))
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                            {activeTransfer.totalQuantity}
                          </td>
                          <td className="py-2.5 px-3" />
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-teal-800 whitespace-nowrap">
                            {formatCFA(activeTransfer.totalPurchaseValue)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Signature blocks */}
                  <div className="grid grid-cols-3 gap-4 pt-6 text-xs text-slate-600">
                    <div className="border-t border-slate-300 pt-2">
                      <span className="font-semibold text-slate-800 block">
                        Dépôt Source
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Signature & Cachet
                      </span>
                    </div>
                    <div className="border-t border-slate-300 pt-2">
                      <span className="font-semibold text-slate-800 block">
                        Dépôt Destination
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Réception & Contrôle
                      </span>
                    </div>
                    <div className="border-t border-slate-300 pt-2">
                      <span className="font-semibold text-slate-800 block">
                        Visa Pharmacie / Gérance
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Validation finale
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
