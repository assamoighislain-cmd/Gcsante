import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileDown,
  FileText,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  ActiveUserProfile,
  DocumentHeaderConfig,
  GoodsReceipt,
  GoodsReceiptItem,
  MedicationBatch,
  MedicationCatalogItem,
  PharmacySupplier,
  StorageLocation,
} from '../types/gcsante';
import { formatCFA } from '../data/initialData';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';
import { exportGoodsReceiptPdf } from '../utils/pharmacyPdfExport';

export interface SupplierPriceSyncPayload {
  catalogId: string;
  supplierId: string;
  supplierName: string;
  purchasePrice: number;
}

interface PharmacyGoodsReceiptViewProps {
  activeUser: ActiveUserProfile;
  documentHeaderConfig: DocumentHeaderConfig;
  medicationCatalog: MedicationCatalogItem[];
  visibleStorageLocations: StorageLocation[];
  suppliers: PharmacySupplier[];
  goodsReceipts: GoodsReceipt[];
  onAddSupplier: (supplier: PharmacySupplier) => void;
  onCreateGoodsReceipt: (receipt: GoodsReceipt) => void;
  onValidateGoodsReceipt: (receiptId: string, validatedBy: string) => void;
  onDeleteGoodsReceipt: (receiptId: string) => void;
}

export const PharmacyGoodsReceiptView: React.FC<
  PharmacyGoodsReceiptViewProps
> = ({
  activeUser,
  documentHeaderConfig,
  medicationCatalog,
  visibleStorageLocations,
  suppliers,
  goodsReceipts,
  onAddSupplier,
  onCreateGoodsReceipt,
  onValidateGoodsReceipt,
  onDeleteGoodsReceipt,
}) => {
  const [viewMode, setViewMode] = useState<'new' | 'history' | 'suppliers'>(
    'new'
  );

  // Header state for new Goods Receipt
  const [supplierId, setSupplierId] = useState<string>(suppliers[0]?.id || '');
  const [deliveryNoteRef, setDeliveryNoteRef] = useState<string>('');
  const [receiptDateInput, setReceiptDateInput] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [defaultStorageLocation, setDefaultStorageLocation] = useState<string>(
    visibleStorageLocations[0]?.name || 'Pharmacie Centrale · Dispensaire'
  );
  const [receiptNotes, setReceiptNotes] = useState<string>('');

  // Line entry state
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>('');
  const [medSearch, setMedSearch] = useState<string>('');
  const [medDropdownOpen, setMedDropdownOpen] = useState<boolean>(false);
  const [lineBatchNumber, setLineBatchNumber] = useState<string>('');
  const [lineExpiryDate, setLineExpiryDate] = useState<string>('2028-06-30');
  const [lineStorageLocation, setLineStorageLocation] = useState<string>(
    visibleStorageLocations[0]?.name || 'Pharmacie Centrale · Dispensaire'
  );
  const [lineQuantity, setLineQuantity] = useState<string>('20');
  const [linePurchasePrice, setLinePurchasePrice] = useState<string>('');
  const [syncSupplierPrice, setSyncSupplierPrice] = useState<boolean>(true);
  const [lineError, setLineError] = useState<string | null>(null);

  const [draftItems, setDraftItems] = useState<GoodsReceiptItem[]>([]);
  const [receiptNotice, setReceiptNotice] = useState<string | null>(null);

  // History / Print state
  const [historySearch, setHistorySearch] = useState<string>('');
  const [historySupplierFilter, setHistorySupplierFilter] =
    useState<string>('ALL');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<
    'ALL' | 'PENDING' | 'VALIDATED'
  >('ALL');
  const [selectedReceiptId, setSelectedReceiptId] = useState<string>(
    goodsReceipts[0]?.id || ''
  );
  const [confirmValidateId, setConfirmValidateId] = useState<string | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add Supplier modal state
  const [showSupplierModal, setShowSupplierModal] = useState<boolean>(false);
  const [newSupName, setNewSupName] = useState('');
  const [newSupContact, setNewSupContact] = useState('');
  const [newSupPhone, setNewSupPhone] = useState('');
  const [newSupEmail, setNewSupEmail] = useState('');
  const [newSupAddress, setNewSupAddress] = useState('');

  const medBoxRef = useRef<HTMLDivElement>(null);
  const medInputRef = useRef<HTMLInputElement>(null);
  const suppressNextMedFocusRef = useRef<boolean>(false);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (medBoxRef.current && !medBoxRef.current.contains(e.target as Node)) {
        setMedDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Sync default storage location when allowed locations change
  useEffect(() => {
    const allowedNames = new Set(visibleStorageLocations.map((l) => l.name));
    const first = visibleStorageLocations[0]?.name || '';
    if (first && !allowedNames.has(defaultStorageLocation)) {
      setDefaultStorageLocation(first);
    }
    if (first && !allowedNames.has(lineStorageLocation)) {
      setLineStorageLocation(first);
    }
  }, [visibleStorageLocations, defaultStorageLocation, lineStorageLocation]);

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === supplierId) || suppliers[0] || null,
    [suppliers, supplierId]
  );

  const selectedCatalogItem = useMemo(
    () => medicationCatalog.find((c) => c.id === selectedCatalogId) || null,
    [medicationCatalog, selectedCatalogId]
  );

  // Lookup supplier-specific purchase price whenever medication or supplier changes
  const matchedSupplierTariff = useMemo(() => {
    if (!selectedCatalogItem || !selectedSupplier) return null;
    return (
      (selectedCatalogItem.suppliers || []).find(
        (s) => s.supplierId === selectedSupplier.id
      ) || null
    );
  }, [selectedCatalogItem, selectedSupplier]);

  const otherSupplierTariffs = useMemo(() => {
    if (!selectedCatalogItem || !selectedSupplier) return [];
    return (selectedCatalogItem.suppliers || []).filter(
      (s) => s.supplierId !== selectedSupplier.id
    );
  }, [selectedCatalogItem, selectedSupplier]);

  useEffect(() => {
    if (!selectedCatalogItem) return;
    if (matchedSupplierTariff) {
      setLinePurchasePrice(String(matchedSupplierTariff.purchasePrice));
    } else {
      // Fallback estimate (~70% of selling price) editable by user
      const fallback = Math.max(
        100,
        Math.round((selectedCatalogItem.defaultUnitPrice * 0.7) / 50) * 50
      );
      setLinePurchasePrice(String(fallback));
    }
  }, [selectedCatalogItem?.id, selectedSupplier?.id, matchedSupplierTariff]);

  const matchingCatalogItems = useMemo(() => {
    const q = medSearch.trim().toLowerCase();
    if (!q) return medicationCatalog;
    return medicationCatalog.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dci.toLowerCase().includes(q) ||
        c.codeCip.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
    );
  }, [medicationCatalog, medSearch]);

  const handleSelectCatalogItem = (item: MedicationCatalogItem) => {
    setSelectedCatalogId(item.id);
    setMedSearch(`${item.name} (${item.dci})`);
    setMedDropdownOpen(false);
    setLineError(null);
    if (!lineBatchNumber.trim()) {
      const code = item.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
      setLineBatchNumber(`LOT-${code || 'MED'}-${String(Date.now()).slice(-4)}`);
    }
    const tariff = (item.suppliers || []).find(
      (s) => s.supplierId === (selectedSupplier?.id || '')
    );
    if (tariff) {
      setLinePurchasePrice(String(tariff.purchasePrice));
    } else {
      const est = Math.max(
        100,
        Math.round((item.defaultUnitPrice * 0.7) / 50) * 50
      );
      setLinePurchasePrice(String(est));
    }
  };

  const handleAddLine = () => {
    setLineError(null);
    const catalogItem =
      selectedCatalogItem ||
      (medSearch.trim() ? matchingCatalogItems[0] : null);

    if (!catalogItem) {
      setLineError('Veuillez sélectionner un médicament du référentiel.');
      suppressNextMedFocusRef.current = false;
      medInputRef.current?.focus();
      return;
    }

    const qty = parseInt(lineQuantity, 10);
    if (!qty || Number.isNaN(qty) || qty <= 0) {
      setLineError('Veuillez saisir une quantité reçue supérieure à 0.');
      return;
    }

    const price = Number(linePurchasePrice);
    if (Number.isNaN(price) || price <= 0) {
      setLineError('Veuillez saisir un prix d’achat unitaire valide.');
      return;
    }

    const batch =
      lineBatchNumber.trim() ||
      `LOT-${catalogItem.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()}-${String(Date.now()).slice(-4)}`;

    if (!lineExpiryDate) {
      setLineError('Veuillez renseigner la date de péremption du lot.');
      return;
    }

    const targetLoc =
      lineStorageLocation ||
      defaultStorageLocation ||
      visibleStorageLocations[0]?.name ||
      'Pharmacie Centrale · Dispensaire';

    const newItem: GoodsReceiptItem = {
      catalogId: catalogItem.id,
      codeCip: catalogItem.codeCip,
      medicationName: catalogItem.name,
      dci: catalogItem.dci,
      batchNumber: batch,
      expiryDate: lineExpiryDate,
      storageLocation: targetLoc,
      quantityReceived: qty,
      purchasePrice: price,
      lineTotal: qty * price,
    };

    setDraftItems((prev) => [...prev, newItem]);

    // Clear line fields and refocus medication input
    setSelectedCatalogId('');
    setMedSearch('');
    setLineBatchNumber('');
    setLineQuantity('20');
    setLinePurchasePrice('');
    setMedDropdownOpen(false);
    suppressNextMedFocusRef.current = true;
    setTimeout(() => {
      medInputRef.current?.focus();
    }, 0);
  };

  const handleRemoveDraftLine = (index: number) => {
    setDraftItems((prev) => prev.filter((_, i) => i !== index));
  };

  const draftTotalAmount = draftItems.reduce(
    (sum, item) => sum + item.lineTotal,
    0
  );
  const draftTotalUnits = draftItems.reduce(
    (sum, item) => sum + item.quantityReceived,
    0
  );

  const handleValidateGoodsReceipt = () => {
    if (!selectedSupplier || draftItems.length === 0) return;

    const nextSeq = 413 + goodsReceipts.length;
    const nowTime = new Date().toISOString().slice(11, 16);
    const receiptId = `BR-2026-0${nextSeq}`;
    const blRef =
      deliveryNoteRef.trim() || `BL-${selectedSupplier.id}-${nextSeq}`;

    const distinctLocs = Array.from(
      new Set(draftItems.map((i) => i.storageLocation))
    );
    const mainLocationLabel =
      distinctLocs.length === 1
        ? distinctLocs[0]
        : `Multi-dépôts (${distinctLocs.length} lieux)`;

    const newReceipt: GoodsReceipt = {
      id: receiptId,
      receiptDate: `${receiptDateInput} ${nowTime}`,
      supplierId: selectedSupplier.id,
      supplierName: selectedSupplier.name,
      deliveryNoteRef: blRef,
      storageLocation: mainLocationLabel,
      receivedBy: `${activeUser.fullName} (${activeUser.counterLabel})`,
      notes: receiptNotes.trim() || undefined,
      items: draftItems,
      totalPurchaseAmount: draftTotalAmount,
      status: 'En attente de validation',
      syncSupplierPrice,
    };

    onCreateGoodsReceipt(newReceipt);

    setDraftItems([]);
    setDeliveryNoteRef('');
    setReceiptNotes('');
    setSelectedReceiptId(newReceipt.id);
    setViewMode('history');
    setReceiptNotice(
      `Bon de réception ${newReceipt.id} enregistré en attente de validation (${draftTotalUnits} unités — Total achat ${formatCFA(
        newReceipt.totalPurchaseAmount
      )}). Aucun stock n’a encore été mouvementé : cliquez sur « Valider & Entrer en stock » pour l’appliquer.`
    );
  };

  const handleCreateSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupName.trim()) return;
    const created: PharmacySupplier = {
      id: `FOUR-0${suppliers.length + 1}`,
      name: newSupName.trim(),
      contactName: newSupContact.trim() || 'Service Commercial',
      phone: newSupPhone.trim() || '+225 27 21 00 00 00',
      email: newSupEmail.trim() || 'contact@fournisseur.ci',
      address: newSupAddress.trim() || 'Abidjan, Côte d’Ivoire',
    };
    onAddSupplier(created);
    setSupplierId(created.id);
    setShowSupplierModal(false);
    setNewSupName('');
    setNewSupContact('');
    setNewSupPhone('');
    setNewSupEmail('');
    setNewSupAddress('');
  };

  const filteredReceipts = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return goodsReceipts.filter((r) => {
      if (
        historySupplierFilter !== 'ALL' &&
        r.supplierId !== historySupplierFilter
      ) {
        return false;
      }
      if (
        historyStatusFilter === 'PENDING' &&
        r.status !== 'En attente de validation'
      ) {
        return false;
      }
      if (
        historyStatusFilter === 'VALIDATED' &&
        r.status !== 'Validé & Entré en stock'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.supplierName.toLowerCase().includes(q) ||
        r.deliveryNoteRef.toLowerCase().includes(q) ||
        r.items.some(
          (it) =>
            it.medicationName.toLowerCase().includes(q) ||
            it.batchNumber.toLowerCase().includes(q)
        )
      );
    });
  }, [goodsReceipts, historySearch, historySupplierFilter, historyStatusFilter]);

  const activeReceipt =
    goodsReceipts.find((r) => r.id === selectedReceiptId) ||
    filteredReceipts[0] ||
    goodsReceipts[0] ||
    null;

  const pendingReceiptsCount = goodsReceipts.filter(
    (r) => r.status === 'En attente de validation'
  ).length;
  const validatedReceipts = goodsReceipts.filter(
    (r) => r.status === 'Validé & Entré en stock'
  );
  const totalUnitsAllReceipts = validatedReceipts.reduce(
    (sum, r) =>
      sum + r.items.reduce((s, it) => s + it.quantityReceived, 0),
    0
  );
  const totalPurchaseAllReceipts = validatedReceipts.reduce(
    (sum, r) => sum + r.totalPurchaseAmount,
    0
  );

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 sm:divide-x divide-slate-200 no-print">
        <div className="px-4 py-3">
          <span className="text-[11px] font-medium text-slate-500">
            Bons validés
          </span>
          <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-900">
            {validatedReceipts.length}
            {pendingReceiptsCount > 0 && (
              <span className="ml-2 text-xs font-sans font-semibold text-amber-700">
                (+{pendingReceiptsCount} en attente)
              </span>
            )}
          </div>
        </div>

        <div className="px-4 py-3">
          <span className="text-[11px] font-medium text-slate-500">
            Unités entrées en stock
          </span>
          <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-teal-800">
            {new Intl.NumberFormat('fr-FR').format(totalUnitsAllReceipts)}
          </div>
        </div>

        <div className="px-4 py-3">
          <span className="text-[11px] font-medium text-slate-500">
            Total achats validés
          </span>
          <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-900">
            {formatCFA(totalPurchaseAllReceipts)}
          </div>
        </div>

        <div className="px-4 py-3">
          <span className="text-[11px] font-medium text-slate-500">
            Fournisseurs
          </span>
          <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-900">
            {suppliers.length}
          </div>
        </div>
      </div>

      {/* Mode Switcher Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setViewMode('new')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'new'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PackagePlus className="w-3.5 h-3.5 text-teal-700" />
            Nouveau Bon de réception
          </button>
          <button
            type="button"
            onClick={() => setViewMode('history')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'history'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-teal-700" />
            Historique & Impression ({goodsReceipts.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('suppliers')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'suppliers'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Truck className="w-3.5 h-3.5 text-teal-700" />
            Fournisseurs & Tarifs ({suppliers.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowSupplierModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-teal-700" />
          Nouveau fournisseur
        </button>
      </div>

      {receiptNotice && (
        <div className="px-4 py-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-3 text-xs text-teal-950 no-print">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="font-medium">{receiptNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setReceiptNotice(null)}
            className="text-teal-800 hover:text-teal-950 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      {/* ========================================================================
          MODE 1 : SAISIE D'UN NOUVEAU BON DE RÉCEPTION
          ======================================================================== */}
      {viewMode === 'new' && (
        <div className="space-y-6 no-print">
          {/* Informations de livraison */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">
                1. Livraison fournisseur
              </h2>
              {selectedSupplier && (
                <div className="text-xs text-slate-600">
                  Contact : <strong className="text-slate-900">{selectedSupplier.contactName}</strong> ·{' '}
                  <span className="font-mono">{selectedSupplier.phone}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Fournisseur / Grossiste *
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {suppliers.map((sup) => (
                    <option key={sup.id} value={sup.id}>
                      {sup.name} ({sup.id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  N° BL / Facture fournisseur
                </label>
                <input
                  type="text"
                  value={deliveryNoteRef}
                  onChange={(e) => setDeliveryNoteRef(e.target.value)}
                  placeholder="Ex: BL-DPCI-2026-9120"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Date de réception *
                </label>
                <input
                  type="date"
                  value={receiptDateInput}
                  onChange={(e) => setReceiptDateInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Lieu de stockage de destination par défaut *
                </label>
                <select
                  value={defaultStorageLocation}
                  onChange={(e) => {
                    setDefaultStorageLocation(e.target.value);
                    setLineStorageLocation(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {visibleStorageLocations.map((loc) => (
                    <option key={loc.id} value={loc.name}>
                      {loc.name} ({loc.type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Observations / Contrôle à réception
                </label>
                <input
                  type="text"
                  value={receiptNotes}
                  onChange={(e) => setReceiptNotes(e.target.value)}
                  placeholder="Ex: Colis complets, chaîne du froid respectée..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>

          {/* Ajout des lignes de médicaments */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="pb-3 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">
                2. Médicaments réceptionnés
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
              {/* Combobox Médicament */}
              <div className="lg:col-span-4 relative" ref={medBoxRef}>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Médicament du référentiel *
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    ref={medInputRef}
                    type="text"
                    value={medSearch}
                    onFocus={() => {
                      if (suppressNextMedFocusRef.current) {
                        suppressNextMedFocusRef.current = false;
                        return;
                      }
                      setMedDropdownOpen(true);
                    }}
                    onChange={(e) => {
                      setMedSearch(e.target.value);
                      setSelectedCatalogId('');
                      setMedDropdownOpen(true);
                    }}
                    placeholder="Rechercher nom, DCI ou CIP..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                {medDropdownOpen && (
                  <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
                    {matchingCatalogItems.length === 0 ? (
                      <div className="px-3 py-2.5 text-xs text-slate-500">
                        Aucun médicament trouvé dans le référentiel.
                      </div>
                    ) : (
                      matchingCatalogItems.map((cat) => {
                        const supPrice = (cat.suppliers || []).find(
                          (s) => s.supplierId === selectedSupplier?.id
                        );
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleSelectCatalogItem(cat);
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-teal-50/70 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-900 truncate">
                                {cat.name}
                              </span>
                              <span className="text-[11px] font-mono tabular-nums font-semibold text-teal-800 whitespace-nowrap shrink-0">
                                {supPrice
                                  ? `Achat ${formatCFA(supPrice.purchasePrice)}`
                                  : `Cession ${formatCFA(cat.defaultUnitPrice)}`}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {cat.dci} · {cat.codeCip}
                              {(cat.suppliers?.length || 0) > 0 &&
                                ` · ${cat.suppliers?.length} fournisseur(s)`}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  N° de Lot *
                </label>
                <input
                  type="text"
                  value={lineBatchNumber}
                  onChange={(e) => setLineBatchNumber(e.target.value)}
                  placeholder="LOT-2026-..."
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Péremption *
                </label>
                <input
                  type="date"
                  value={lineExpiryDate}
                  onChange={(e) => setLineExpiryDate(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Prix d’achat (FCFA) *
                </label>
                <input
                  type="number"
                  min={1}
                  step={50}
                  value={linePurchasePrice}
                  onChange={(e) => setLinePurchasePrice(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Quantité reçue *
                </label>
                <input
                  type="number"
                  min={1}
                  value={lineQuantity}
                  onChange={(e) => setLineQuantity(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* Comparatif multi-fournisseurs instantané + choix du dépôt ligne */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center pt-1">
              <div className="lg:col-span-4">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Lieu de stockage de ce lot
                </label>
                <select
                  value={lineStorageLocation}
                  onChange={(e) => setLineStorageLocation(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  {visibleStorageLocations.map((loc) => (
                    <option key={loc.id} value={loc.name}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-6 text-xs">
                {selectedCatalogItem ? (
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-700">
                      <span className="font-semibold text-slate-900">
                        {selectedSupplier?.name} :
                      </span>
                      {matchedSupplierTariff ? (
                        <span className="font-mono font-bold text-teal-800 tabular-nums">
                          {formatCFA(matchedSupplierTariff.purchasePrice)}
                          {matchedSupplierTariff.supplierRef &&
                            ` (Réf. ${matchedSupplierTariff.supplierRef})`}
                        </span>
                      ) : (
                        <span className="text-amber-800 font-medium">
                          Nouveau fournisseur pour ce médicament (saisissez le prix d’achat)
                        </span>
                      )}
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600 font-mono tabular-nums">
                        Prix vente : {formatCFA(selectedCatalogItem.defaultUnitPrice)}
                      </span>
                    </div>
                    {otherSupplierTariffs.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        Autres fournisseurs :{' '}
                        {otherSupplierTariffs.map((s, idx) => (
                          <span key={s.supplierId}>
                            {idx > 0 && ' · '}
                            <span className="text-slate-700 font-medium">
                              {s.supplierName}
                            </span>{' '}
                            <span className="font-mono tabular-nums">
                              {formatCFA(s.purchasePrice)}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-slate-500">
                    Sélectionnez un médicament pour afficher automatiquement le comparatif des prix d’achat entre fournisseurs.
                  </p>
                )}
              </div>

              <div className="lg:col-span-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter au bon
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={syncSupplierPrice}
                onChange={(e) => setSyncSupplierPrice(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>
                Enregistrer / actualiser automatiquement le prix d’achat de chaque ligne sur la fiche du médicament pour ce fournisseur
              </span>
            </label>

            {lineError && (
              <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium">
                {lineError}
              </div>
            )}

            {/* Lignes en cours du bon de réception */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                      <th className="py-2.5 px-3">Médicament & DCI</th>
                      <th className="py-2.5 px-3">N° Lot & Péremption</th>
                      <th className="py-2.5 px-3">Lieu de stockage</th>
                      <th className="py-2.5 px-3 text-right">Qté reçue</th>
                      <th className="py-2.5 px-3 text-right">P.U. Achat</th>
                      <th className="py-2.5 px-3 text-right">Montant Achat</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {draftItems.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-8 text-center text-xs text-slate-500"
                        >
                          Aucune ligne ajoutée à ce bon de réception. Sélectionnez un médicament ci-dessus puis cliquez sur « Ajouter au bon ».
                        </td>
                      </tr>
                    ) : (
                      draftItems.map((item, idx) => (
                        <tr
                          key={`${item.catalogId}-${item.batchNumber}-${idx}`}
                          className="hover:bg-slate-50/70"
                        >
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">
                              {item.medicationName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {item.dci} · CIP {item.codeCip}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums">
                            <div className="font-semibold text-slate-800">
                              {item.batchNumber}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Exp. {item.expiryDate}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {item.storageLocation}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                            {item.quantityReceived} u.
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {formatCFA(item.purchasePrice)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                            {formatCFA(item.lineTotal)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveDraftLine(idx)}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                              title="Retirer cette ligne"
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

              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <span className="text-slate-600">
                    Lignes : <strong className="font-mono text-slate-900">{draftItems.length}</strong>
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-600">
                    Total unités :{' '}
                    <strong className="font-mono tabular-nums text-slate-900">
                      {draftTotalUnits} u.
                    </strong>
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-700">
                    Montant Total Achat :{' '}
                    <strong className="font-mono text-sm font-bold tabular-nums text-teal-800">
                      {formatCFA(draftTotalAmount)}
                    </strong>
                  </span>
                </div>

                <button
                  type="button"
                  disabled={draftItems.length === 0 || !selectedSupplier}
                  onClick={handleValidateGoodsReceipt}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  Enregistrer le Bon (En attente de validation)
                </button>
                <p className="text-[11px] text-slate-500 text-center">
                  Le stock ne sera mouvementé qu’après validation explicite du bon dans l’historique.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODE 2 : HISTORIQUE DES BONS DE RÉCEPTION & APERÇU IMPRIMABLE
          ======================================================================== */}
      {viewMode === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Liste des bons */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Bons de réception ({filteredReceipts.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setViewMode('new')}
                  className="text-xs font-semibold text-teal-700 hover:underline whitespace-nowrap cursor-pointer"
                >
                  + Nouveau bon
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="N° BR, BL, lot, produit..."
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <select
                  value={historySupplierFilter}
                  onChange={(e) => setHistorySupplierFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  <option value="ALL">Tous les fournisseurs</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'ALL', label: `Tous (${goodsReceipts.length})` },
                    { id: 'PENDING', label: `En attente (${pendingReceiptsCount})` },
                    { id: 'VALIDATED', label: `Validés (${validatedReceipts.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHistoryStatusFilter(tab.id)}
                    className={`flex-1 py-1 px-2 text-[11px] font-medium rounded-md cursor-pointer transition-colors ${
                      historyStatusFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-200 max-h-[600px] overflow-y-auto">
              {filteredReceipts.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Aucun bon de réception ne correspond à votre filtre.
                </div>
              ) : (
                filteredReceipts.map((rec) => {
                  const isSelected = activeReceipt?.id === rec.id;
                  const units = rec.items.reduce(
                    (s, it) => s + it.quantityReceived,
                    0
                  );
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedReceiptId(rec.id)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-slate-900">
                              {rec.id}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {rec.receiptDate}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-teal-900 mt-1 truncate">
                            {rec.supplierName}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                            BL : {rec.deliveryNoteRef} · {rec.items.length}{' '}
                            réf. ({units} u.)
                          </p>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="text-xs font-bold text-slate-900">
                            {formatCFA(rec.totalPurchaseAmount)}
                          </div>
                          {rec.status === 'En attente de validation' ? (
                            <div className="inline-flex items-center gap-1 text-[11px] font-sans font-semibold text-amber-700 mt-0.5">
                              <Clock className="w-3 h-3" />
                              En attente
                            </div>
                          ) : (
                            <div className="text-[11px] font-sans font-semibold text-emerald-700 mt-0.5">
                              Validé · Entré en stock
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Aperçu officiel imprimable du Bon de réception */}
          <div className="lg:col-span-7">
            {activeReceipt ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 printable-area">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 no-print">
                  <span className="text-xs font-semibold text-slate-700">
                    Aperçu Officiel du Bon de Réception
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeReceipt.status === 'En attente de validation' && (
                      <>
                        {confirmValidateId === activeReceipt.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onValidateGoodsReceipt(
                                  activeReceipt.id,
                                  `${activeUser.fullName} (${activeUser.counterLabel})`
                                );
                                setConfirmValidateId(null);
                                setReceiptNotice(
                                  `Bon de réception ${activeReceipt.id} validé : les lots ont été ajoutés au stock et figurent désormais dans le Journal des mouvements.`
                                );
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Confirmer l’entrée en stock
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmValidateId(null)}
                              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(null);
                              setConfirmValidateId(activeReceipt.id);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            Valider & Entrer en stock
                          </button>
                        )}

                        {confirmDeleteId === activeReceipt.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const delId = activeReceipt.id;
                                onDeleteGoodsReceipt(delId);
                                setConfirmDeleteId(null);
                                setSelectedReceiptId('');
                                setReceiptNotice(
                                  `Bon de réception en attente ${delId} supprimé (aucun mouvement de stock effectué).`
                                );
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
                            >
                              Supprimer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                            >
                              Non
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmValidateId(null);
                              setConfirmDeleteId(activeReceipt.id);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="Supprimer ce brouillon en attente"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Supprimer
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        exportGoodsReceiptPdf(
                          activeReceipt,
                          documentHeaderConfig
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      Imprimer (PDF)
                    </button>
                  </div>
                </div>

                {activeReceipt.status === 'En attente de validation' && (
                  <div className="px-4 py-2.5 bg-amber-50 border border-amber-300 rounded-lg text-xs text-amber-900 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      <strong>Bon en attente de validation :</strong> aucun mouvement de stock ni mise à jour de prix fournisseur n’a été effectué. Cliquez sur <strong>Valider & Entrer en stock</strong> pour intégrer ces lots.
                    </span>
                  </div>
                )}

                <PrintableDocumentHeader
                  config={documentHeaderConfig}
                  serviceSubtitle="Pharmacie Hospitalière — Service Approvisionnement & Réception Stocks"
                  documentTitle={`BON DE RÉCEPTION N° ${activeReceipt.id}`}
                  documentDateLabel={`Date : ${activeReceipt.receiptDate}`}
                  documentExtraLine={
                    <span>Réf. BL Fournisseur : {activeReceipt.deliveryNoteRef}</span>
                  }
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Fournisseur
                    </span>
                    <p className="font-bold text-slate-900">
                      {activeReceipt.supplierName}
                    </p>
                    <p className="text-slate-600 font-mono text-[11px]">
                      Code : {activeReceipt.supplierId} · BL :{' '}
                      {activeReceipt.deliveryNoteRef}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Destination & Réceptionnaire
                    </span>
                    <p className="font-semibold text-slate-900">
                      {activeReceipt.storageLocation}
                    </p>
                    <p className="text-slate-600 text-[11px]">
                      Reçu par : {activeReceipt.receivedBy}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                        <th className="py-2.5 px-3">Désignation & CIP</th>
                        <th className="py-2.5 px-3">Lot & Péremption</th>
                        <th className="py-2.5 px-3">Dépôt</th>
                        <th className="py-2.5 px-3 text-right">Qté</th>
                        <th className="py-2.5 px-3 text-right">P.U. Achat</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activeReceipt.items.map((item, idx) => (
                        <tr key={`${item.catalogId}-${idx}`}>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">
                              {item.medicationName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {item.dci} · {item.codeCip}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums">
                            <div className="text-slate-900 font-medium">
                              {item.batchNumber}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Exp. {item.expiryDate}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-slate-700">
                            {item.storageLocation}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                            {item.quantityReceived}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatCFA(item.purchasePrice)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                            {formatCFA(item.lineTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-slate-300 bg-slate-50">
                        <td
                          colSpan={3}
                          className="py-3 px-3 text-xs font-bold text-slate-900"
                        >
                          TOTAL BON DE RÉCEPTION
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                          {activeReceipt.items.reduce(
                            (s, it) => s + it.quantityReceived,
                            0
                          )}{' '}
                          u.
                        </td>
                        <td />
                        <td className="py-3 px-3 text-right font-mono text-sm font-bold tabular-nums text-teal-800">
                          {formatCFA(activeReceipt.totalPurchaseAmount)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {activeReceipt.notes && (
                  <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <span className="font-semibold text-slate-800">
                      Observations :{' '}
                    </span>
                    {activeReceipt.notes}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-6 pt-4 text-xs">
                  <div className="border-t border-slate-300 pt-2">
                    <p className="font-semibold text-slate-800">
                      Visa Réceptionnaire Pharmacie
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {activeReceipt.receivedBy}
                    </p>
                    <div className="h-10" />
                  </div>
                  <div className="border-t border-slate-300 pt-2">
                    <p className="font-semibold text-slate-800">
                      Visa Pharmacien Responsable / Direction
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Statut : {activeReceipt.status}
                      {activeReceipt.validatedAt
                        ? ` · Le ${activeReceipt.validatedAt}`
                        : ''}
                    </p>
                    {activeReceipt.validatedBy && (
                      <p className="text-[10px] text-slate-500">
                        Par : {activeReceipt.validatedBy}
                      </p>
                    )}
                    <div className="h-10" />
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                Sélectionnez un bon de réception pour consulter son détail et l’imprimer.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================
          MODE 3 : RÉPERTOIRE FOURNISSEURS & GRILLE DES PRIX D'ACHAT
          ======================================================================== */}
      {viewMode === 'suppliers' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 no-print">
          {suppliers.map((sup) => {
            const suppliedMeds = medicationCatalog
              .map((cat) => {
                const entry = (cat.suppliers || []).find(
                  (s) => s.supplierId === sup.id
                );
                if (!entry) return null;
                const minPrice = Math.min(
                  ...(cat.suppliers || []).map((s) => s.purchasePrice)
                );
                return {
                  cat,
                  entry,
                  isBestPrice: entry.purchasePrice === minPrice,
                };
              })
              .filter(Boolean) as {
              cat: MedicationCatalogItem;
              entry: NonNullable<MedicationCatalogItem['suppliers']>[number];
              isBestPrice: boolean;
            }[];

            const receiptCount = goodsReceipts.filter(
              (r) => r.supplierId === sup.id
            ).length;

            return (
              <div
                key={sup.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="p-4 border-b border-slate-200 flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Building2 className="w-3.5 h-3.5 text-teal-700" />
                      <span className="font-mono font-semibold text-teal-800">
                        {sup.id}
                      </span>
                      <span>·</span>
                      <span>{receiptCount} bon(s) de réception</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-1">
                      {sup.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {sup.contactName} · {sup.phone} · {sup.email}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {sup.address}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSupplierId(sup.id);
                      setViewMode('new');
                    }}
                    className="px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Réceptionner
                  </button>
                </div>

                <div className="p-4 flex-1">
                  <p className="text-[11px] font-semibold text-slate-600 mb-2">
                    Médicaments & Prix d’achat négociés ({suppliedMeds.length})
                  </p>
                  {suppliedMeds.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Aucun médicament encore rattaché à ce fournisseur.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {suppliedMeds.map(({ cat, entry, isBestPrice }) => {
                        const margin =
                          cat.defaultUnitPrice - entry.purchasePrice;
                        return (
                          <div
                            key={cat.id}
                            className="py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-900 block truncate">
                                {cat.name}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {entry.supplierRef
                                  ? `Réf. ${entry.supplierRef}`
                                  : cat.codeCip}
                                {entry.leadTimeDays
                                  ? ` · Délai ${entry.leadTimeDays}j`
                                  : ''}
                              </span>
                            </div>
                            <div className="text-right font-mono tabular-nums shrink-0">
                              <div className="font-bold text-slate-900">
                                {formatCFA(entry.purchasePrice)}
                                {isBestPrice && (
                                  <span className="ml-1.5 font-sans text-[10px] font-semibold text-emerald-700">
                                    Meilleur prix
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Vente {formatCFA(cat.defaultUnitPrice)} (Marge +
                                {formatCFA(margin)})
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal : Créer un nouveau fournisseur */}
      {showSupplierModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">
                Ajouter un Fournisseur Pharmacie
              </h2>
              <button
                type="button"
                onClick={() => setShowSupplierModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSupplier} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Raison sociale / Nom du fournisseur *
                </label>
                <input
                  type="text"
                  required
                  value={newSupName}
                  onChange={(e) => setNewSupName(e.target.value)}
                  placeholder="Ex: UBIPHARM Côte d’Ivoire"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Interlocuteur commercial
                  </label>
                  <input
                    type="text"
                    value={newSupContact}
                    onChange={(e) => setNewSupContact(e.target.value)}
                    placeholder="Ex: Koné Marc"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Téléphone
                  </label>
                  <input
                    type="text"
                    value={newSupPhone}
                    onChange={(e) => setNewSupPhone(e.target.value)}
                    placeholder="+225 27 21 ..."
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email commandes
                </label>
                <input
                  type="email"
                  value={newSupEmail}
                  onChange={(e) => setNewSupEmail(e.target.value)}
                  placeholder="commandes@fournisseur.ci"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Adresse
                </label>
                <input
                  type="text"
                  value={newSupAddress}
                  onChange={(e) => setNewSupAddress(e.target.value)}
                  placeholder="Zone industrielle, Abidjan"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowSupplierModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Enregistrer le fournisseur
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
