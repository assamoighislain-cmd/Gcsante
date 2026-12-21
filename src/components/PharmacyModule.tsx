import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  Banknote,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FilePlus,
  FileSpreadsheet,
  FileText,
  Layers,
  MapPin,
  PackagePlus,
  Pencil,
  Pill,
  Plus,
  Printer,
  Receipt as ReceiptIcon,
  Save,
  ScanBarcode,
  Search,
  SlidersHorizontal,
  Stethoscope,
  Tag,
  Trash2,
  UserCheck,
  Warehouse,
  X,
} from 'lucide-react';
import {
  ActiveUserProfile,
  DispensationItem,
  DispensationRecord,
  DocumentHeaderConfig,
  GoodsReceipt,
  ManualStockMovement,
  MedicationBatch,
  MedicationCatalogItem,
  MedicationCategory,
  MedicationPriceTier,
  MedicationSupplierPrice,
  MonthlyStockClosing,
  Patient,
  PharmacyInvoice,
  PharmacyReceipt,
  PharmacySubTab,
  PharmacySupplier,
  Practitioner,
  StockInventory,
  StockTransfer,
  StorageLocation,
} from '../types/gcsante';
import {
  formatCFA,
  formatMonthKeyLabel,
  getPatientBarcode,
} from '../data/initialData';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';
import {
  PharmacyGoodsReceiptView,
  SupplierPriceSyncPayload,
} from './PharmacyGoodsReceiptView';
import { PharmacyStockTransferView } from './PharmacyStockTransferView';
import { PharmacyInventoryView } from './PharmacyInventoryView';
import { PharmacyMonthlyClosingView } from './PharmacyMonthlyClosingView';
import { PharmacyMovementJournalView } from './PharmacyMovementJournalView';
import { PharmacySalesSummaryView } from './PharmacySalesSummaryView';
import { PharmacyStockExcelImportModal } from './PharmacyStockExcelImportModal';
import { PharmacyPatientBarcodeModal } from './PharmacyPatientBarcodeModal';
import { PharmacyPriceTypesView } from './PharmacyPriceTypesView';
import { StockExcelImportPayload } from '../utils/pharmacyExcelImport';

interface PharmacyModuleProps {
  activeSubTab: PharmacySubTab;
  onChangeSubTab: (sub: PharmacySubTab) => void;
  activeUser: ActiveUserProfile;
  isAdmin: boolean;
  pharmacyBillingUsers: ActiveUserProfile[];
  onUpdateUserStorageLocations: (userId: string, locationIds: string[]) => void;
  documentHeaderConfig: DocumentHeaderConfig;
  medications: MedicationBatch[];
  medicationCatalog: MedicationCatalogItem[];
  storageLocations: StorageLocation[];
  pharmacySuppliers: PharmacySupplier[];
  goodsReceipts: GoodsReceipt[];
  stockTransfers: StockTransfer[];
  stockInventories: StockInventory[];
  monthlyStockClosings: MonthlyStockClosing[];
  manualStockMovements: ManualStockMovement[];
  pharmacyInvoices: PharmacyInvoice[];
  pharmacyReceipts: PharmacyReceipt[];
  dispensations: DispensationRecord[];
  patients: Patient[];
  practitioners: Practitioner[];
  onSaveDraftPharmacyInvoice: (invoice: PharmacyInvoice) => void;
  onEmitPharmacyInvoice: (invoice: PharmacyInvoice) => void;
  onValidatePharmacyInvoice: (invoiceId: string, validatedBy: string) => void;
  onDeletePharmacyInvoice: (invoiceId: string) => void;
  onCancelPharmacyInvoice: (
    invoiceId: string,
    cancelledBy: string,
    reason: string
  ) => void;
  onSettlePharmacyInvoice: (
    invoiceId: string,
    receipt: PharmacyReceipt,
    dispensation: DispensationRecord
  ) => void;
  onRestockMedication: (medicationId: string, addedQty: number) => void;
  onAddMedicationBatch: (batch: MedicationBatch) => void;
  onCreateCatalogMedication: (
    catalogItem: MedicationCatalogItem,
    initialBatches: MedicationBatch[]
  ) => void;
  onUpdateCatalogMedication: (
    updatedCatalogItem: MedicationCatalogItem,
    updatedBatches: MedicationBatch[]
  ) => void;
  onAddStorageLocation: (location: StorageLocation) => void;
  onAddPharmacySupplier: (supplier: PharmacySupplier) => void;
  onCreateGoodsReceipt: (
    receipt: GoodsReceipt,
    createdBatches: MedicationBatch[],
    supplierPriceUpdates: SupplierPriceSyncPayload[]
  ) => void;
  onCreateStockTransfer: (transfer: StockTransfer) => void;
  onCreateStockInventory: (inventory: StockInventory) => void;
  onCloseMonthlyStock: (closing: MonthlyStockClosing) => void;
  onImportStockExcel: (payload: StockExcelImportPayload) => void;
}

export const PharmacyModule: React.FC<PharmacyModuleProps> = ({
  activeSubTab,
  onChangeSubTab,
  activeUser,
  isAdmin,
  pharmacyBillingUsers,
  onUpdateUserStorageLocations,
  documentHeaderConfig,
  medications,
  medicationCatalog,
  storageLocations,
  pharmacySuppliers,
  goodsReceipts,
  stockTransfers,
  stockInventories,
  monthlyStockClosings,
  manualStockMovements,
  pharmacyInvoices,
  pharmacyReceipts,
  dispensations,
  patients,
  practitioners,
  onSaveDraftPharmacyInvoice,
  onEmitPharmacyInvoice,
  onValidatePharmacyInvoice,
  onDeletePharmacyInvoice,
  onCancelPharmacyInvoice,
  onSettlePharmacyInvoice,
  onRestockMedication,
  onAddMedicationBatch,
  onCreateCatalogMedication,
  onUpdateCatalogMedication,
  onAddStorageLocation,
  onAddPharmacySupplier,
  onCreateGoodsReceipt,
  onCreateStockTransfer,
  onCreateStockInventory,
  onCloseMonthlyStock,
  onImportStockExcel,
}) => {
  const activePractitioners = practitioners.filter((p) => p.active !== false);
  const referenceDate = new Date('2026-11-03T00:00:00');
  const getDaysUntilExpiry = (expiryDateStr: string) => {
    const exp = new Date(expiryDateStr);
    return Math.ceil(
      (exp.getTime() - referenceDate.getTime()) / (1000 * 60 * 60 * 24)
    );
  };

  // Storage location scoping for Pharmacy Facturation users (1 or multiple locations)
  const isScopedFacturationUser =
    activeUser.pole === 'pharmacie' && activeUser.service === 'facturation';

  const allowedLocationIdList = activeUser.allowedStorageLocationIds || [];
  const allowedLocationKey = allowedLocationIdList.join(',');

  const scopedStorageLocations =
    isScopedFacturationUser && allowedLocationIdList.length > 0
      ? storageLocations.filter((loc) => allowedLocationIdList.includes(loc.id))
      : storageLocations;

  const visibleStorageLocations =
    scopedStorageLocations.length > 0
      ? scopedStorageLocations
      : storageLocations;

  const visibleStorageLocationNames = new Set(
    visibleStorageLocations.map((loc) => loc.name)
  );

  const visibleMedications = isScopedFacturationUser
    ? medications.filter((m) =>
        visibleStorageLocationNames.has(m.storageLocation)
      )
    : medications;

  // Latest monthly closing -> carries previous month's final stock as current month's initial stock
  const latestMonthlyClosing =
    [...monthlyStockClosings].sort((a, b) =>
      b.monthKey.localeCompare(a.monthKey)
    )[0] || null;
  const activeStockMonthKey = latestMonthlyClosing
    ? latestMonthlyClosing.nextMonthKey
    : '2026-11';
  const activeStockMonthLabel = formatMonthKeyLabel(activeStockMonthKey);
  const initialStockByMedId = new Map<string, number>(
    (latestMonthlyClosing?.items || []).map((item) => [
      item.medicationId,
      item.finalStock,
    ])
  );
  const canAccessMonthlyClosing =
    activeUser.userRole === 'admin' ||
    activeUser.userRole === 'gerant' ||
    activeUser.userRole === 'pgp' ||
    activeUser.service === 'stock';

  // Valid (non-expired, >0 stock) batches within the user's authorized storage locations
  const validDispensableMeds = visibleMedications.filter(
    (m) => getDaysUntilExpiry(m.expiryDate) >= 0 && m.stockQuantity > 0
  );

  const canCancelValidatedInvoice =
    activeUser.userRole === 'pharmacie' ||
    activeUser.userRole === 'pgp' ||
    activeUser.userRole === 'admin';

  // ============================================================================
  // SOUS-MENU 1 : FACTURATION (Journal des Factures & Nouvelle Facture)
  // ============================================================================
  const [facturationViewMode, setFacturationViewMode] = useState<
    'journal' | 'nouveau'
  >('journal');
  const [editingDraftInvoiceId, setEditingDraftInvoiceId] = useState<
    string | null
  >(null);
  const [invoiceJournalSearch, setInvoiceJournalSearch] = useState<string>('');
  const [invoiceJournalStatusFilter, setInvoiceJournalStatusFilter] = useState<
    'ALL' | 'DRAFT' | 'PENDING' | 'PAID' | 'CANCELLED'
  >('ALL');
  const [invoiceJournalDateFrom, setInvoiceJournalDateFrom] =
    useState<string>('');
  const [invoiceJournalDateTo, setInvoiceJournalDateTo] = useState<string>('');
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(
    null
  );
  const [deleteTargetInvoice, setDeleteTargetInvoice] =
    useState<PharmacyInvoice | null>(null);
  const [cancelTargetInvoice, setCancelTargetInvoice] =
    useState<PharmacyInvoice | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState<string>('');

  useEffect(() => {
    if (activeSubTab === 'facturation') {
      setFacturationViewMode('journal');
    }
  }, [activeSubTab]);

  const [billPatientId, setBillPatientId] = useState<string>(
    patients[0]?.id || ''
  );
  const [patientSearchInput, setPatientSearchInput] = useState<string>(
    patients[0] ? `${patients[0].fullName} (${patients[0].id})` : ''
  );
  const [patientDropdownOpen, setPatientDropdownOpen] = useState<boolean>(false);
  const [showPatientBarcodeModal, setShowPatientBarcodeModal] =
    useState<boolean>(false);
  const [barcodeModalTarget, setBarcodeModalTarget] = useState<
    'facturation' | 'caisse' | 'journal'
  >('facturation');
  const [patientScanFeedback, setPatientScanFeedback] = useState<string | null>(
    null
  );
  const [cashierScanNotice, setCashierScanNotice] = useState<string | null>(
    null
  );

  const [billPrescriber, setBillPrescriber] = useState<string>(
    () => activePractitioners[0]?.name || practitioners[0]?.name || ''
  );
  const [prescriberSearchInput, setPrescriberSearchInput] = useState<string>(
    () => {
      const first = activePractitioners[0] || practitioners[0];
      return first ? `${first.name} — ${first.specialty}` : '';
    }
  );
  const [prescriberDropdownOpen, setPrescriberDropdownOpen] =
    useState<boolean>(false);

  const [billingLocationFilter, setBillingLocationFilter] = useState<string>(
    visibleStorageLocations.length === 1
      ? visibleStorageLocations[0].name
      : 'ALL'
  );

  const [selectedMedId, setSelectedMedId] = useState<string>('');
  const [selectedPriceTierId, setSelectedPriceTierId] = useState<string>('');
  const [medSearchInput, setMedSearchInput] = useState<string>('');
  const [medDropdownOpen, setMedDropdownOpen] = useState<boolean>(false);

  const billingAgent = `${activeUser.fullName} (${activeUser.counterLabel})`;
  const [medQuantityInput, setMedQuantityInput] = useState<string>('1');
  const [medPosology, setMedPosology] = useState<string>('');
  const [multiStockFeedback, setMultiStockFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [showStorageAccessModal, setShowStorageAccessModal] =
    useState<boolean>(false);

  const PRICE_TYPE_SUGGESTIONS = [
    'Prix Public',
    'Assuré / Tiers Payant',
    'Mutualiste',
    'Tarif Urgences',
    'Tarif Social / Subventionné',
    'Cession Service / Gros',
  ];

  const findCatalogForBatch = (
    batch: MedicationBatch
  ): MedicationCatalogItem | undefined =>
    medicationCatalog.find(
      (c) =>
        (batch.catalogId && c.id === batch.catalogId) ||
        (batch.codeCip && c.codeCip === batch.codeCip) ||
        c.name.toLowerCase() === (batch.name || '').toLowerCase()
    );

  const getCatalogPriceTiers = (
    cat?: MedicationCatalogItem | null,
    fallbackUnitPrice = 0
  ): MedicationPriceTier[] => {
    const raw = cat?.priceTiers;
    if (Array.isArray(raw) && raw.length > 0) {
      const valid = raw
        .filter((t) => t && t.label.trim().length > 0 && Number(t.unitPrice) >= 0)
        .map((t, idx) => ({
          id: t.id || `PT-${idx + 1}`,
          label: t.label.trim(),
          unitPrice: Number(t.unitPrice) || 0,
          isDefault: Boolean(t.isDefault),
        }));
      if (valid.length > 0) {
        if (!valid.some((t) => t.isDefault)) {
          valid[0].isDefault = true;
        }
        return valid;
      }
    }
    return [
      {
        id: 'default',
        label: 'Prix Public',
        unitPrice: Number(cat?.defaultUnitPrice ?? fallbackUnitPrice) || 0,
        isDefault: true,
      },
    ];
  };

  const normalizePriceTiers = (
    tiers: MedicationPriceTier[],
    fallbackPrice: number
  ): { tiers: MedicationPriceTier[]; defaultUnitPrice: number } => {
    const cleaned = tiers
      .filter((t) => t.label.trim().length > 0 && Number(t.unitPrice) >= 0)
      .map((t, idx) => ({
        id: t.id || `PT-${Date.now()}-${idx + 1}`,
        label: t.label.trim(),
        unitPrice: Math.max(0, Number(t.unitPrice) || 0),
        isDefault: Boolean(t.isDefault),
      }));
    if (cleaned.length === 0) {
      const safeFallback = Math.max(0, Number(fallbackPrice) || 0);
      return {
        tiers: [
          {
            id: `PT-${Date.now()}-1`,
            label: 'Prix Public',
            unitPrice: safeFallback,
            isDefault: true,
          },
        ],
        defaultUnitPrice: safeFallback,
      };
    }
    let foundDefault = false;
    const withSingleDefault = cleaned.map((t) => {
      if (t.isDefault && !foundDefault) {
        foundDefault = true;
        return { ...t, isDefault: true };
      }
      return { ...t, isDefault: false };
    });
    if (!foundDefault) {
      withSingleDefault[0].isDefault = true;
    }
    const defaultTier =
      withSingleDefault.find((t) => t.isDefault) || withSingleDefault[0];
    return {
      tiers: withSingleDefault,
      defaultUnitPrice: defaultTier.unitPrice,
    };
  };

  const resolveBatchPurchaseInfo = (
    batch: MedicationBatch
  ): { purchasePrice: number; supplierName?: string } => {
    if (typeof batch.purchasePrice === 'number' && batch.purchasePrice > 0) {
      return {
        purchasePrice: batch.purchasePrice,
        supplierName: batch.supplierName,
      };
    }
    const cat = medicationCatalog.find(
      (c) =>
        (batch.catalogId && c.id === batch.catalogId) ||
        c.codeCip === batch.codeCip ||
        c.name.toLowerCase() === batch.name.toLowerCase()
    );
    const catSuppliers = cat?.suppliers || [];
    if (catSuppliers.length > 0) {
      const matched =
        (batch.supplierId
          ? catSuppliers.find((s) => s.supplierId === batch.supplierId)
          : undefined) || catSuppliers[0];
      return {
        purchasePrice: matched.purchasePrice,
        supplierName: matched.supplierName,
      };
    }
    return { purchasePrice: 0, supplierName: batch.supplierName };
  };

  const [draftMedItems, setDraftMedItems] = useState<DispensationItem[]>(() => {
    const first = validDispensableMeds[0];
    const second =
      validDispensableMeds.find(
        (m) => first && m.storageLocation !== first.storageLocation
      ) || validDispensableMeds[1];
    const initial: DispensationItem[] = [];
    if (first) {
      const pInfo = resolveBatchPurchaseInfo(first);
      initial.push({
        medicationId: first.id,
        medicationName: first.name,
        batchNumber: first.batchNumber,
        storageLocation: first.storageLocation,
        quantity: 2,
        unitPrice: first.unitPrice,
        purchasePrice: pInfo.purchasePrice,
        supplierName: pInfo.supplierName,
        posology: '1 prise matin et soir pendant 5 jours',
      });
    }
    if (second && second.id !== first?.id) {
      const pInfo = resolveBatchPurchaseInfo(second);
      initial.push({
        medicationId: second.id,
        medicationName: second.name,
        batchNumber: second.batchNumber,
        storageLocation: second.storageLocation,
        quantity: 1,
        unitPrice: second.unitPrice,
        purchasePrice: pInfo.purchasePrice,
        supplierName: pInfo.supplierName,
        posology: '1 flacon en perfusion selon protocole',
      });
    }
    return initial;
  });

  // Click-outside refs for the 3 search-on-type comboboxes
  const patientBoxRef = useRef<HTMLDivElement>(null);
  const prescriberBoxRef = useRef<HTMLDivElement>(null);
  const medBoxRef = useRef<HTMLDivElement>(null);
  const medInputRef = useRef<HTMLInputElement>(null);
  const suppressNextMedFocusRef = useRef<boolean>(false);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        patientBoxRef.current &&
        !patientBoxRef.current.contains(event.target as Node)
      ) {
        setPatientDropdownOpen(false);
      }
      if (
        prescriberBoxRef.current &&
        !prescriberBoxRef.current.contains(event.target as Node)
      ) {
        setPrescriberDropdownOpen(false);
      }
      if (
        medBoxRef.current &&
        !medBoxRef.current.contains(event.target as Node)
      ) {
        setMedDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const matchingPatients = patients.filter((p) => {
    const q = patientSearchInput.trim().toLowerCase();
    if (!q) return true;
    const digits = q.replace(/\D/g, '');
    const barcode = getPatientBarcode(p);
    const shortCode = p.id.split('-').pop()?.toLowerCase() || '';
    return (
      p.fullName.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q) ||
      (shortCode.length > 0 && shortCode.includes(q)) ||
      barcode.toLowerCase().includes(q) ||
      (digits.length >= 3 && barcode.includes(digits)) ||
      p.insuranceNumber.toLowerCase().includes(q) ||
      p.phone.toLowerCase().includes(q) ||
      p.insuranceProvider.toLowerCase().includes(q) ||
      `${p.fullName} (${p.id})`.toLowerCase().includes(q)
    );
  });

  const matchingPrescribers = activePractitioners.filter((prac) => {
    const q = prescriberSearchInput.trim().toLowerCase();
    if (!q) return true;
    return (
      prac.name.toLowerCase().includes(q) ||
      prac.specialty.toLowerCase().includes(q) ||
      prac.department.toLowerCase().includes(q) ||
      `${prac.name} — ${prac.specialty}`.toLowerCase().includes(q)
    );
  });

  const matchingMedications = validDispensableMeds.filter((med) => {
    if (
      billingLocationFilter !== 'ALL' &&
      med.storageLocation !== billingLocationFilter
    ) {
      return false;
    }
    const q = medSearchInput.trim().toLowerCase();
    if (!q) return true;
    const name = (med.name || '').toLowerCase();
    const dci = (med.dci || '').toLowerCase();
    const batch = (med.batchNumber || '').toLowerCase();
    const loc = (med.storageLocation || '').toLowerCase();
    const cip = (med.codeCip || '').toLowerCase();
    return (
      name.includes(q) ||
      dci.includes(q) ||
      batch.includes(q) ||
      loc.includes(q) ||
      cip.includes(q) ||
      `${name} (${dci})`.includes(q)
    );
  });

  const selectedPatientForBilling =
    patients.find((p) => p.id === billPatientId) || patients[0];
  const currentlySelectedMed = validDispensableMeds.find(
    (m) => m.id === selectedMedId
  );

  const sameMedicationStocksAcrossLocations = currentlySelectedMed
    ? validDispensableMeds.filter(
        (m) =>
          m.name.toLowerCase() === currentlySelectedMed.name.toLowerCase() ||
          (m.codeCip && m.codeCip === currentlySelectedMed.codeCip)
      )
    : [];

  const totalAvailableAcrossAllLocations =
    sameMedicationStocksAcrossLocations.reduce(
      (sum, m) => sum + m.stockQuantity,
      0
    );

  const distinctLocationsInDraft = Array.from(
    new Set(draftMedItems.map((i) => i.storageLocation))
  );

  const draftSubtotal = draftMedItems.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );
  const draftTotalPurchaseCost = draftMedItems.reduce(
    (sum, item) => sum + item.quantity * (item.purchasePrice || 0),
    0
  );
  const draftGrossMargin = draftSubtotal - draftTotalPurchaseCost;
  const coverageRate = selectedPatientForBilling?.coverageRate || 0;
  const draftInsuranceAmount = Math.round((draftSubtotal * coverageRate) / 100);
  const draftPatientPayable = draftSubtotal - draftInsuranceAmount;

  const handleSelectPatientFromSearch = (pat: Patient, scanNote?: string) => {
    setBillPatientId(pat.id);
    setPatientSearchInput(`${pat.fullName} (${pat.id})`);
    setPatientDropdownOpen(false);
    setPatientScanFeedback(scanNote ?? null);
  };

  const resolvePatientByCodeOrBarcode = (
    raw: string
  ): { patient: Patient; matchedBy: 'barcode' | 'code' } | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const cleanLower = trimmed.toLowerCase();
    const digitsOnly = trimmed.replace(/\D/g, '');

    const byBarcode = patients.find((p) => {
      const bc = getPatientBarcode(p);
      return (
        bc === trimmed ||
        (digitsOnly.length >= 6 && bc === digitsOnly) ||
        bc.toLowerCase() === cleanLower
      );
    });
    if (byBarcode) return { patient: byBarcode, matchedBy: 'barcode' };

    const byCode = patients.find((p) => {
      const idLower = p.id.toLowerCase();
      const shortNum = p.id.split('-').pop()?.toLowerCase() || '';
      return (
        idLower === cleanLower ||
        (shortNum.length > 0 && shortNum === cleanLower) ||
        p.insuranceNumber.toLowerCase() === cleanLower
      );
    });
    if (byCode) return { patient: byCode, matchedBy: 'code' };

    return null;
  };

  const handlePatientSearchChange = (value: string) => {
    setPatientSearchInput(value);
    setPatientDropdownOpen(true);
    setPatientScanFeedback(null);

    const digits = value.replace(/\D/g, '');
    if (digits.length === 13) {
      const exactBarcode = patients.find((p) => getPatientBarcode(p) === digits);
      if (exactBarcode) {
        handleSelectPatientFromSearch(
          exactBarcode,
          `Identifié par code barre · ${digits}`
        );
      }
    }
  };

  const handlePatientSearchKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const exact = resolvePatientByCodeOrBarcode(patientSearchInput);
    if (exact) {
      const bc = getPatientBarcode(exact.patient);
      handleSelectPatientFromSearch(
        exact.patient,
        exact.matchedBy === 'barcode'
          ? `Identifié par code barre · ${bc}`
          : `Identifié par code patient · ${exact.patient.id}`
      );
      return;
    }
    if (matchingPatients.length === 1) {
      handleSelectPatientFromSearch(
        matchingPatients[0],
        `Identifié · ${matchingPatients[0].id}`
      );
    }
  };

  const handleBarcodeModalPatientResolved = (
    patient: Patient,
    matchedBy: 'barcode' | 'code'
  ) => {
    const bc = getPatientBarcode(patient);
    if (barcodeModalTarget === 'facturation') {
      handleSelectPatientFromSearch(
        patient,
        matchedBy === 'barcode'
          ? `Identifié par code barre · ${bc}`
          : `Identifié par code patient · ${patient.id}`
      );
      return;
    }

    if (barcodeModalTarget === 'journal') {
      setInvoiceJournalSearch(patient.id);
      return;
    }

    setCashierSearchQuery(patient.id);
    const pendingForPatient = pharmacyInvoices.find(
      (inv) =>
        inv.status === 'En attente Caisse Pharmacie' &&
        inv.patientId === patient.id
    );
    if (pendingForPatient) {
      setSelectedPendingInvoiceId(pendingForPatient.id);
      setCashierAmountReceived(pendingForPatient.patientPayable);
      setCashierScanNotice(
        `Facture ${pendingForPatient.id} sélectionnée pour ${patient.fullName} (${patient.id} · CB ${bc}).`
      );
    } else {
      setCashierScanNotice(
        `Patient identifié : ${patient.fullName} (${patient.id}), aucune facture pharmacie en attente.`
      );
    }
  };

  const handleSelectPrescriberFromSearch = (prac: Practitioner) => {
    setBillPrescriber(prac.name);
    setPrescriberSearchInput(`${prac.name} — ${prac.specialty}`);
    setPrescriberDropdownOpen(false);
  };

  const handleSelectMedicationFromSearch = (med: MedicationBatch) => {
    setSelectedMedId(med.id);
    const cat = findCatalogForBatch(med);
    const tiers = getCatalogPriceTiers(cat, med.unitPrice);
    const defTier = tiers.find((t) => t.isDefault) || tiers[0];
    setSelectedPriceTierId(defTier?.id || '');
    setMedSearchInput(`${med.name} (${med.dci})`);
    setMedDropdownOpen(false);
    setMultiStockFeedback(null);
  };

  const handleAddMedicationLine = () => {
    const parsedQty = parseInt(medQuantityInput, 10);
    if (!parsedQty || Number.isNaN(parsedQty) || parsedQty <= 0) {
      setMultiStockFeedback({
        type: 'error',
        message: 'Veuillez saisir une quantité valide supérieure à 0.',
      });
      return;
    }

    const trimmedSearch = medSearchInput.trim();
    const primaryMed = selectedMedId
      ? validDispensableMeds.find((m) => m.id === selectedMedId)
      : trimmedSearch
      ? matchingMedications[0]
      : undefined;

    if (!primaryMed) {
      setMultiStockFeedback({
        type: 'error',
        message: trimmedSearch
          ? `Aucun lot valide en stock ne correspond à « ${trimmedSearch} ».`
          : 'Veuillez rechercher et sélectionner un médicament à ajouter.',
      });
      suppressNextMedFocusRef.current = false;
      medInputRef.current?.focus();
      return;
    }

    const otherBatches = validDispensableMeds
      .filter(
        (m) =>
          m.id !== primaryMed.id &&
          ((m.name || '').toLowerCase() === (primaryMed.name || '').toLowerCase() ||
            Boolean(m.codeCip && primaryMed.codeCip && m.codeCip === primaryMed.codeCip))
      )
      .sort(
        (a, b) =>
          new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()
      );

    const candidateBatches = [primaryMed, ...otherBatches];
    let remainingToAllocate = parsedQty;
    const allocatedSlices: { batch: MedicationBatch; qty: number }[] = [];

    for (const batch of candidateBatches) {
      if (remainingToAllocate <= 0) break;
      const alreadyInDraft =
        draftMedItems.find((i) => i.medicationId === batch.id)?.quantity || 0;
      const availableInBatch = Math.max(
        0,
        Number(batch.stockQuantity) - alreadyInDraft
      );
      if (availableInBatch <= 0) continue;

      const take = Math.min(remainingToAllocate, availableInBatch);
      allocatedSlices.push({ batch, qty: take });
      remainingToAllocate -= take;
    }

    if (allocatedSlices.length === 0) {
      setMultiStockFeedback({
        type: 'error',
        message: `Stock disponible épuisé pour « ${primaryMed.name} » (déjà totalement alloué sur cette facture).`,
      });
      return;
    }

    const finalPosology =
      medPosology.trim() || 'Selon prescription médicale';
    const primaryCatalog = findCatalogForBatch(primaryMed);
    const availableTiers = getCatalogPriceTiers(
      primaryCatalog,
      primaryMed.unitPrice
    );
    const chosenTier =
      availableTiers.find((t) => t.id === selectedPriceTierId) ||
      availableTiers.find((t) => t.isDefault) ||
      availableTiers[0];

    setDraftMedItems((prev) => {
      const updated = [...prev];
      for (const slice of allocatedSlices) {
        const pInfo = resolveBatchPurchaseInfo(slice.batch);
        const appliedUnitPrice = chosenTier
          ? chosenTier.unitPrice
          : slice.batch.unitPrice;
        const appliedPriceLabel = chosenTier?.label || 'Prix Public';
        const idx = updated.findIndex((i) => i.medicationId === slice.batch.id);
        if (idx > -1) {
          updated[idx] = {
            ...updated[idx],
            quantity: updated[idx].quantity + slice.qty,
            unitPrice: appliedUnitPrice,
            priceTypeLabel: appliedPriceLabel,
            purchasePrice: pInfo.purchasePrice,
            supplierName: pInfo.supplierName,
            posology: finalPosology,
          };
        } else {
          updated.push({
            medicationId: slice.batch.id,
            medicationName: slice.batch.name,
            batchNumber: slice.batch.batchNumber,
            storageLocation: slice.batch.storageLocation,
            quantity: slice.qty,
            unitPrice: appliedUnitPrice,
            priceTypeLabel: appliedPriceLabel,
            purchasePrice: pInfo.purchasePrice,
            supplierName: pInfo.supplierName,
            posology: finalPosology,
          });
        }
      }
      return updated;
    });

    if (allocatedSlices.length > 1) {
      setMultiStockFeedback({
        type: 'success',
        message: `Prélèvement multi-stocks effectué : ${allocatedSlices
          .map(
            (s) =>
              `${s.qty} u. depuis ${s.batch.storageLocation} [${s.batch.batchNumber}]`
          )
          .join(' + ')}`,
      });
    } else if (remainingToAllocate > 0) {
      const addedQty = allocatedSlices[0].qty;
      setMultiStockFeedback({
        type: 'success',
        message: `${addedQty} u. ajoutée(s) pour « ${primaryMed.name} » (stock maximum disponible atteint).`,
      });
    } else {
      setMultiStockFeedback({
        type: 'success',
        message: `${allocatedSlices[0].qty}x ${primaryMed.name} ajouté à la facture.`,
      });
    }

    // Clear entry fields and reposition cursor in medication search input without reopening dropdown
    setSelectedMedId('');
    setSelectedPriceTierId('');
    setMedSearchInput('');
    setMedQuantityInput('1');
    setMedPosology('');
    setMedDropdownOpen(false);
    suppressNextMedFocusRef.current = true;
    setTimeout(() => {
      medInputRef.current?.focus();
    }, 0);
  };

  const handleRemoveMedicationLine = (medId: string) => {
    setDraftMedItems((prev) => prev.filter((i) => i.medicationId !== medId));
  };

  const [facturationNotice, setFacturationNotice] = useState<string | null>(
    null
  );

  const getNextPharmacyInvoiceId = () => {
    const maxNum = pharmacyInvoices.reduce((max, inv) => {
      const parsed = parseInt(inv.id.split('-').pop() || '0', 10);
      return Number.isNaN(parsed) ? max : Math.max(max, parsed);
    }, 5013);
    return `FPH-2026-${maxNum + 1}`;
  };

  const handleOpenNewInvoice = () => {
    setEditingDraftInvoiceId(null);
    setDraftMedItems([]);
    setSelectedMedId('');
    setMedSearchInput('');
    setMedQuantityInput('1');
    setMedPosology('');
    setMultiStockFeedback(null);
    setPatientScanFeedback(null);
    setFacturationNotice(null);
    setFacturationViewMode('nouveau');
  };

  const handleEditDraftInvoice = (inv: PharmacyInvoice) => {
    if (inv.status !== 'Non validée') return;
    setEditingDraftInvoiceId(inv.id);
    const matchedPatient = patients.find((p) => p.id === inv.patientId);
    if (matchedPatient) {
      setBillPatientId(matchedPatient.id);
      setPatientSearchInput(`${matchedPatient.fullName} (${matchedPatient.id})`);
    }
    const matchedPrac = practitioners.find((p) => p.name === inv.prescriberName);
    setBillPrescriber(inv.prescriberName);
    setPrescriberSearchInput(
      matchedPrac
        ? `${matchedPrac.name} — ${matchedPrac.specialty}`
        : inv.prescriberName
    );
    setDraftMedItems(inv.items);
    setSelectedMedId('');
    setMedSearchInput('');
    setMedQuantityInput('1');
    setMedPosology('');
    setMultiStockFeedback(null);
    setPatientScanFeedback(null);
    setFacturationNotice(null);
    setFacturationViewMode('nouveau');
  };

  const draftPharmacyInvoicesCount = pharmacyInvoices.filter(
    (inv) => inv.status === 'Non validée'
  ).length;
  const paidPharmacyInvoicesCount = pharmacyInvoices.filter(
    (inv) => inv.status === 'Payée & Délivrée'
  ).length;
  const cancelledPharmacyInvoicesCount = pharmacyInvoices.filter(
    (inv) => inv.status === 'Annulée'
  ).length;

  const filteredFacturationInvoices = pharmacyInvoices.filter((inv) => {
    if (
      invoiceJournalStatusFilter === 'DRAFT' &&
      inv.status !== 'Non validée'
    ) {
      return false;
    }
    if (
      invoiceJournalStatusFilter === 'PENDING' &&
      inv.status !== 'En attente Caisse Pharmacie'
    ) {
      return false;
    }
    if (
      invoiceJournalStatusFilter === 'PAID' &&
      inv.status !== 'Payée & Délivrée'
    ) {
      return false;
    }
    if (
      invoiceJournalStatusFilter === 'CANCELLED' &&
      inv.status !== 'Annulée'
    ) {
      return false;
    }
    const invDate = inv.createdAt.slice(0, 10);
    if (invoiceJournalDateFrom && invDate < invoiceJournalDateFrom) {
      return false;
    }
    if (invoiceJournalDateTo && invDate > invoiceJournalDateTo) {
      return false;
    }
    const q = invoiceJournalSearch.trim().toLowerCase();
    if (!q) return true;
    const digits = q.replace(/\D/g, '');
    const pat = patients.find((p) => p.id === inv.patientId);
    const barcode = pat ? getPatientBarcode(pat) : '';
    const shortCode = inv.patientId.split('-').pop()?.toLowerCase() || '';
    return (
      inv.id.toLowerCase().includes(q) ||
      inv.patientName.toLowerCase().includes(q) ||
      inv.patientId.toLowerCase().includes(q) ||
      inv.prescriberName.toLowerCase().includes(q) ||
      (inv.pharmacyReceiptId || '').toLowerCase().includes(q) ||
      (shortCode.length > 0 && shortCode.includes(q)) ||
      (barcode.length > 0 &&
        (barcode.toLowerCase().includes(q) ||
          (digits.length >= 3 && barcode.includes(digits)))) ||
      inv.items.some((it) => it.medicationName.toLowerCase().includes(q))
    );
  });

  const journalDraftInvoices = filteredFacturationInvoices.filter(
    (inv) => inv.status === 'Non validée'
  );
  const journalPendingInvoices = filteredFacturationInvoices.filter(
    (inv) => inv.status === 'En attente Caisse Pharmacie'
  );
  const journalPaidInvoices = filteredFacturationInvoices.filter(
    (inv) => inv.status === 'Payée & Délivrée'
  );
  const journalCancelledInvoices = filteredFacturationInvoices.filter(
    (inv) => inv.status === 'Annulée'
  );
  const journalActiveValidatedInvoices = filteredFacturationInvoices.filter(
    (inv) =>
      inv.status === 'En attente Caisse Pharmacie' ||
      inv.status === 'Payée & Délivrée'
  );
  const journalTotalSubtotal = journalActiveValidatedInvoices.reduce(
    (sum, inv) => sum + inv.subtotal,
    0
  );
  const journalTotalPatientPayable = journalActiveValidatedInvoices.reduce(
    (sum, inv) => sum + inv.patientPayable,
    0
  );
  const journalDraftAmount = journalDraftInvoices.reduce(
    (sum, inv) => sum + inv.patientPayable,
    0
  );
  const journalPendingAmount = journalPendingInvoices.reduce(
    (sum, inv) => sum + inv.patientPayable,
    0
  );
  const journalPaidAmount = journalPaidInvoices.reduce(
    (sum, inv) => sum + inv.patientPayable,
    0
  );

  const buildInvoiceFromForm = (
    status: 'Non validée' | 'En attente Caisse Pharmacie'
  ): PharmacyInvoice | null => {
    if (!selectedPatientForBilling || draftMedItems.length === 0) return null;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const existingDraft = editingDraftInvoiceId
      ? pharmacyInvoices.find((i) => i.id === editingDraftInvoiceId)
      : undefined;
    return {
      id: existingDraft?.id || getNextPharmacyInvoiceId(),
      patientId: selectedPatientForBilling.id,
      patientName: selectedPatientForBilling.fullName,
      prescriberName:
        billPrescriber.trim() ||
        activePractitioners[0]?.name ||
        practitioners[0]?.name ||
        '',
      billingAgentName: billingAgent,
      createdAt: existingDraft?.createdAt || nowStr,
      items: draftMedItems,
      subtotal: draftSubtotal,
      totalPurchaseCost: draftTotalPurchaseCost,
      grossMargin: draftGrossMargin,
      insuranceCoverageRate: coverageRate,
      insuranceAmount: draftInsuranceAmount,
      patientPayable: draftPatientPayable,
      status,
      ...(status === 'En attente Caisse Pharmacie'
        ? { validatedAt: nowStr, validatedBy: billingAgent }
        : {}),
    };
  };

  const handleSaveDraftMedicationInvoice = () => {
    const draftInvoice = buildInvoiceFromForm('Non validée');
    if (!draftInvoice) return;

    onSaveDraftPharmacyInvoice(draftInvoice);
    setEditingDraftInvoiceId(null);
    setDraftMedItems([]);
    setInvoiceJournalSearch('');
    setInvoiceJournalStatusFilter('ALL');
    setExpandedInvoiceId(draftInvoice.id);
    setFacturationViewMode('journal');
    setFacturationNotice(
      `Facture N° ${draftInvoice.id} enregistrée en statut « Non validée » (${draftInvoice.patientName}). Elle n’est pas encore transmise à la Caisse et peut être modifiée, validée ou supprimée.`
    );
  };

  const handleEmitMedicationInvoice = () => {
    const validatedInvoice = buildInvoiceFromForm('En attente Caisse Pharmacie');
    if (!validatedInvoice) return;

    onEmitPharmacyInvoice(validatedInvoice);
    setEditingDraftInvoiceId(null);
    setSelectedPendingInvoiceId(validatedInvoice.id);
    setCashierAmountReceived(validatedInvoice.patientPayable);
    setDraftMedItems([]);
    setInvoiceJournalSearch('');
    setInvoiceJournalStatusFilter('ALL');
    setExpandedInvoiceId(validatedInvoice.id);
    setFacturationViewMode('journal');
    setFacturationNotice(
      `Facture N° ${validatedInvoice.id} (${validatedInvoice.patientName} — Net à payer : ${formatCFA(
        validatedInvoice.patientPayable
      )}) validée et transmise au Service Caisse Pharmacie.`
    );
  };

  const handleValidateDraftFromJournal = (inv: PharmacyInvoice) => {
    if (inv.status !== 'Non validée') return;
    onValidatePharmacyInvoice(inv.id, billingAgent);
    setSelectedPendingInvoiceId(inv.id);
    setCashierAmountReceived(inv.patientPayable);
    setExpandedInvoiceId(inv.id);
    setFacturationNotice(
      `Facture N° ${inv.id} (${inv.patientName}) validée et transmise au Service Caisse Pharmacie.`
    );
  };

  const handleConfirmDeleteDraft = () => {
    if (!deleteTargetInvoice || deleteTargetInvoice.status !== 'Non validée') {
      setDeleteTargetInvoice(null);
      return;
    }
    const deletedId = deleteTargetInvoice.id;
    const deletedPatient = deleteTargetInvoice.patientName;
    onDeletePharmacyInvoice(deletedId);
    if (expandedInvoiceId === deletedId) setExpandedInvoiceId(null);
    setDeleteTargetInvoice(null);
    setFacturationNotice(
      `Facture non validée N° ${deletedId} (${deletedPatient}) supprimée définitivement du journal.`
    );
  };

  const handleConfirmCancelValidated = () => {
    if (!cancelTargetInvoice || !canCancelValidatedInvoice) {
      setCancelTargetInvoice(null);
      return;
    }
    const cancelledId = cancelTargetInvoice.id;
    const cancelledPatient = cancelTargetInvoice.patientName;
    const wasPaid = cancelTargetInvoice.status === 'Payée & Délivrée';
    onCancelPharmacyInvoice(
      cancelledId,
      `${activeUser.fullName} (${activeUser.roleLabel})`,
      cancelReasonInput
    );
    setCancelTargetInvoice(null);
    setCancelReasonInput('');
    setExpandedInvoiceId(cancelledId);
    setFacturationNotice(
      wasPaid
        ? `Facture validée N° ${cancelledId} (${cancelledPatient}) annulée par le pharmacien. Les quantités délivrées ont été réintégrées en stock.`
        : `Facture validée N° ${cancelledId} (${cancelledPatient}) annulée par le pharmacien et retirée de la Caisse Pharmacie.`
    );
  };

  // ============================================================================
  // SOUS-MENU 2 : CAISSE (Service Caisse Pharmacie & Reçus RPH)
  // ============================================================================
  const [cashierSearchQuery, setCashierSearchQuery] = useState<string>('');
  const pendingPharmacyInvoices = pharmacyInvoices.filter(
    (inv) => inv.status === 'En attente Caisse Pharmacie'
  );
  const filteredPendingPharmacyInvoices = pendingPharmacyInvoices.filter(
    (inv) => {
      const q = cashierSearchQuery.trim().toLowerCase();
      if (!q) return true;
      const digits = q.replace(/\D/g, '');
      const patient = patients.find((p) => p.id === inv.patientId);
      const barcode = patient ? getPatientBarcode(patient) : '';
      const shortCode = inv.patientId.split('-').pop()?.toLowerCase() || '';
      return (
        inv.id.toLowerCase().includes(q) ||
        inv.patientName.toLowerCase().includes(q) ||
        inv.patientId.toLowerCase().includes(q) ||
        (shortCode.length > 0 && shortCode.includes(q)) ||
        (barcode.length > 0 &&
          (barcode.toLowerCase().includes(q) ||
            (digits.length >= 3 && barcode.includes(digits))))
      );
    }
  );

  const handleCashierSearchChange = (value: string) => {
    setCashierSearchQuery(value);
    setCashierScanNotice(null);
    const digits = value.replace(/\D/g, '');
    if (digits.length === 13) {
      const pat = patients.find((p) => getPatientBarcode(p) === digits);
      if (pat) {
        const matchedInv = pendingPharmacyInvoices.find(
          (inv) => inv.patientId === pat.id
        );
        if (matchedInv) {
          setSelectedPendingInvoiceId(matchedInv.id);
          setCashierAmountReceived(matchedInv.patientPayable);
          setCashierScanNotice(
            `Code barre ${digits} reconnu — Facture ${matchedInv.id} (${pat.fullName}).`
          );
        } else {
          setCashierScanNotice(
            `Code barre ${digits} reconnu (${pat.fullName} · ${pat.id}), aucune facture en attente.`
          );
        }
      }
    }
  };

  const handleCashierSearchKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (filteredPendingPharmacyInvoices.length > 0) {
      const first = filteredPendingPharmacyInvoices[0];
      setSelectedPendingInvoiceId(first.id);
      setCashierAmountReceived(first.patientPayable);
      setCashierScanNotice(
        `Facture ${first.id} sélectionnée (${first.patientName} · ${first.patientId}).`
      );
    }
  };
  const [selectedPendingInvoiceId, setSelectedPendingInvoiceId] =
    useState<string>(pendingPharmacyInvoices[0]?.id || '');
  const [paymentMethod, setPaymentMethod] =
    useState<PharmacyReceipt['paymentMethod']>('Espèces');
  const [cashierAmountReceived, setCashierAmountReceived] = useState<number>(
    pendingPharmacyInvoices[0]?.patientPayable || 0
  );
  const [cashierPaymentError, setCashierPaymentError] = useState<string | null>(
    null
  );
  const [cashierPaymentSuccess, setCashierPaymentSuccess] = useState<
    string | null
  >(null);
  const pharmacyCashierName = `${activeUser.fullName} (${activeUser.counterLabel})`;
  const [selectedReceiptId, setSelectedReceiptId] = useState<string>(
    pharmacyReceipts[0]?.id || ''
  );

  const activePendingInvoice =
    pendingPharmacyInvoices.find((i) => i.id === selectedPendingInvoiceId) ||
    pendingPharmacyInvoices[0] ||
    null;

  useEffect(() => {
    if (activePendingInvoice) {
      setSelectedPendingInvoiceId(activePendingInvoice.id);
      setCashierAmountReceived(activePendingInvoice.patientPayable);
      setCashierPaymentError(null);
    }
  }, [activePendingInvoice?.id]);

  const handleSettleAtPharmacyCashier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePendingInvoice) return;

    const amountNumeric = Number(cashierAmountReceived);
    if (
      Number.isNaN(amountNumeric) ||
      amountNumeric < activePendingInvoice.patientPayable
    ) {
      setCashierPaymentError(
        `La somme remise (${formatCFA(
          Number.isNaN(amountNumeric) ? 0 : amountNumeric
        )}) est inférieure au net à payer (${formatCFA(
          activePendingInvoice.patientPayable
        )}).`
      );
      return;
    }

    setCashierPaymentError(null);
    const effectiveReceived = amountNumeric;
    const changeReturned = Math.max(
      0,
      effectiveReceived - activePendingInvoice.patientPayable
    );

    const maxRecNum = pharmacyReceipts.reduce((max, r) => {
      const n = parseInt(r.id.split('-').pop() || '0', 10);
      return Number.isNaN(n) ? max : Math.max(max, n);
    }, 8802);
    const maxDelNum = dispensations.reduce((max, d) => {
      const n = parseInt(d.id.split('-').pop() || '0', 10);
      return Number.isNaN(n) ? max : Math.max(max, n);
    }, 712);
    const nextRecNum = maxRecNum + 1;
    const nextDelNum = maxDelNum + 1;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const prefix =
      paymentMethod === 'Espèces'
        ? 'ESP-PHARM'
        : paymentMethod === 'Mobile Money'
        ? 'MMO-PHARM'
        : paymentMethod === 'Carte Bancaire'
        ? 'TPE-PHARM'
        : 'VIR-PHARM';

    const newReceipt: PharmacyReceipt = {
      id: `RPH-2026-${nextRecNum}`,
      pharmacyInvoiceId: activePendingInvoice.id,
      patientId: activePendingInvoice.patientId,
      patientName: activePendingInvoice.patientName,
      paidAt: nowStr,
      paymentMethod,
      amountDue: activePendingInvoice.patientPayable,
      amountReceived: effectiveReceived,
      changeReturned,
      cashierName: pharmacyCashierName,
      referenceCode: `${prefix}-${nextRecNum}`,
      itemsSummary:
        activePendingInvoice.items
          .map(
            (i) =>
              `${i.quantity}x ${i.medicationName} [${i.batchNumber} · ${i.storageLocation}]`
          )
          .join(', ') +
        (activePendingInvoice.insuranceCoverageRate > 0
          ? ` — Couverture assurance ${activePendingInvoice.insuranceCoverageRate}%`
          : ' — Tarif plein'),
    };

    const newDispensation: DispensationRecord = {
      id: `DEL-2026-${nextDelNum}`,
      timestamp: nowStr,
      patientId: activePendingInvoice.patientId,
      patientName: activePendingInvoice.patientName,
      prescriberName: activePendingInvoice.prescriberName,
      pharmacistName: 'Dr. Konan Serge',
      items: activePendingInvoice.items,
      totalAmount: activePendingInvoice.subtotal,
      sentToBilling: true,
      pharmacyInvoiceId: activePendingInvoice.id,
      pharmacyReceiptId: newReceipt.id,
    };

    onSettlePharmacyInvoice(activePendingInvoice.id, newReceipt, newDispensation);
    setSelectedReceiptId(newReceipt.id);
    setCashierPaymentSuccess(
      `Encaissement validé pour ${activePendingInvoice.patientName} (${activePendingInvoice.id}) — Reçu N° ${newReceipt.id} émis (${formatCFA(
        activePendingInvoice.patientPayable
      )}).`
    );
  };

  // ============================================================================
  // SOUS-MENUS 3, 4, 5 : ÉTAT DU STOCK, LISTE MÉDICAMENTS, LIEUX DE STOCKAGE
  // ============================================================================
  const [filterMode, setFilterMode] = useState<
    'ALL' | 'EXPIRY_ALERT' | 'LOW_STOCK'
  >('ALL');
  const [stockLocationFilter, setStockLocationFilter] = useState<string>(
    visibleStorageLocations.length === 1
      ? visibleStorageLocations[0].name
      : 'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');
  const [selectedStorageLocName, setSelectedStorageLocName] = useState<string>(
    visibleStorageLocations[0]?.name || ''
  );

  // Modal 1: Créer un Nouveau Médicament
  const [showCreateMedicationModal, setShowCreateMedicationModal] =
    useState(false);
  const [newMedCodeCip, setNewMedCodeCip] = useState('340093781029');
  const [newMedName, setNewMedName] = useState('');
  const [newMedDci, setNewMedDci] = useState('');
  const [newMedForm, setNewMedForm] = useState('Boîte de 20 comprimés');
  const [newMedCategory, setNewMedCategory] =
    useState<MedicationCategory>('Antibiotique');
  const [newMedPrice, setNewMedPrice] = useState<number>(3500);
  const [newMedPriceTiers, setNewMedPriceTiers] = useState<MedicationPriceTier[]>(
    () => [
      { id: 'PT-NEW-1', label: 'Prix Public', unitPrice: 3500, isDefault: true },
    ]
  );
  const [newMedMinThreshold, setNewMedMinThreshold] = useState<number>(20);
  const [newMedSuppliers, setNewMedSuppliers] = useState<
    MedicationSupplierPrice[]
  >(() =>
    pharmacySuppliers[0]
      ? [
          {
            supplierId: pharmacySuppliers[0].id,
            supplierName: pharmacySuppliers[0].name,
            purchasePrice: 2400,
            supplierRef: '',
          },
        ]
      : []
  );
  const [initialAllocations, setInitialAllocations] = useState<
    {
      storageLocation: string;
      batchNumber: string;
      expiryDate: string;
      quantity: number;
    }[]
  >(() => [
    {
      storageLocation:
        visibleStorageLocations[0]?.name || 'Pharmacie Centrale · Dispensaire',
      batchNumber: 'LOT-2026-A1',
      expiryDate: '2028-06-30',
      quantity: 50,
    },
  ]);

  // Modal 2: Approvisionner un lot dans un lieu de stockage
  const [showNewBatchModal, setShowNewBatchModal] = useState(false);
  const [selectedCatalogMedId, setSelectedCatalogMedId] = useState<string>(
    medicationCatalog[0]?.id || ''
  );
  const [batchLocation, setBatchLocation] = useState<string>(
    visibleStorageLocations[0]?.name || 'Pharmacie Centrale · Dispensaire'
  );
  const [batchNumber, setBatchNumber] = useState('LOT-2026-901');
  const [batchExpiry, setBatchExpiry] = useState('2028-04-30');
  const [batchStock, setBatchStock] = useState(50);
  const [batchMin, setBatchMin] = useState(15);
  const [batchPrice, setBatchPrice] = useState(3500);

  // Modal 3: Créer un nouveau lieu de stockage
  const [showNewLocationModal, setShowNewLocationModal] = useState(false);
  const [newLocName, setNewLocName] = useState('');
  const [newLocType, setNewLocType] =
    useState<StorageLocation['type']>('Hospitalisation');
  const [newLocManager, setNewLocManager] = useState('Dr. Konan Serge');

  // Modal Excel Import par lieu de stockage
  const [showExcelImportModal, setShowExcelImportModal] = useState(false);
  const [excelImportDefaultLocation, setExcelImportDefaultLocation] =
    useState<string>('');
  const [excelImportNotice, setExcelImportNotice] = useState<string | null>(
    null
  );

  const openExcelImportModal = (preferredLocation?: string) => {
    const resolved =
      preferredLocation && preferredLocation !== 'ALL'
        ? preferredLocation
        : stockLocationFilter !== 'ALL'
        ? stockLocationFilter
        : selectedStorageLocName || visibleStorageLocations[0]?.name || '';
    setExcelImportDefaultLocation(resolved);
    setShowExcelImportModal(true);
  };

  const handleConfirmExcelImport = (payload: StockExcelImportPayload) => {
    onImportStockExcel(payload);
    const totalUnits = payload.rows.reduce((s, r) => s + r.stockQuantity, 0);
    const modeLabel =
      payload.importMode === 'replace_location'
        ? 'remplacement intégral du dépôt'
        : payload.importMode === 'merge_replace'
        ? 'mise à jour des quantités'
        : 'ajout / cumul des lots';
    setExcelImportNotice(
      `Import Excel réussi (${payload.fileName}) : ${payload.rows.length} lot(s) (${totalUnits} u.) intégrés dans « ${payload.storageLocation} » (${modeLabel}).`
    );
  };

  // Modal 4: Modifier un médicament existant (Liste médicaments)
  const [editingCatalogItem, setEditingCatalogItem] =
    useState<MedicationCatalogItem | null>(null);
  const [editMedCodeCip, setEditMedCodeCip] = useState('');
  const [editMedName, setEditMedName] = useState('');
  const [editMedDci, setEditMedDci] = useState('');
  const [editMedForm, setEditMedForm] = useState('');
  const [editMedCategory, setEditMedCategory] =
    useState<MedicationCategory>('Antibiotique');
  const [editMedPrice, setEditMedPrice] = useState<number>(0);
  const [editMedPriceTiers, setEditMedPriceTiers] = useState<
    MedicationPriceTier[]
  >([]);
  const [editMedMinThreshold, setEditMedMinThreshold] = useState<number>(15);
  const [editMedSuppliers, setEditMedSuppliers] = useState<
    MedicationSupplierPrice[]
  >([]);
  const [editSyncPriceToBatches, setEditSyncPriceToBatches] =
    useState<boolean>(true);
  const [editLinkedBatches, setEditLinkedBatches] = useState<MedicationBatch[]>(
    []
  );
  const [catalogUpdateNotice, setCatalogUpdateNotice] = useState<string | null>(
    null
  );

  // Keep filters, selected depot, and draft lines strictly synced with activeUser's allowed storage locations
  useEffect(() => {
    const allowedNames = new Set(visibleStorageLocations.map((l) => l.name));
    const firstAllowedName = visibleStorageLocations[0]?.name || '';

    if (visibleStorageLocations.length === 1) {
      setBillingLocationFilter(firstAllowedName);
      setStockLocationFilter(firstAllowedName);
    } else {
      setBillingLocationFilter((prev) =>
        prev === 'ALL' || allowedNames.has(prev) ? prev : 'ALL'
      );
      setStockLocationFilter((prev) =>
        prev === 'ALL' || allowedNames.has(prev) ? prev : 'ALL'
      );
    }

    setSelectedStorageLocName((prev) =>
      allowedNames.has(prev) ? prev : firstAllowedName
    );
    setBatchLocation((prev) =>
      allowedNames.has(prev) ? prev : firstAllowedName
    );
    setInitialAllocations((prev) =>
      prev.map((row) =>
        allowedNames.has(row.storageLocation)
          ? row
          : { ...row, storageLocation: firstAllowedName }
      )
    );
    setDraftMedItems((prev) =>
      prev.filter((item) => allowedNames.has(item.storageLocation))
    );
    if (
      selectedMedId &&
      !validDispensableMeds.some((m) => m.id === selectedMedId)
    ) {
      setSelectedMedId('');
      setMedSearchInput('');
    }
  }, [activeUser.id, allowedLocationKey, storageLocations.length]);

  const handleToggleUserStorageLocation = (
    targetUser: ActiveUserProfile,
    locId: string
  ) => {
    const current = targetUser.allowedStorageLocationIds || [];
    const exists = current.includes(locId);
    if (exists && current.length <= 1) {
      return; // Require at least 1 storage location per billing user
    }
    const next = exists
      ? current.filter((id) => id !== locId)
      : [...current, locId];
    onUpdateUserStorageLocations(targetUser.id, next);
  };

  const expiredCount = visibleMedications.filter(
    (m) => getDaysUntilExpiry(m.expiryDate) < 0
  ).length;
  const nearExpiryCount = visibleMedications.filter((m) => {
    const d = getDaysUntilExpiry(m.expiryDate);
    return d >= 0 && d <= 45;
  }).length;
  const lowStockCount = visibleMedications.filter(
    (m) => m.stockQuantity <= m.minThreshold
  ).length;

  const filteredMedications = visibleMedications.filter((m) => {
    if (
      stockLocationFilter !== 'ALL' &&
      m.storageLocation !== stockLocationFilter
    ) {
      return false;
    }
    const matchesSearch =
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.dci.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.batchNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.storageLocation.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    const days = getDaysUntilExpiry(m.expiryDate);
    if (filterMode === 'EXPIRY_ALERT') return days <= 45;
    if (filterMode === 'LOW_STOCK') return m.stockQuantity <= m.minThreshold;
    return true;
  });

  const filteredCatalog = medicationCatalog.filter((cat) => {
    const q = catalogSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      cat.name.toLowerCase().includes(q) ||
      cat.dci.toLowerCase().includes(q) ||
      cat.codeCip.toLowerCase().includes(q) ||
      cat.category.toLowerCase().includes(q)
    );
  });

  const handleAddAllocationRow = () => {
    const nextLoc =
      visibleStorageLocations[
        initialAllocations.length % Math.max(1, visibleStorageLocations.length)
      ]?.name || 'Pharmacie Centrale · Dispensaire';
    setInitialAllocations((prev) => [
      ...prev,
      {
        storageLocation: nextLoc,
        batchNumber: `LOT-2026-A${prev.length + 1}`,
        expiryDate: '2028-06-30',
        quantity: 30,
      },
    ]);
  };

  const handleAddNewMedSupplierRow = () => {
    const usedIds = new Set(newMedSuppliers.map((s) => s.supplierId));
    const nextSup =
      pharmacySuppliers.find((s) => !usedIds.has(s.id)) || pharmacySuppliers[0];
    if (!nextSup) return;
    setNewMedSuppliers((prev) => [
      ...prev,
      {
        supplierId: nextSup.id,
        supplierName: nextSup.name,
        purchasePrice: Math.max(100, Math.round((newMedPrice * 0.7) / 50) * 50),
        supplierRef: '',
      },
    ]);
  };

  const handleCreateNewCatalogMedication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMedName.trim()) return;

    const catId = `CAT-MED-0${medicationCatalog.length + 1}`;
    const cleanedSuppliers: MedicationSupplierPrice[] = newMedSuppliers
      .filter((s) => s.supplierId && Number(s.purchasePrice) > 0)
      .map((s) => {
        const foundSup = pharmacySuppliers.find((ps) => ps.id === s.supplierId);
        return {
          supplierId: s.supplierId,
          supplierName: foundSup?.name || s.supplierName,
          purchasePrice: Number(s.purchasePrice),
          supplierRef: s.supplierRef?.trim() || undefined,
          leadTimeDays: s.leadTimeDays,
        };
      });

    const normalizedPrices = normalizePriceTiers(
      newMedPriceTiers,
      Number(newMedPrice) || 1000
    );

    const newCatalogItem: MedicationCatalogItem = {
      id: catId,
      codeCip: newMedCodeCip.trim() || `340093000${medicationCatalog.length + 1}`,
      name: newMedName.trim(),
      dci: newMedDci.trim() || newMedName.trim(),
      formDosage: newMedForm.trim() || 'Boîte standard',
      category: newMedCategory,
      defaultUnitPrice: normalizedPrices.defaultUnitPrice,
      defaultMinThreshold: Number(newMedMinThreshold) || 15,
      priceTiers: normalizedPrices.tiers,
      suppliers: cleanedSuppliers,
    };

    const createdBatches: MedicationBatch[] = initialAllocations
      .filter((a) => a.quantity > 0)
      .map((alloc, idx) => ({
        id: `MED-${Date.now()}-${idx}`,
        catalogId: catId,
        codeCip: newCatalogItem.codeCip,
        name: newCatalogItem.name,
        dci: newCatalogItem.dci,
        formDosage: newCatalogItem.formDosage,
        category: newCatalogItem.category,
        batchNumber: alloc.batchNumber.trim() || `LOT-2026-${idx + 1}`,
        expiryDate: alloc.expiryDate,
        stockQuantity: Number(alloc.quantity),
        minThreshold: newCatalogItem.defaultMinThreshold,
        unitPrice: newCatalogItem.defaultUnitPrice,
        purchasePrice: cleanedSuppliers[0]?.purchasePrice,
        supplierId: cleanedSuppliers[0]?.supplierId,
        supplierName: cleanedSuppliers[0]?.supplierName,
        storageLocation: alloc.storageLocation,
      }));

    onCreateCatalogMedication(newCatalogItem, createdBatches);
    if (createdBatches[0]) {
      setSelectedMedId(createdBatches[0].id);
      setMedSearchInput(`${createdBatches[0].name} (${createdBatches[0].dci})`);
    }
    setShowCreateMedicationModal(false);
    setNewMedName('');
    setNewMedDci('');
    setNewMedPrice(3500);
    setNewMedPriceTiers([
      {
        id: `PT-NEW-${Date.now()}`,
        label: 'Prix Public',
        unitPrice: 3500,
        isDefault: true,
      },
    ]);
  };

  const handleCreateBatchForExistingMed = (e: React.FormEvent) => {
    e.preventDefault();
    const catMed =
      medicationCatalog.find((c) => c.id === selectedCatalogMedId) ||
      medicationCatalog[0];
    if (!catMed) return;

    const newBatch: MedicationBatch = {
      id: `MED-${Date.now()}`,
      catalogId: catMed.id,
      codeCip: catMed.codeCip,
      name: catMed.name,
      dci: catMed.dci,
      formDosage: catMed.formDosage,
      category: catMed.category,
      batchNumber: batchNumber.trim() || 'LOT-2026-999',
      expiryDate: batchExpiry,
      stockQuantity: Number(batchStock),
      minThreshold: Number(batchMin),
      unitPrice: Number(batchPrice),
      storageLocation: batchLocation,
    };
    onAddMedicationBatch(newBatch);
    setShowNewBatchModal(false);
  };

  const handleOpenEditMedicationModal = (cat: MedicationCatalogItem) => {
    setEditingCatalogItem(cat);
    setEditMedCodeCip(cat.codeCip);
    setEditMedName(cat.name);
    setEditMedDci(cat.dci);
    setEditMedForm(cat.formDosage);
    setEditMedCategory(cat.category);
    const initialTiers = getCatalogPriceTiers(cat);
    const defTier = initialTiers.find((t) => t.isDefault) || initialTiers[0];
    setEditMedPriceTiers(initialTiers.map((t) => ({ ...t })));
    setEditMedPrice(defTier?.unitPrice ?? cat.defaultUnitPrice);
    setEditMedMinThreshold(cat.defaultMinThreshold);
    setEditMedSuppliers(
      (cat.suppliers || []).map((s) => ({ ...s }))
    );
    setEditSyncPriceToBatches(true);

    const linked = visibleMedications
      .filter(
        (m) =>
          m.catalogId === cat.id ||
          m.codeCip === cat.codeCip ||
          m.name.toLowerCase() === cat.name.toLowerCase()
      )
      .map((b) => ({ ...b, catalogId: cat.id }));
    setEditLinkedBatches(linked);
  };

  const handleAddSupplierInEditModal = () => {
    const usedIds = new Set(editMedSuppliers.map((s) => s.supplierId));
    const nextSup =
      pharmacySuppliers.find((s) => !usedIds.has(s.id)) || pharmacySuppliers[0];
    if (!nextSup) return;
    setEditMedSuppliers((prev) => [
      ...prev,
      {
        supplierId: nextSup.id,
        supplierName: nextSup.name,
        purchasePrice: Math.max(
          100,
          Math.round((editMedPrice * 0.7) / 50) * 50
        ),
        supplierRef: '',
      },
    ]);
  };

  const handleAddBatchInEditModal = () => {
    if (!editingCatalogItem) return;
    const defaultLoc =
      visibleStorageLocations[
        editLinkedBatches.length % Math.max(1, visibleStorageLocations.length)
      ]?.name || 'Pharmacie Centrale · Dispensaire';
    const newBatch: MedicationBatch = {
      id: `MED-${Date.now()}-${editLinkedBatches.length + 1}`,
      catalogId: editingCatalogItem.id,
      codeCip: editMedCodeCip.trim() || editingCatalogItem.codeCip,
      name: editMedName.trim() || editingCatalogItem.name,
      dci: editMedDci.trim() || editingCatalogItem.dci,
      formDosage: editMedForm.trim() || editingCatalogItem.formDosage,
      category: editMedCategory,
      batchNumber: `LOT-2026-M${editLinkedBatches.length + 1}`,
      expiryDate: '2028-06-30',
      stockQuantity: 30,
      minThreshold: Number(editMedMinThreshold) || 15,
      unitPrice: Number(editMedPrice) || editingCatalogItem.defaultUnitPrice,
      storageLocation: defaultLoc,
    };
    setEditLinkedBatches((prev) => [...prev, newBatch]);
  };

  const handleSaveEditedMedication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCatalogItem || !editMedName.trim()) return;

    const cleanedSuppliers: MedicationSupplierPrice[] = editMedSuppliers
      .filter((s) => s.supplierId && Number(s.purchasePrice) > 0)
      .map((s) => {
        const foundSup = pharmacySuppliers.find((ps) => ps.id === s.supplierId);
        return {
          supplierId: s.supplierId,
          supplierName: foundSup?.name || s.supplierName,
          purchasePrice: Number(s.purchasePrice),
          supplierRef: s.supplierRef?.trim() || undefined,
          leadTimeDays: s.leadTimeDays,
        };
      });

    const normalizedPrices = normalizePriceTiers(
      editMedPriceTiers,
      Number(editMedPrice) || editingCatalogItem.defaultUnitPrice
    );

    const updatedCatalog: MedicationCatalogItem = {
      id: editingCatalogItem.id,
      codeCip: editMedCodeCip.trim() || editingCatalogItem.codeCip,
      name: editMedName.trim(),
      dci: editMedDci.trim() || editMedName.trim(),
      formDosage: editMedForm.trim() || editingCatalogItem.formDosage,
      category: editMedCategory,
      defaultUnitPrice: normalizedPrices.defaultUnitPrice,
      defaultMinThreshold:
        Number(editMedMinThreshold) || editingCatalogItem.defaultMinThreshold,
      priceTiers: normalizedPrices.tiers,
      suppliers: cleanedSuppliers,
    };

    // Preserve batches from other medications AND batches in storage locations not visible to this user
    const otherBatches = medications.filter((m) => {
      const isSameMed =
        m.catalogId === editingCatalogItem.id ||
        m.codeCip === editingCatalogItem.codeCip ||
        m.name.toLowerCase() === editingCatalogItem.name.toLowerCase();
      if (!isSameMed) return true;
      return !visibleStorageLocationNames.has(m.storageLocation);
    });

    // Linked batches get updated metadata (and optionally synced price/threshold)
    const synchronizedLinkedBatches: MedicationBatch[] = editLinkedBatches.map(
      (b) => ({
        ...b,
        catalogId: updatedCatalog.id,
        codeCip: updatedCatalog.codeCip,
        name: updatedCatalog.name,
        dci: updatedCatalog.dci,
        formDosage: updatedCatalog.formDosage,
        category: updatedCatalog.category,
        unitPrice: editSyncPriceToBatches
          ? updatedCatalog.defaultUnitPrice
          : Number(b.unitPrice) || updatedCatalog.defaultUnitPrice,
        minThreshold: editSyncPriceToBatches
          ? updatedCatalog.defaultMinThreshold
          : Number(b.minThreshold) || updatedCatalog.defaultMinThreshold,
        stockQuantity: Math.max(0, Number(b.stockQuantity) || 0),
      })
    );

    onUpdateCatalogMedication(updatedCatalog, [
      ...synchronizedLinkedBatches,
      ...otherBatches,
    ]);
    setEditingCatalogItem(null);
    setCatalogUpdateNotice(
      `Le médicament « ${updatedCatalog.name} » (${updatedCatalog.codeCip}) et ses ${cleanedSuppliers.length} tarif(s) fournisseur(s) ont été mis à jour.`
    );
  };

  const handleCreateStorageLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLocName.trim()) return;
    const created: StorageLocation = {
      id: `LOC-0${storageLocations.length + 1}`,
      name: newLocName.trim(),
      type: newLocType,
      manager: newLocManager.trim() || 'Dr. Konan Serge',
    };
    onAddStorageLocation(created);
    setSelectedStorageLocName(created.name);
    setShowNewLocationModal(false);
    setNewLocName('');
  };

  const selectedReceipt =
    pharmacyReceipts.find((r) => r.id === selectedReceiptId) ||
    pharmacyReceipts[0] ||
    null;

  return (
    <div className="space-y-6">
      {/* Contextual Header per Sub-menu (Strict Separation between Facturation & Caisse) */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          {activeSubTab === 'facturation' && (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Pharmacie · Service Facturation des Médicaments
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                {facturationViewMode === 'journal'
                  ? 'Journal des Factures Pharmacie'
                  : 'Nouvelle Facture de Médicaments'}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                {facturationViewMode === 'journal'
                  ? 'Consultez l’ensemble des factures émises, filtrez par statut, période, code patient ou code barre, et créez une nouvelle facture.'
                  : 'Saisie d’ordonnance avec recherche patient (code patient / code barre), prescripteur et médicament, prélèvement multi-stocks et transmission à la Caisse Pharmacie.'}
              </p>
            </>
          )}
          {activeSubTab === 'caisse' && (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Pharmacie · Service Caisse Pharmacie (Guichet d’Encaissement Exclusif)
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Caisse Pharmacie — Règlement des Factures & Reçus
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Ce guichet est strictement réservé à l’encaissement des factures émises par le Service Facturation et à la délivrance des reçus (aucune création de facture en caisse).
              </p>
            </>
          )}
          {activeSubTab === 'bon_reception' && (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Pharmacie · Approvisionnement & Réception Fournisseurs
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Bons de Réception & Tarifs Fournisseurs
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Réception des commandes fournisseurs avec prix d’achat spécifiques par grossiste, entrée automatique en stock et impression officielle.
              </p>
            </>
          )}
          {activeSubTab === 'mouvement_stock' && (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Pharmacie · Transferts Inter-Dépôts
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Mouvement Dépôt vers Dépôt (Multi-Médicaments)
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Transférez un ou plusieurs médicaments d’un dépôt source vers un dépôt destination avec mise à jour automatique des stocks et bon de mouvement imprimable.
              </p>
            </>
          )}
          {activeSubTab === 'inventaire_stock' && (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Pharmacie · Contrôle & Régularisation des Stocks
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Inventaire du Stock Physique & Écarts
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Comparez le stock théorique au comptage physique par dépôt et par lot, valorisez les écarts et éditez le Procès-Verbal d’inventaire en PDF.
              </p>
            </>
          )}
          {activeSubTab === 'cloture_mensuelle' && (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Pharmacie · Clôture Mensuelle & Report Automatique
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Clôture de Fin de Mois — Stock Final → Stock Initial
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Chaque fin de mois, le stock final clôturé du mois précédent devient automatiquement le stock initial du mois suivant, avec suivi des entrées, sorties et état PDF.
              </p>
            </>
          )}
          {activeSubTab === 'journal_mouvements' && (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Pharmacie · Traçabilité & Contrôle des Flux de Stock
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Journal des Mouvements de Stock
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Suivez par période et par lieu de stockage chaque entrée et sortie (Type mouvement, Stock initial, Quantité entrée, Quantité sortie, Stock final) avec export PDF et Excel.
              </p>
            </>
          )}
          {activeSubTab === 'synthese_ventes' && (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Pharmacie · Analyse Commerciale & Consommation
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Synthèse des Médicaments Vendus
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Récapitulatif par période et par lieu de stockage des quantités vendues, chiffre d’affaires, coût d’achat et marge brute par spécialité.
              </p>
            </>
          )}
          {activeSubTab === 'etat_stock' && (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Pharmacie · Suivi des Lots & Alertes
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                État du Stock, Péremptions & Historique de Délivrance
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Suivi en temps réel des lots par lieu de stockage, alertes de péremption et journal des délivrances.
              </p>
            </>
          )}
          {activeSubTab === 'liste_medicaments' && (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Pharmacie · Référentiel & Catalogue
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Liste des Médicaments
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Création, modification et consultation des spécialités pharmaceutiques du centre GCsanté.
              </p>
            </>
          )}
          {activeSubTab === 'types_prix' && (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Pharmacie · Grille Tarifaire
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Types de prix de vente
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Consultez et configurez un ou plusieurs tarifs par médicament (Prix Public, Assuré, Mutualiste, Urgences, Social).
              </p>
            </>
          )}
          {activeSubTab === 'lieux_stockage' && (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Pharmacie · Dépôts & Magasins
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Lieux de Stockage des Médicaments
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Gestion des dépôts (Dispensaire, Urgences, Réserve Centrale, Chambre Froide, Hospitalisation) et répartition des lots.
              </p>
            </>
          )}
        </div>

        {/* Contextual Action Buttons (Never shown on Caisse screen) */}
        {activeSubTab === 'caisse' ? (
          <div className="px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-700 font-medium whitespace-nowrap shrink-0">
            Poste Encaissement seul · {pendingPharmacyInvoices.length} facture(s) en attente
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {activeSubTab === 'facturation' &&
              facturationViewMode === 'journal' && (
                <button
                  type="button"
                  onClick={handleOpenNewInvoice}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Nouveau
                </button>
              )}
            {activeSubTab === 'facturation' &&
              facturationViewMode === 'nouveau' && (
                <button
                  type="button"
                  onClick={() => setFacturationViewMode('journal')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-slate-600" />
                  Retour au journal
                </button>
              )}
            {isAdmin && pharmacyBillingUsers.length > 0 && (
              <button
                type="button"
                onClick={() => setShowStorageAccessModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-teal-700" />
                Droits stocks agents ({pharmacyBillingUsers.length})
              </button>
            )}
            {(activeSubTab === 'liste_medicaments' ||
              activeSubTab === 'etat_stock') && (
              <button
                type="button"
                onClick={() => setShowCreateMedicationModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Créer un médicament
              </button>
            )}
            {(activeSubTab === 'lieux_stockage' ||
              activeSubTab === 'etat_stock') && (
              <button
                type="button"
                onClick={() => setShowNewLocationModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Warehouse className="w-3.5 h-3.5 text-teal-700" />
                + Lieu de stockage ({storageLocations.length})
              </button>
            )}
          </div>
        )}
      </div>

      {/* ==========================================================================
          SOUS-MENU 1 : FACTURATION (Journal des Factures & Nouvelle Facture)
          ========================================================================== */}
      {activeSubTab === 'facturation' && (
        <div className="space-y-6">
          {facturationNotice && (
            <div className="px-4 py-3 bg-teal-50 border border-teal-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs text-teal-950">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-medium">{facturationNotice}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {facturationViewMode === 'journal' && (
                  <button
                    type="button"
                    onClick={handleOpenNewInvoice}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950 underline underline-offset-2 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Nouvelle facture
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFacturationNotice(null)}
                  className="text-teal-800 hover:text-teal-950 font-semibold whitespace-nowrap cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          )}

          {facturationViewMode === 'journal' ? (
            <div className="space-y-5">
              {/* Synthèse chiffrée du Journal des factures */}
              <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="p-4">
                  <span className="text-xs font-medium text-slate-500">
                    Non validées (Brouillons)
                  </span>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-800 mt-1">
                    {journalDraftInvoices.length}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                    Modifiables · Supprimables ({formatCFA(journalDraftAmount)})
                  </div>
                </div>
                <div className="p-4">
                  <span className="text-xs font-medium text-slate-500">
                    Validées · En attente Caisse
                  </span>
                  <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                    {journalPendingInvoices.length}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                    Transmises Caisse : {formatCFA(journalPendingAmount)}
                  </div>
                </div>
                <div className="p-4">
                  <span className="text-xs font-medium text-slate-500">
                    Payées & Délivrées
                  </span>
                  <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                    {journalPaidInvoices.length}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                    Encaissé : {formatCFA(journalPaidAmount)}
                  </div>
                </div>
                <div className="p-4">
                  <span className="text-xs font-medium text-slate-500">
                    Total actif validé (brut)
                  </span>
                  <div className="text-xl font-bold font-mono tabular-nums text-teal-800 mt-1">
                    {formatCFA(journalTotalSubtotal)}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                    Net patient : {formatCFA(journalTotalPatientPayable)}
                    {journalCancelledInvoices.length > 0
                      ? ` · ${journalCancelledInvoices.length} annulée(s)`
                      : ''}
                  </div>
                </div>
              </div>

              {/* Journal des Factures Pharmacie */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b border-slate-200 space-y-3">
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        Journal des factures médicaments ({filteredFacturationInvoices.length})
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Une facture validée est transmise à la Caisse (annulable par le pharmacien). Une facture non validée reste modifiable et supprimable.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start xl:self-auto">
                      <button
                        type="button"
                        onClick={() => setInvoiceJournalStatusFilter('ALL')}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          invoiceJournalStatusFilter === 'ALL'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Toutes ({pharmacyInvoices.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvoiceJournalStatusFilter('DRAFT')}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          invoiceJournalStatusFilter === 'DRAFT'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Non validées ({draftPharmacyInvoicesCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvoiceJournalStatusFilter('PENDING')}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          invoiceJournalStatusFilter === 'PENDING'
                            ? 'bg-white text-amber-800 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        En attente Caisse ({pendingPharmacyInvoices.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvoiceJournalStatusFilter('PAID')}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          invoiceJournalStatusFilter === 'PAID'
                            ? 'bg-white text-emerald-800 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Payées ({paidPharmacyInvoicesCount})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setInvoiceJournalStatusFilter('CANCELLED')
                        }
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          invoiceJournalStatusFilter === 'CANCELLED'
                            ? 'bg-white text-red-700 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Annulées ({cancelledPharmacyInvoicesCount})
                      </button>
                    </div>
                  </div>

                  {/* Barre de recherche (N° facture, code patient, code barre, nom) + dates */}
                  <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <div className="relative flex-1 min-w-0">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={invoiceJournalSearch}
                          onChange={(e) =>
                            setInvoiceJournalSearch(e.target.value)
                          }
                          placeholder="Rechercher N° facture (FPH-...), code patient, code barre (13 ch.), nom ou médicament..."
                          className="w-full pl-8 pr-8 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                        {invoiceJournalSearch && (
                          <button
                            type="button"
                            title="Effacer la recherche"
                            onClick={() => setInvoiceJournalSearch('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setBarcodeModalTarget('journal');
                          setShowPatientBarcodeModal(true);
                        }}
                        title="Filtrer le journal par code barre ou code patient"
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ScanBarcode className="w-3.5 h-3.5 text-teal-700" />
                        Code barre
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                        <span>Du</span>
                        <input
                          type="date"
                          value={invoiceJournalDateFrom}
                          onChange={(e) =>
                            setInvoiceJournalDateFrom(e.target.value)
                          }
                          className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                        <span>Au</span>
                        <input
                          type="date"
                          value={invoiceJournalDateTo}
                          onChange={(e) =>
                            setInvoiceJournalDateTo(e.target.value)
                          }
                          className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </label>
                      {(invoiceJournalSearch ||
                        invoiceJournalStatusFilter !== 'ALL' ||
                        invoiceJournalDateFrom ||
                        invoiceJournalDateTo) && (
                        <button
                          type="button"
                          onClick={() => {
                            setInvoiceJournalSearch('');
                            setInvoiceJournalStatusFilter('ALL');
                            setInvoiceJournalDateFrom('');
                            setInvoiceJournalDateTo('');
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          Réinitialiser
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                        <th className="py-2.5 px-4">N° Facture & Date</th>
                        <th className="py-2.5 px-4">Patient & Code</th>
                        <th className="py-2.5 px-4">Médicaments & Dépôts</th>
                        <th className="py-2.5 px-4 text-right">
                          Total Brut / Assur.
                        </th>
                        <th className="py-2.5 px-4 text-right">Net Patient</th>
                        <th className="py-2.5 px-4">Statut</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredFacturationInvoices.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 px-4 text-center">
                            <p className="text-sm font-semibold text-slate-800">
                              Aucune facture ne correspond aux critères sélectionnés.
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                              Modifiez vos filtres ou créez une nouvelle facture pharmacie.
                            </p>
                            <button
                              type="button"
                              onClick={handleOpenNewInvoice}
                              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                              Nouveau
                            </button>
                          </td>
                        </tr>
                      ) : (
                        filteredFacturationInvoices.map((inv) => {
                          const invPurchaseCost =
                            typeof inv.totalPurchaseCost === 'number'
                              ? inv.totalPurchaseCost
                              : inv.items.reduce(
                                  (sum, it) =>
                                    sum + it.quantity * (it.purchasePrice || 0),
                                  0
                                );
                          const invMargin = inv.subtotal - invPurchaseCost;
                          const invPatient = patients.find(
                            (p) => p.id === inv.patientId
                          );
                          const invBarcode = invPatient
                            ? getPatientBarcode(invPatient)
                            : '';
                          const isExpanded = expandedInvoiceId === inv.id;
                          const isDraft = inv.status === 'Non validée';
                          const isCancelled = inv.status === 'Annulée';
                          const isValidated =
                            inv.status === 'En attente Caisse Pharmacie' ||
                            inv.status === 'Payée & Délivrée';

                          return (
                            <React.Fragment key={inv.id}>
                              <tr
                                onClick={() =>
                                  setExpandedInvoiceId(
                                    isExpanded ? null : inv.id
                                  )
                                }
                                className={`cursor-pointer transition-colors ${
                                  isCancelled
                                    ? 'bg-slate-50/50 text-slate-500'
                                    : isExpanded
                                    ? 'bg-teal-50/40'
                                    : 'hover:bg-slate-50/70'
                                }`}
                              >
                                <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                                  <div
                                    className={`font-bold ${
                                      isCancelled
                                        ? 'text-slate-500 line-through'
                                        : 'text-teal-800'
                                    }`}
                                  >
                                    {inv.id}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {inv.createdAt}
                                  </div>
                                </td>
                                <td className="py-3 px-4">
                                  <div className="font-semibold text-slate-900">
                                    {inv.patientName}
                                  </div>
                                  <div className="text-[11px] font-mono tabular-nums text-slate-500">
                                    {inv.patientId}
                                    {invBarcode ? ` · CB ${invBarcode}` : ''}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {inv.prescriberName}
                                  </div>
                                </td>
                                <td className="py-3 px-4">
                                  {inv.items.slice(0, 2).map((it, idx) => (
                                    <div
                                      key={idx}
                                      className="text-[11px] text-slate-700"
                                    >
                                      <strong>{it.quantity}x</strong>{' '}
                                      {it.medicationName}{' '}
                                      <span className="text-teal-800 font-medium">
                                        ({it.storageLocation})
                                      </span>
                                    </div>
                                  ))}
                                  {inv.items.length > 2 && (
                                    <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                                      + {inv.items.length - 2} autre(s) ligne(s)
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                                  <div
                                    className={`font-semibold ${
                                      isCancelled
                                        ? 'text-slate-400 line-through'
                                        : 'text-slate-800'
                                    }`}
                                  >
                                    {formatCFA(inv.subtotal)}
                                  </div>
                                  <div className="text-[11px] text-emerald-700">
                                    Assur. {inv.insuranceCoverageRate}% (-
                                    {formatCFA(inv.insuranceAmount)})
                                  </div>
                                </td>
                                <td
                                  className={`py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                                    isCancelled
                                      ? 'text-slate-400 line-through'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {formatCFA(inv.patientPayable)}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  {isDraft && (
                                    <div>
                                      <span className="text-slate-700 font-semibold">
                                        Non validée
                                      </span>
                                      <div className="text-[11px] text-slate-500">
                                        Non transmise Caisse
                                      </div>
                                    </div>
                                  )}
                                  {inv.status ===
                                    'En attente Caisse Pharmacie' && (
                                    <div>
                                      <span className="text-amber-700 font-semibold">
                                        Validée · Caisse
                                      </span>
                                      <div className="text-[11px] text-slate-500">
                                        En attente règlement
                                      </div>
                                    </div>
                                  )}
                                  {inv.status === 'Payée & Délivrée' && (
                                    <div>
                                      <span className="text-emerald-700 font-semibold">
                                        Payée & Délivrée
                                      </span>
                                      {inv.pharmacyReceiptId && (
                                        <div className="text-[11px] font-mono text-slate-500">
                                          Reçu {inv.pharmacyReceiptId}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                  {isCancelled && (
                                    <div>
                                      <span className="text-red-700 font-semibold">
                                        Annulée
                                      </span>
                                      {inv.cancelledAt && (
                                        <div className="text-[11px] font-mono text-slate-500">
                                          {inv.cancelledAt}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td
                                  className="py-3 px-4 text-right whitespace-nowrap"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    {isDraft && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleValidateDraftFromJournal(inv)
                                          }
                                          title="Valider et transmettre à la Caisse Pharmacie"
                                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                        >
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          Valider
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleEditDraftInvoice(inv)
                                          }
                                          title="Modifier la facture non validée"
                                          className="p-1.5 text-slate-600 hover:text-teal-800 bg-white border border-slate-200 hover:border-teal-300 rounded-md transition-colors cursor-pointer"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setDeleteTargetInvoice(inv)
                                          }
                                          title="Supprimer la facture non validée"
                                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-red-700 hover:text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                          Supprimer
                                        </button>
                                      </>
                                    )}

                                    {isValidated &&
                                      (canCancelValidatedInvoice ? (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setCancelTargetInvoice(inv);
                                            setCancelReasonInput('');
                                          }}
                                          title="Annuler cette facture validée (action pharmacien)"
                                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                        >
                                          <Ban className="w-3.5 h-3.5" />
                                          Annuler
                                        </button>
                                      ) : (
                                        <span className="text-[11px] text-slate-400 pr-1">
                                          Annulation : pharmacien
                                        </span>
                                      ))}

                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedInvoiceId(
                                          isExpanded ? null : inv.id
                                        )
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:text-teal-800 bg-slate-100 hover:bg-teal-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                    >
                                      {isExpanded ? (
                                        <>
                                          Masquer
                                          <ChevronUp className="w-3.5 h-3.5" />
                                        </>
                                      ) : (
                                        <>
                                          Détails
                                          <ChevronDown className="w-3.5 h-3.5" />
                                        </>
                                      )}
                                    </button>
                                  </div>
                                </td>
                              </tr>

                              {isExpanded && (
                                <tr className="bg-slate-50/70">
                                  <td colSpan={7} className="px-5 py-4">
                                    <div className="space-y-3">
                                      {isCancelled && (
                                        <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900 flex flex-wrap items-center justify-between gap-2">
                                          <div>
                                            <strong className="font-semibold">
                                              Facture annulée par le pharmacien
                                            </strong>{' '}
                                            {inv.cancelledBy
                                              ? `(${inv.cancelledBy})`
                                              : ''}
                                            {inv.cancelledAt
                                              ? ` le ${inv.cancelledAt}`
                                              : ''}
                                            {inv.cancellationReason
                                              ? ` — Motif : ${inv.cancellationReason}`
                                              : ''}
                                          </div>
                                        </div>
                                      )}

                                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pb-2 border-b border-slate-200">
                                        <div>
                                          Saisie par{' '}
                                          <strong className="text-slate-900">
                                            {inv.billingAgentName}
                                          </strong>
                                          {inv.validatedAt && (
                                            <>
                                              {' '}
                                              · Validée le{' '}
                                              <span className="font-mono text-slate-800">
                                                {inv.validatedAt}
                                              </span>
                                              {inv.validatedBy
                                                ? ` (${inv.validatedBy})`
                                                : ''}
                                            </>
                                          )}
                                        </div>
                                        <div className="font-mono tabular-nums flex items-center gap-4">
                                          <span>
                                            Coût achat :{' '}
                                            <strong className="text-slate-900">
                                              {formatCFA(invPurchaseCost)}
                                            </strong>
                                          </span>
                                          <span>
                                            Marge brute :{' '}
                                            <strong
                                              className={
                                                invMargin >= 0
                                                  ? 'text-emerald-700'
                                                  : 'text-red-700'
                                              }
                                            >
                                              {invMargin >= 0 ? '+' : ''}
                                              {formatCFA(invMargin)}
                                            </strong>
                                          </span>
                                        </div>
                                      </div>

                                      <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                          <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                                            <th className="py-1.5 pr-3">
                                              Médicament & Posologie
                                            </th>
                                            <th className="py-1.5 px-3">
                                              Dépôt & Lot
                                            </th>
                                            <th className="py-1.5 px-3 text-right">
                                              Qté
                                            </th>
                                            <th className="py-1.5 px-3 text-right">
                                              P.U. Achat
                                            </th>
                                            <th className="py-1.5 px-3 text-right">
                                              P.U. Vente
                                            </th>
                                            <th className="py-1.5 pl-3 text-right">
                                              Montant
                                            </th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200/70">
                                          {inv.items.map((it, idx) => (
                                            <tr key={idx}>
                                              <td className="py-2 pr-3">
                                                <div className="font-semibold text-slate-900">
                                                  {it.medicationName}
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                  {it.posology}
                                                </div>
                                              </td>
                                              <td className="py-2 px-3">
                                                <div className="font-medium text-teal-800">
                                                  {it.storageLocation}
                                                </div>
                                                <div className="font-mono text-[11px] text-slate-500">
                                                  Lot : {it.batchNumber}
                                                </div>
                                              </td>
                                              <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                                                {it.quantity}
                                              </td>
                                              <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                                                {formatCFA(
                                                  it.purchasePrice || 0
                                                )}
                                              </td>
                                              <td className="py-2 px-3 text-right font-mono tabular-nums">
                                                <div>{formatCFA(it.unitPrice)}</div>
                                                {it.priceTypeLabel && (
                                                  <div className="text-[10px] font-sans text-teal-700">
                                                    {it.priceTypeLabel}
                                                  </div>
                                                )}
                                              </td>
                                              <td className="py-2 pl-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                                                {formatCFA(
                                                  it.quantity * it.unitPrice
                                                )}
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
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Périmètre des lieux de stockage autorisés pour l'utilisateur connecté */}
              <div className="px-4 py-3 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5 sm:mt-0" />
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-800">
                      {visibleStorageLocations.length === 1
                        ? 'Lieu de stockage autorisé (1 dépôt) : '
                        : `Lieux de stockage autorisés (${visibleStorageLocations.length} dépôts) : `}
                    </span>
                    <span className="text-teal-800 font-medium">
                      {visibleStorageLocations.map((l) => l.name).join(' · ')}
                    </span>
                  </div>
                </div>
                {isAdmin && pharmacyBillingUsers.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowStorageAccessModal(true)}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Configurer les lieux des agents
                  </button>
                ) : !isAdmin ? (
                  <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                    Périmètre défini par l’administrateur
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Medication Prescription Billing Builder */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-xs font-semibold text-teal-700">
                  {editingDraftInvoiceId
                    ? `MODIFICATION FACTURE NON VALIDÉE · ${editingDraftInvoiceId}`
                    : visibleStorageLocations.length === 1
                    ? 'ENTITÉ 1 · SERVICE FACTURATION DES MÉDICAMENTS (DÉPÔT DÉDIÉ)'
                    : 'ENTITÉ 1 · SERVICE FACTURATION DES MÉDICAMENTS (MULTI-DÉPÔTS)'}
                </span>
                <h2 className="text-base font-bold text-slate-900 mt-0.5">
                  {editingDraftInvoiceId
                    ? `Édition de la facture ${editingDraftInvoiceId}`
                    : 'Facturation d’Ordonnance aux Patients'}
                </h2>
              </div>
              <span className="text-xs text-slate-500">
                Agent : {billingAgent.split('(')[0]}
              </span>
            </div>

            {/* Search-on-type Row: 1. Patient & 2. Prescripteur */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* 1. Patient Search-on-type Combobox (Code patient / Code barre / Nom) */}
              <div ref={patientBoxRef} className="relative">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Patient — Code patient, code barre ou nom *
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={patientSearchInput}
                      onFocus={() => setPatientDropdownOpen(true)}
                      onChange={(e) => handlePatientSearchChange(e.target.value)}
                      onKeyDown={handlePatientSearchKeyDown}
                      placeholder="Code patient (PAT-2026...), code barre (13 ch.) ou nom..."
                      className="w-full pl-8 pr-8 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {patientSearchInput && (
                      <button
                        type="button"
                        title="Effacer la recherche patient"
                        onClick={() => {
                          setPatientSearchInput('');
                          setPatientScanFeedback(null);
                          setPatientDropdownOpen(true);
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setBarcodeModalTarget('facturation');
                      setShowPatientBarcodeModal(true);
                    }}
                    title="Scanner le code barre ou saisir le code patient"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ScanBarcode className="w-3.5 h-3.5 text-teal-700" />
                    Code barre
                  </button>
                </div>

                {selectedPatientForBilling && (
                  <div className="mt-1.5 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-teal-800">
                      <UserCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                      <span className="truncate">
                        <strong>{selectedPatientForBilling.fullName}</strong> ·{' '}
                        <span className="font-mono font-semibold">
                          {selectedPatientForBilling.id}
                        </span>{' '}
                        · CB{' '}
                        <span className="font-mono tabular-nums text-slate-700">
                          {getPatientBarcode(selectedPatientForBilling)}
                        </span>{' '}
                        · Couv.{' '}
                        <strong className="font-mono tabular-nums">
                          {selectedPatientForBilling.coverageRate}%
                        </strong>
                      </span>
                    </div>
                    {patientScanFeedback && (
                      <div className="text-[11px] font-medium text-teal-700 pl-5">
                        {patientScanFeedback}
                      </div>
                    )}
                  </div>
                )}

                {patientDropdownOpen && (
                  <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
                    {matchingPatients.length === 0 ? (
                      <div className="p-3 text-xs text-slate-500 text-center">
                        Aucun patient trouvé pour « {patientSearchInput} »
                      </div>
                    ) : (
                      matchingPatients.map((p) => {
                        const isSelected = p.id === billPatientId;
                        const barcode = getPatientBarcode(p);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => handleSelectPatientFromSearch(p)}
                            className={`w-full text-left px-3 py-2.5 text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                              isSelected
                                ? 'bg-teal-50 text-teal-900 font-semibold'
                                : 'hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">
                                {p.fullName}{' '}
                                <span className="font-mono text-[11px] text-teal-700">
                                  ({p.id})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                <span className="font-mono tabular-nums text-slate-700">
                                  CB {barcode}
                                </span>{' '}
                                · {p.insuranceProvider} ({p.coverageRate}%) ·{' '}
                                {p.phone}
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="w-4 h-4 text-teal-700 shrink-0" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* 2. Prescriber Search-on-type Combobox */}
              <div ref={prescriberBoxRef} className="relative">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Rechercher le médecin prescripteur à la saisie *
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={prescriberSearchInput}
                    onFocus={() => setPrescriberDropdownOpen(true)}
                    onChange={(e) => {
                      setPrescriberSearchInput(e.target.value);
                      setBillPrescriber(e.target.value);
                      setPrescriberDropdownOpen(true);
                    }}
                    placeholder="Tapez nom du médecin ou spécialité..."
                    className="w-full pl-8 pr-8 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {prescriberSearchInput && (
                    <button
                      type="button"
                      title="Effacer la recherche prescripteur"
                      onClick={() => {
                        setPrescriberSearchInput('');
                        setBillPrescriber('');
                        setPrescriberDropdownOpen(true);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-600">
                  <Stethoscope className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                  <span className="truncate">
                    Prescripteur retenu :{' '}
                    <strong className="text-slate-900">
                      {billPrescriber || 'Non renseigné'}
                    </strong>
                  </span>
                </div>

                {prescriberDropdownOpen && (
                  <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100">
                    {matchingPrescribers.length === 0 ? (
                      <div className="p-3 text-xs text-slate-600">
                        Praticien externe retenu :{' '}
                        <strong className="text-slate-900">
                          {prescriberSearchInput}
                        </strong>
                      </div>
                    ) : (
                      matchingPrescribers.map((prac) => {
                        const isSelected = prac.name === billPrescriber;
                        return (
                          <button
                            key={prac.id}
                            type="button"
                            onClick={() => handleSelectPrescriberFromSearch(prac)}
                            className={`w-full text-left px-3 py-2.5 text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                              isSelected
                                ? 'bg-teal-50 text-teal-900 font-semibold'
                                : 'hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <div>
                              <div className="font-semibold text-slate-900">
                                {prac.name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {prac.specialty} · {prac.role}
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="w-4 h-4 text-teal-700 shrink-0" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 3. Medication Search-on-type + Multi-Location Stock Picker */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-800">
                  Rechercher un médicament à la saisie & Choisir le(s) lieu(x) de stockage
                </label>

                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                  {visibleStorageLocations.length === 1 ? (
                    <span className="px-2.5 py-1 text-[11px] font-semibold text-teal-900 bg-teal-50 border border-teal-200 rounded-md whitespace-nowrap">
                      {visibleStorageLocations[0].name}
                    </span>
                  ) : (
                    <select
                      value={billingLocationFilter}
                      onChange={(e) => setBillingLocationFilter(e.target.value)}
                      className="px-2.5 py-1 text-[11px] font-medium bg-white border border-slate-300 rounded-md"
                    >
                      <option value="ALL">
                        Mes lieux autorisés ({visibleStorageLocations.length})
                      </option>
                      {visibleStorageLocations.map((loc) => (
                        <option key={loc.id} value={loc.name}>
                          {loc.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div ref={medBoxRef} className="sm:col-span-9 relative">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={medInputRef}
                      type="text"
                      value={medSearchInput}
                      onFocus={() => {
                        if (suppressNextMedFocusRef.current) {
                          suppressNextMedFocusRef.current = false;
                          return;
                        }
                        setMedDropdownOpen(true);
                      }}
                      onClick={() => setMedDropdownOpen(true)}
                      onChange={(e) => {
                        setMedSearchInput(e.target.value);
                        setSelectedMedId('');
                        setSelectedPriceTierId('');
                        setMedDropdownOpen(true);
                        if (multiStockFeedback) setMultiStockFeedback(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setMedDropdownOpen(false);
                        } else if (e.key === 'Enter') {
                          e.preventDefault();
                          if (selectedMedId) {
                            handleAddMedicationLine();
                          } else if (matchingMedications.length > 0) {
                            handleSelectMedicationFromSearch(
                              matchingMedications[0]
                            );
                          }
                        }
                      }}
                      placeholder="Saisissez médicament, DCI, lot ou lieu de stockage (ex: Artesun, Coartem, Perfalgan)..."
                      className="w-full pl-8 pr-8 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {medSearchInput && (
                      <button
                        type="button"
                        title="Effacer la recherche médicament"
                        onClick={() => {
                          setMedSearchInput('');
                          setSelectedMedId('');
                          setSelectedPriceTierId('');
                          setMedDropdownOpen(true);
                          medInputRef.current?.focus();
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {medDropdownOpen && (
                    <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100">
                      {matchingMedications.length === 0 ? (
                        <div className="p-3 text-xs text-slate-500 text-center">
                          Aucun lot disponible dans vos lieux de stockage autorisés pour « {medSearchInput} »
                        </div>
                      ) : (
                        matchingMedications.map((m) => {
                          const isSelected = m.id === selectedMedId;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelectMedicationFromSearch(m);
                              }}
                              className={`w-full text-left px-3 py-2.5 text-xs transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                                isSelected
                                  ? 'bg-teal-50 text-teal-900 font-semibold'
                                  : 'hover:bg-slate-50 text-slate-800'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 truncate">
                                  {m.name}{' '}
                                  <span className="font-normal text-slate-500">
                                    ({m.dci})
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                                  <span className="font-sans font-medium text-teal-800">
                                    {m.storageLocation}
                                  </span>{' '}
                                  · {m.batchNumber} · Exp. {m.expiryDate} · Dispo :{' '}
                                  <strong className="text-slate-900">
                                    {m.stockQuantity} u.
                                  </strong>
                                </div>
                              </div>
                              <div className="text-right shrink-0 font-mono tabular-nums">
                                {(() => {
                                  const cat = findCatalogForBatch(m);
                                  const tiers = getCatalogPriceTiers(cat, m.unitPrice);
                                  const defTier =
                                    tiers.find((t) => t.isDefault) || tiers[0];
                                  return (
                                    <>
                                      <span className="font-bold text-teal-800 block">
                                        {formatCFA(defTier.unitPrice)}
                                      </span>
                                      <span className="text-[10px] text-slate-400 font-sans">
                                        {tiers.length > 1
                                          ? `${tiers.length} tarifs · ${m.category}`
                                          : m.category}
                                      </span>
                                    </>
                                  );
                                })()}
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-3">
                  <input
                    type="number"
                    min={1}
                    max={Math.max(totalAvailableAcrossAllLocations, 100)}
                    value={medQuantityInput}
                    onChange={(e) => setMedQuantityInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddMedicationLine();
                      }
                    }}
                    placeholder="Qté"
                    title="Quantité à facturer (répartition multi-stocks automatique si > 1 dépôt)"
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {multiStockFeedback && (
                <div
                  className={`p-2.5 rounded-md text-xs flex items-center gap-2 border ${
                    multiStockFeedback.type === 'error'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-teal-50 border-teal-200 text-teal-900'
                  }`}
                >
                  {multiStockFeedback.type === 'error' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                  )}
                  <span>{multiStockFeedback.message}</span>
                </div>
              )}

              {(() => {
                const activeMed = selectedMedId
                  ? validDispensableMeds.find((m) => m.id === selectedMedId)
                  : undefined;
                const tiers = activeMed
                  ? getCatalogPriceTiers(
                      findCatalogForBatch(activeMed),
                      activeMed.unitPrice
                    )
                  : [];
                return (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-0.5">
                    <label
                      htmlFor="pharmacy-price-tier"
                      className="text-[11px] font-semibold text-slate-700 whitespace-nowrap"
                    >
                      Type de prix appliqué :
                    </label>
                    <select
                      id="pharmacy-price-tier"
                      disabled={!activeMed}
                      value={activeMed ? selectedPriceTierId : ''}
                      onChange={(e) => setSelectedPriceTierId(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-white border border-teal-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-50 disabled:border-slate-200 disabled:text-slate-400"
                    >
                      {!activeMed ? (
                        <option value="">
                          Sélectionnez d’abord un médicament pour choisir le tarif
                        </option>
                      ) : (
                        tiers.map((tier) => (
                          <option key={tier.id} value={tier.id}>
                            {tier.label} — {formatCFA(tier.unitPrice)}
                            {tier.isDefault ? ' (Par défaut)' : ''}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                );
              })()}

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={medPosology}
                  onChange={(e) => setMedPosology(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddMedicationLine();
                    }
                  }}
                  placeholder="Posologie indiquée sur l’ordonnance..."
                  className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleAddMedicationLine}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FilePlus className="w-3.5 h-3.5" />
                  Ajouter à la facture
                </button>
              </div>
            </div>

            {/* Draft Medication Invoice Table */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                <span className="font-semibold">
                  Lignes de facturation ({draftMedItems.length})
                </span>
                <span>
                  Provenance :{' '}
                  <strong>
                    {distinctLocationsInDraft.length} lieu(x) de stockage sollicité(s)
                  </strong>
                </span>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-3">Médicament & Posologie</th>
                    <th className="py-2.5 px-3">Lieu de stockage & Lot</th>
                    <th className="py-2.5 px-3 text-right">Qté</th>
                    <th className="py-2.5 px-3 text-right">P.U. Achat</th>
                    <th className="py-2.5 px-3 text-right">P.U. Vente</th>
                    <th className="py-2.5 px-3 text-right">Montant</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {draftMedItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-500">
                        Aucun médicament ajouté sur la fiche de facturation.
                      </td>
                    </tr>
                  ) : (
                    draftMedItems.map((item) => (
                      <tr key={item.medicationId}>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">
                            {item.medicationName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.posology}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-teal-800">
                            {item.storageLocation}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            Lot : {item.batchNumber}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                          {item.quantity}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                          <div>{formatCFA(item.purchasePrice || 0)}</div>
                          {item.supplierName && (
                            <div className="text-[10px] font-sans text-slate-400 truncate max-w-[120px] ml-auto">
                              {item.supplierName}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          <div>{formatCFA(item.unitPrice)}</div>
                          {item.priceTypeLabel && (
                            <div className="text-[10px] font-sans text-teal-700">
                              {item.priceTypeLabel}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                          {formatCFA(item.quantity * item.unitPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveMedicationLine(item.medicationId)
                            }
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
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
          </div>

          {/* Right: Summary & Transfer to Service Caisse Pharmacie */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="pb-3 border-b border-slate-200">
              <span className="text-xs font-semibold text-slate-500">
                TRANSMISSION INTER-SERVICES
              </span>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">
                Bon de Facturation Pharmacie → Service Caisse
              </h2>
            </div>

            {selectedPatientForBilling && (
              <div className="space-y-3 text-xs">
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Patient :</span>
                  <span className="font-semibold text-slate-900">
                    {selectedPatientForBilling.fullName} (
                    {selectedPatientForBilling.id})
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Prescripteur :</span>
                  <span className="font-medium text-slate-800">
                    {billPrescriber ||
                      activePractitioners[0]?.name ||
                      'Non renseigné'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">
                    Lieux de stockage sollicités :
                  </span>
                  <span className="font-medium text-teal-800 text-right">
                    {distinctLocationsInDraft.join(' · ') || 'Aucun'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200 pb-3">
                  <span className="text-slate-500">Assurance / Tiers payant :</span>
                  <span className="font-medium text-slate-800">
                    {selectedPatientForBilling.insuranceProvider} ({coverageRate}
                    %)
                  </span>
                </div>

                <div className="flex justify-between py-1 text-sm">
                  <span className="text-slate-600">Total Médicaments :</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {formatCFA(draftSubtotal)}
                  </span>
                </div>
                <div className="flex justify-between py-1 text-xs">
                  <span className="text-slate-500">
                    Part prise en charge ({coverageRate}%) :
                  </span>
                  <span className="font-mono tabular-nums text-emerald-700">
                    - {formatCFA(draftInsuranceAmount)}
                  </span>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="block text-xs font-semibold text-slate-900">
                      Net à régler au Service Caisse Pharmacie
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Ticket modérateur patient ({100 - coverageRate}%)
                    </span>
                  </div>
                  <span className="text-xl font-bold font-mono tabular-nums text-teal-800">
                    {formatCFA(draftPatientPayable)}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                  <span>
                    Coût d’achat enregistré :{' '}
                    <strong className="font-mono tabular-nums text-slate-900">
                      {formatCFA(draftTotalPurchaseCost)}
                    </strong>
                  </span>
                  <span>
                    Marge brute :{' '}
                    <strong
                      className={`font-mono tabular-nums ${
                        draftGrossMargin >= 0
                          ? 'text-emerald-700'
                          : 'text-red-700'
                      }`}
                    >
                      {draftGrossMargin >= 0 ? '+' : ''}
                      {formatCFA(draftGrossMargin)}
                    </strong>
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={draftMedItems.length === 0}
                onClick={handleEmitMedicationInvoice}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Valider & Transmettre à la Caisse Pharmacie</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                disabled={draftMedItems.length === 0}
                onClick={handleSaveDraftMedicationInvoice}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>Enregistrer sans valider (Non validée)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingDraftInvoiceId(null);
                  setFacturationViewMode('journal');
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Retour au journal des factures
              </button>
            </div>
          </div>
          </div>
            </div>
          )}
        </div>
      )}

      {/* ==========================================================================
          SOUS-MENU 2 : CAISSE (Service Caisse Pharmacie & Reçus RPH — SANS FACTURATION)
          ========================================================================== */}
      {activeSubTab === 'caisse' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Queue of Pharmacy Invoices waiting at the Pharmacy Cashier (Read/Settle Only) */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold text-teal-700 block">
                      ENTITÉ 2 · GUICHET CAISSE PHARMACIE (ENCAISSEMENT SEUL)
                    </span>
                    <span className="text-xs font-bold text-slate-900">
                      Factures reçues du Service Facturation ({pendingPharmacyInvoices.length})
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">
                    Guichet P2
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={cashierSearchQuery}
                      onChange={(e) => handleCashierSearchChange(e.target.value)}
                      onKeyDown={handleCashierSearchKeyDown}
                      placeholder="Code patient, code barre, N° facture (FPH-...) ou nom..."
                      className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {cashierSearchQuery && (
                      <button
                        type="button"
                        title="Effacer la recherche"
                        onClick={() => {
                          setCashierSearchQuery('');
                          setCashierScanNotice(null);
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setBarcodeModalTarget('caisse');
                      setShowPatientBarcodeModal(true);
                    }}
                    title="Scanner le code barre patient pour retrouver sa facture"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ScanBarcode className="w-3.5 h-3.5 text-teal-700" />
                    Scanner
                  </button>
                </div>

                {cashierScanNotice && (
                  <p className="text-[11px] font-medium text-teal-800 bg-teal-50/80 border border-teal-200 rounded-md px-2.5 py-1.5">
                    {cashierScanNotice}
                  </p>
                )}
              </div>

              <div className="divide-y divide-slate-200">
                {filteredPendingPharmacyInvoices.length === 0 ? (
                  <div className="p-8 text-center space-y-1.5">
                    <p className="text-xs font-medium text-slate-700">
                      Aucune facture de médicaments en attente d’encaissement.
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Les factures apparaissent automatiquement ici dès leur validation par le Service Facturation Pharmacie.
                    </p>
                  </div>
                ) : (
                  filteredPendingPharmacyInvoices.map((inv) => {
                    const isSelected = activePendingInvoice?.id === inv.id;
                    const invLocations = Array.from(
                      new Set(inv.items.map((i) => i.storageLocation))
                    );
                    const invPatient = patients.find(
                      (p) => p.id === inv.patientId
                    );
                    const invBarcode = invPatient
                      ? getPatientBarcode(invPatient)
                      : '';
                    return (
                      <button
                        key={inv.id}
                        type="button"
                        onClick={() => {
                          setSelectedPendingInvoiceId(inv.id);
                          setCashierAmountReceived(inv.patientPayable);
                        }}
                        className={`w-full text-left p-4 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                          isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold text-teal-800 tabular-nums">
                              {inv.id}
                            </span>
                            <span className="text-xs text-slate-500">
                              · {inv.createdAt}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-slate-900 mt-1 truncate">
                            {inv.patientName}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-600 mt-0.5 truncate">
                            {inv.patientId}
                            {invBarcode ? ` · CB ${invBarcode}` : ''}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {inv.items.length} ligne(s) · {invLocations.length}{' '}
                            lieu(x) de stock
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                            {formatCFA(inv.patientPayable)}
                          </span>
                          <p className="text-[11px] text-amber-700 mt-0.5">
                            À régler en caisse
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Pharmacy Cashier Payment Terminal */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              {cashierPaymentSuccess && (
                <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-3 text-xs text-emerald-950">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span className="font-medium">{cashierPaymentSuccess}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCashierPaymentSuccess(null)}
                    className="text-emerald-800 hover:text-emerald-950 font-semibold shrink-0 cursor-pointer"
                  >
                    Fermer
                  </button>
                </div>
              )}

              {activePendingInvoice ? (
                <form
                  onSubmit={handleSettleAtPharmacyCashier}
                  noValidate
                  className="space-y-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                    <div>
                      <span className="text-xs font-mono text-teal-700 font-semibold">
                        SERVICE CAISSE PHARMACIE · RÈGLEMENT FACTURE N°{' '}
                        {activePendingInvoice.id}
                      </span>
                      <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                        Patient : {activePendingInvoice.patientName} (
                        {activePendingInvoice.patientId})
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Transmis par : {activePendingInvoice.billingAgentName} ·
                        Prescripteur : {activePendingInvoice.prescriberName}
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className="text-xs text-slate-500 block">
                        Total Ordonnance
                      </span>
                      <span className="text-sm font-semibold text-slate-800">
                        {formatCFA(activePendingInvoice.subtotal)}
                      </span>
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                          <th className="py-2 px-3">Médicament & Lot</th>
                          <th className="py-2 px-3">Lieu de stockage</th>
                          <th className="py-2 px-3 text-right">Qté</th>
                          <th className="py-2 px-3 text-right">P.U.</th>
                          <th className="py-2 px-3 text-right">Sous-total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {activePendingInvoice.items.map((item, idx) => (
                          <tr key={idx}>
                            <td className="py-2 px-3">
                              <span className="font-medium text-slate-900">
                                {item.medicationName}
                              </span>{' '}
                              <span className="font-mono text-[11px] text-slate-500">
                                [{item.batchNumber}]
                              </span>
                            </td>
                            <td className="py-2 px-3 text-teal-800 font-medium">
                              {item.storageLocation}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              {item.quantity}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              <div>{formatCFA(item.unitPrice)}</div>
                              {item.priceTypeLabel && (
                                <div className="text-[10px] font-sans text-teal-700">
                                  {item.priceTypeLabel}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">
                              {formatCFA(item.quantity * item.unitPrice)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums">
                    <div>
                      <span className="block text-[11px] font-sans text-slate-500">
                        Part Assurance ({activePendingInvoice.insuranceCoverageRate}
                        %)
                      </span>
                      <span className="text-sm font-semibold text-emerald-700">
                        {formatCFA(activePendingInvoice.insuranceAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] font-sans text-slate-500">
                        Net à encaisser Caisse Pharmacie
                      </span>
                      <span className="text-base font-bold text-slate-900">
                        {formatCFA(activePendingInvoice.patientPayable)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] font-sans text-slate-500">
                        Monnaie à rendre au patient
                      </span>
                      <span className="text-base font-bold text-teal-700">
                        {formatCFA(
                          Math.max(
                            0,
                            cashierAmountReceived -
                              activePendingInvoice.patientPayable
                          )
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Mode de règlement à la Caisse Pharmacie
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            'Espèces',
                            'Mobile Money',
                            'Carte Bancaire',
                            'Virement / Chèque',
                          ] as const
                        ).map((method) => (
                          <button
                            key={method}
                            type="button"
                            onClick={() => setPaymentMethod(method)}
                            className={`px-3 py-2 text-xs font-medium border rounded-lg text-left transition-colors cursor-pointer ${
                              paymentMethod === method
                                ? 'border-teal-700 bg-teal-50/70 text-teal-900 font-semibold'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {method}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-slate-700">
                        Somme remise au Caissier Pharmacie (FCFA)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={cashierAmountReceived}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setCashierAmountReceived(
                            Number.isNaN(val) ? 0 : val
                          );
                          setCashierPaymentError(null);
                        }}
                        className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCashierAmountReceived(
                              activePendingInvoice.patientPayable
                            );
                            setCashierPaymentError(null);
                          }}
                          className="px-2 py-1 text-[11px] font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                        >
                          Appoint exact
                        </button>
                        {[5000, 10000, 20000, 50000].map((bill) =>
                          bill >= activePendingInvoice.patientPayable ? (
                            <button
                              key={bill}
                              type="button"
                              onClick={() => {
                                setCashierAmountReceived(bill);
                                setCashierPaymentError(null);
                              }}
                              className="px-2 py-1 text-[11px] font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                            >
                              {new Intl.NumberFormat('fr-FR').format(bill)}
                            </button>
                          ) : null
                        )}
                      </div>
                    </div>
                  </div>

                  {cashierPaymentError && (
                    <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-xs text-red-800">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>{cashierPaymentError}</span>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-slate-500">
                      Caissier : <strong>{pharmacyCashierName}</strong>
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                    >
                      <Banknote className="w-4 h-4" />
                      Encaisser, Émettre le Reçu & Décrémenter les Stocks
                    </button>
                  </div>
                </form>
              ) : (
                <div className="py-12 text-center text-xs text-slate-500">
                  Sélectionnez une facture de médicaments en attente sur la gauche pour procéder à l’encaissement au Service Caisse Pharmacie.
                </div>
              )}
            </div>
          </div>

          {/* Printable Pharmacy Cashier Receipts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-4 border-t border-slate-200">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Reçus émis par la Caisse Pharmacie ({pharmacyReceipts.length})
                </span>
                <ReceiptIcon className="w-4 h-4 text-teal-700" />
              </div>

              <div className="divide-y divide-slate-200 max-h-[380px] overflow-y-auto">
                {pharmacyReceipts.map((rec) => {
                  const isSelected = selectedReceipt?.id === rec.id;
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedReceiptId(rec.id)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-teal-800 tabular-nums">
                            {rec.id}
                          </span>
                          <span className="text-xs text-slate-500 font-mono">
                            · Facture {rec.pharmacyInvoiceId}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 mt-1">
                          {rec.patientName}
                        </p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          {rec.paidAt} · {rec.paymentMethod}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-sm font-bold font-mono tabular-nums text-emerald-700">
                          {formatCFA(rec.amountDue)}
                        </span>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Acquitté
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              {selectedReceipt && (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs text-emerald-800 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>
                        Reçu officiel Service Caisse Pharmacie :{' '}
                        <strong className="font-mono">{selectedReceipt.id}</strong>
                      </span>
                    </div>
                    <button
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Imprimer le Reçu Pharmacie
                    </button>
                  </div>

                  <div
                    id="printable-document"
                    className="bg-white border border-slate-300 rounded-xl p-8 space-y-5 text-slate-900"
                  >
                    <PrintableDocumentHeader
                      config={documentHeaderConfig}
                      serviceSubtitle={
                        documentHeaderConfig.pharmacyCashierHeaderNote
                      }
                      documentTitle={`REÇU N° ${selectedReceipt.id}`}
                      documentDateLabel={`Date : ${selectedReceipt.paidAt}`}
                    />

                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="block text-slate-500">Patient :</span>
                        <span className="text-sm font-bold text-slate-900">
                          {selectedReceipt.patientName} ({selectedReceipt.patientId})
                        </span>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <span className="block font-sans text-slate-500">
                          Facture Service Facturation Pharmacie :
                        </span>
                        <span className="font-semibold text-slate-900">
                          {selectedReceipt.pharmacyInvoiceId} · Réf.{' '}
                          {selectedReceipt.referenceCode}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1 text-xs">
                      <span className="font-semibold text-slate-700 block">
                        Médicaments facturés, lots et lieux de stockage :
                      </span>
                      <p className="text-slate-900 leading-relaxed">
                        {selectedReceipt.itemsSummary}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 border border-slate-300 rounded-lg divide-x divide-slate-300 font-mono tabular-nums text-xs">
                      <div className="p-3">
                        <span className="block font-sans text-[11px] text-slate-500">
                          Net payé Caisse Pharmacie
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {formatCFA(selectedReceipt.amountDue)}
                        </span>
                      </div>
                      <div className="p-3">
                        <span className="block font-sans text-[11px] text-slate-500">
                          Montant reçu ({selectedReceipt.paymentMethod})
                        </span>
                        <span className="text-sm font-semibold text-slate-900">
                          {formatCFA(selectedReceipt.amountReceived)}
                        </span>
                      </div>
                      <div className="p-3">
                        <span className="block font-sans text-[11px] text-slate-500">
                          Monnaie rendue
                        </span>
                        <span className="text-sm font-semibold text-teal-800">
                          {formatCFA(selectedReceipt.changeReturned)}
                        </span>
                      </div>
                    </div>

                    {documentHeaderConfig.footerLegalNote && (
                      <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
                        <span>{documentHeaderConfig.footerLegalNote}</span>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0 ml-4">
                          Visa Caisse Pharmacie
                        </span>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==========================================================================
          SOUS-MENU 3 : ÉTAT DU STOCK (Suivi des stocks, Péremptions & Délivrances)
          ========================================================================== */}
      {activeSubTab === 'etat_stock' && (
        <div className="space-y-6">
          {excelImportNotice && (
            <div className="px-4 py-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-4 text-xs text-teal-950">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-medium">{excelImportNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setExcelImportNotice(null)}
                className="text-teal-800 hover:text-teal-950 font-semibold shrink-0 cursor-pointer"
              >
                Fermer
              </button>
            </div>
          )}

          {/* KPI Vigilance Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-4 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-500 block">
                  Lots périmés (Quarantaine)
                </span>
                <span className="text-xl font-bold font-mono tabular-nums text-red-700 mt-1 block">
                  {expiredCount} lot(s) échu(s)
                </span>
              </div>
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>

            <div className="p-4 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-500 block">
                  Péremption proche (&le; 45 jours FEFO)
                </span>
                <span className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1 block">
                  {nearExpiryCount} lot(s) à écouler
                </span>
              </div>
              <AlertTriangle className="w-5 h-5 text-amber-600" />
            </div>

            <div className="p-4 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-500 block">
                  Lots sous le seuil d’alerte
                </span>
                <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                  {lowStockCount} lot(s) à réapprovisionner
                </span>
              </div>
              <Pill className="w-5 h-5 text-teal-700" />
            </div>
          </div>

          {/* Active Month & Previous Closing Carryover Bar */}
          {latestMonthlyClosing && (
            <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-600">
                <span className="font-semibold text-slate-900">
                  Période ouverte : {activeStockMonthLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Stock initial reporté de{' '}
                  <strong className="text-slate-800">
                    {latestMonthlyClosing.monthLabel}
                  </strong>{' '}
                  :{' '}
                  <strong className="font-mono tabular-nums text-teal-800">
                    {visibleMedications.reduce(
                      (s, m) => s + (initialStockByMedId.get(m.id) ?? 0),
                      0
                    )}{' '}
                    u.
                  </strong>
                </span>
              </div>
              {canAccessMonthlyClosing && (
                <button
                  type="button"
                  onClick={() => onChangeSubTab('cloture_mensuelle')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Gérer la clôture mensuelle</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Multi-Location Stock Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                <div className="relative flex-1 max-w-xs">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filtrer par médicament, lot ou dépôt..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                {visibleStorageLocations.length === 1 ? (
                  <span className="px-3 py-1.5 text-xs font-semibold text-teal-900 bg-teal-50 border border-teal-200 rounded-lg whitespace-nowrap">
                    {visibleStorageLocations[0].name}
                  </span>
                ) : (
                  <select
                    value={stockLocationFilter}
                    onChange={(e) => setStockLocationFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">
                      Mes lieux autorisés ({visibleStorageLocations.length})
                    </option>
                    {visibleStorageLocations.map((loc) => (
                      <option key={loc.id} value={loc.name}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    onClick={() => setFilterMode('ALL')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      filterMode === 'ALL'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tous ({visibleMedications.length})
                  </button>
                  <button
                    onClick={() => setFilterMode('EXPIRY_ALERT')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      filterMode === 'EXPIRY_ALERT'
                        ? 'bg-white text-red-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Alertes Péremption ({expiredCount + nearExpiryCount})
                  </button>
                  <button
                    onClick={() => setFilterMode('LOW_STOCK')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      filterMode === 'LOW_STOCK'
                        ? 'bg-white text-amber-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Stocks Bas ({lowStockCount})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => openExcelImportModal(stockLocationFilter)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-teal-700" />
                  Importer Excel
                </button>

                <button
                  type="button"
                  onClick={() => setShowNewBatchModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  Approvisionner un dépôt
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                    <th className="py-3 px-4">Médicament & DCI</th>
                    <th className="py-3 px-4">Lieu de stockage</th>
                    <th className="py-3 px-4">N° Lot & Péremption</th>
                    <th className="py-3 px-4 text-right">Stock / Seuil</th>
                    <th className="py-3 px-4 text-right">Prix Unit.</th>
                    <th className="py-3 px-4 text-right">Réappro.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredMedications.map((med) => {
                    const daysLeft = getDaysUntilExpiry(med.expiryDate);
                    const isExpired = daysLeft < 0;
                    const isNearExpiry = daysLeft >= 0 && daysLeft <= 45;
                    const isLowStock = med.stockQuantity <= med.minThreshold;

                    return (
                      <tr key={med.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">
                            {med.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {med.dci} · {med.formDosage}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-teal-800">
                            {med.storageLocation}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums">
                          <div className="font-semibold text-slate-800">
                            {med.batchNumber}
                          </div>
                          <div
                            className={`text-[11px] font-medium ${
                              isExpired
                                ? 'text-red-700 font-bold'
                                : isNearExpiry
                                ? 'text-amber-700 font-semibold'
                                : 'text-slate-500'
                            }`}
                          >
                            Exp. {med.expiryDate}{' '}
                            {isExpired
                              ? `(Périmé depuis ${Math.abs(daysLeft)} j)`
                              : isNearExpiry
                              ? `(Expire dans ${daysLeft} j)`
                              : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <span
                            className={`font-bold ${
                              isLowStock ? 'text-amber-700' : 'text-slate-900'
                            }`}
                          >
                            {med.stockQuantity} u.
                          </span>
                          <div className="text-[11px] text-slate-400">
                            SI mois : {initialStockByMedId.get(med.id) ?? 0} · Seuil :{' '}
                            {med.minThreshold}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                          {formatCFA(med.unitPrice)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onRestockMedication(med.id, 30)}
                            className="px-2.5 py-1 text-[11px] font-mono font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded cursor-pointer"
                          >
                            +30 u.
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Dispensation History Log */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-teal-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Historique des Sorties de Stock & Délivrances ({dispensations.length})
                </h2>
              </div>
              <span className="text-xs text-slate-500 font-mono">
                Traçabilité par lot et lieu de stockage
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                    <th className="py-3 px-4">N° Délivrance & Date</th>
                    <th className="py-3 px-4">Patient</th>
                    <th className="py-3 px-4">Facture & Reçu Caisse</th>
                    <th className="py-3 px-4">Médicaments, Lots & Lieux de Stockage</th>
                    <th className="py-3 px-4 text-right">Montant Brut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {dispensations.map((del) => (
                    <tr key={del.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-teal-800">{del.id}</div>
                        <div className="text-[11px] text-slate-500">
                          {del.timestamp}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {del.patientName}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {del.patientId} · Prescrit par {del.prescriberName}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        <div className="text-slate-900 font-semibold">
                          Facture : {del.pharmacyInvoiceId || 'N/A'}
                        </div>
                        <div className="text-[11px] text-emerald-700">
                          Reçu Caisse : {del.pharmacyReceiptId || 'Acquitté'}
                        </div>
                      </td>
                      <td className="py-3 px-4 space-y-1.5">
                        {del.items.map((item, idx) => (
                          <div key={idx}>
                            <span className="font-semibold text-slate-900">
                              {item.quantity}x {item.medicationName}
                            </span>{' '}
                            <span className="font-mono text-[11px] text-slate-500">
                              [{item.batchNumber}]
                            </span>{' '}
                            <span className="text-[11px] font-medium text-teal-800">
                              · {item.storageLocation}
                            </span>
                          </div>
                        ))}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-slate-900">
                          {formatCFA(del.totalAmount)}
                        </div>
                        <div className="text-[11px] text-emerald-700 font-sans">
                          Délivré par {del.pharmacistName}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================================================
          SOUS-MENU : BON DE RÉCEPTION (Réception Fournisseurs & Entrées en Stock)
          ========================================================================== */}
      {activeSubTab === 'bon_reception' && (
        <PharmacyGoodsReceiptView
          activeUser={activeUser}
          documentHeaderConfig={documentHeaderConfig}
          medicationCatalog={medicationCatalog}
          visibleStorageLocations={visibleStorageLocations}
          suppliers={pharmacySuppliers}
          goodsReceipts={goodsReceipts}
          onAddSupplier={onAddPharmacySupplier}
          onCreateGoodsReceipt={onCreateGoodsReceipt}
        />
      )}

      {/* ==========================================================================
          SOUS-MENU : MOUVEMENT DÉPÔT VERS DÉPÔT (Transfert Multi-Médicaments)
          ========================================================================== */}
      {activeSubTab === 'mouvement_stock' && (
        <PharmacyStockTransferView
          activeUser={activeUser}
          documentHeaderConfig={documentHeaderConfig}
          medications={medications}
          medicationCatalog={medicationCatalog}
          storageLocations={storageLocations}
          visibleStorageLocations={visibleStorageLocations}
          stockTransfers={stockTransfers}
          onCreateStockTransfer={onCreateStockTransfer}
        />
      )}

      {/* ==========================================================================
          SOUS-MENU : INVENTAIRE DU STOCK (Comptage Physique, Écarts & PV PDF)
          ========================================================================== */}
      {activeSubTab === 'inventaire_stock' && (
        <PharmacyInventoryView
          activeUser={activeUser}
          documentHeaderConfig={documentHeaderConfig}
          medications={medications}
          medicationCatalog={medicationCatalog}
          visibleStorageLocations={visibleStorageLocations}
          stockInventories={stockInventories}
          onCreateStockInventory={onCreateStockInventory}
        />
      )}

      {/* ==========================================================================
          SOUS-MENU : CLÔTURE MENSUELLE (Stock Final M-1 -> Stock Initial M)
          ========================================================================== */}
      {activeSubTab === 'cloture_mensuelle' && (
        <PharmacyMonthlyClosingView
          activeUser={activeUser}
          documentHeaderConfig={documentHeaderConfig}
          medications={medications}
          medicationCatalog={medicationCatalog}
          visibleStorageLocations={visibleStorageLocations}
          goodsReceipts={goodsReceipts}
          stockTransfers={stockTransfers}
          dispensations={dispensations}
          stockInventories={stockInventories}
          monthlyStockClosings={monthlyStockClosings}
          onCloseMonthlyStock={onCloseMonthlyStock}
        />
      )}

      {/* ==========================================================================
          SOUS-MENU : JOURNAL DES MOUVEMENTS (Période & Lieu de stockage)
          ========================================================================== */}
      {activeSubTab === 'journal_mouvements' && (
        <PharmacyMovementJournalView
          activeUser={activeUser}
          documentHeaderConfig={documentHeaderConfig}
          medications={medications}
          visibleStorageLocations={visibleStorageLocations}
          goodsReceipts={goodsReceipts}
          stockTransfers={stockTransfers}
          dispensations={dispensations}
          stockInventories={stockInventories}
          monthlyStockClosings={monthlyStockClosings}
          manualStockMovements={manualStockMovements}
        />
      )}

      {/* ==========================================================================
          SOUS-MENU : SYNTHÈSE DES MÉDICAMENTS VENDUS (Période & Lieu de stockage)
          ========================================================================== */}
      {activeSubTab === 'synthese_ventes' && (
        <PharmacySalesSummaryView
          activeUser={activeUser}
          documentHeaderConfig={documentHeaderConfig}
          medications={medications}
          medicationCatalog={medicationCatalog}
          visibleStorageLocations={visibleStorageLocations}
          dispensations={dispensations}
          pharmacyInvoices={pharmacyInvoices}
        />
      )}

      {/* ==========================================================================
          SOUS-MENU 4 : LISTE MÉDICAMENTS (Référentiel & Création de Médicaments)
          ========================================================================== */}
      {activeSubTab === 'liste_medicaments' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Référentiel Officiel & Liste des Médicaments ({filteredCatalog.length})
              </h2>
              <p className="text-xs text-slate-500">
                Catalogue des spécialités pharmaceutiques avec stock consolidé sur l’ensemble des lieux de stockage.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={catalogSearchQuery}
                  onChange={(e) => setCatalogSearchQuery(e.target.value)}
                  placeholder="Rechercher nom, DCI, code CIP..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="button"
                onClick={() => onChangeSubTab('types_prix')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Tag className="w-3.5 h-3.5" />
                Types de prix
              </button>
              <button
                type="button"
                onClick={() => setShowCreateMedicationModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Nouveau médicament
              </button>
            </div>
          </div>

          {catalogUpdateNotice && (
            <div className="mx-4 mt-3 px-4 py-2.5 bg-teal-50 border border-teal-200 rounded-lg flex items-center justify-between text-xs text-teal-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-medium">{catalogUpdateNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setCatalogUpdateNotice(null)}
                className="text-teal-700 hover:text-teal-950 font-semibold cursor-pointer"
              >
                Fermer
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Code CIP & Réf.</th>
                  <th className="py-3 px-4">Nom commercial & DCI</th>
                  <th className="py-3 px-4">Fournisseurs & Prix d’achat</th>
                  <th className="py-3 px-4">Répartition par Lieu de Stockage</th>
                  <th className="py-3 px-4 text-right">Stock Consolidé</th>
                  <th className="py-3 px-4 text-right">Types de prix de vente</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredCatalog.map((cat) => {
                  const matchingBatches = visibleMedications.filter(
                    (m) =>
                      m.catalogId === cat.id ||
                      m.codeCip === cat.codeCip ||
                      m.name.toLowerCase() === cat.name.toLowerCase()
                  );
                  const totalStock = matchingBatches.reduce(
                    (sum, b) => sum + b.stockQuantity,
                    0
                  );
                  const catSuppliers = cat.suppliers || [];
                  const minPurchasePrice =
                    catSuppliers.length > 0
                      ? Math.min(...catSuppliers.map((s) => s.purchasePrice))
                      : null;
                  return (
                    <tr key={cat.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums">
                        <div className="font-bold text-slate-900">
                          {cat.codeCip}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {cat.id}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">
                          {cat.name}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          DCI : {cat.dci} ·{' '}
                          <span className="text-teal-800 font-medium">
                            {cat.category}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {cat.formDosage}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {catSuppliers.length === 0 ? (
                          <span className="text-slate-400 text-[11px]">
                            Aucun fournisseur défini
                          </span>
                        ) : (
                          <div className="space-y-1">
                            {catSuppliers.map((sup) => {
                              const isBest =
                                catSuppliers.length > 1 &&
                                minPurchasePrice !== null &&
                                sup.purchasePrice === minPurchasePrice;
                              return (
                                <div
                                  key={sup.supplierId}
                                  className="text-[11px] text-slate-700"
                                >
                                  <span className="font-medium text-slate-900">
                                    {sup.supplierName}
                                  </span>{' '}
                                  :{' '}
                                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                                    {formatCFA(sup.purchasePrice)}
                                  </span>
                                  {isBest && (
                                    <span className="ml-1 text-[10px] font-semibold text-emerald-700">
                                      (Meilleur)
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          {matchingBatches.length === 0 ? (
                            <span className="text-slate-400">
                              Aucun lot en stock
                            </span>
                          ) : (
                            matchingBatches.map((b) => (
                              <div
                                key={b.id}
                                className="text-[11px] text-slate-700 font-mono tabular-nums"
                              >
                                <span className="font-sans font-medium text-slate-900">
                                  {b.storageLocation}
                                </span>{' '}
                                : <strong>{b.stockQuantity} u.</strong> [
                                {b.batchNumber}]
                              </div>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <span className="text-sm font-bold text-slate-900">
                          {totalStock} u.
                        </span>
                        <div className="text-[11px] text-slate-400">
                          sur {matchingBatches.length} lot(s) · Seuil{' '}
                          {cat.defaultMinThreshold} u.
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {(() => {
                          const tiers = getCatalogPriceTiers(cat);
                          return (
                            <div className="space-y-0.5">
                              {tiers.map((tier) => (
                                <div
                                  key={tier.id}
                                  className="text-[11px] flex items-center justify-end gap-1.5 whitespace-nowrap"
                                >
                                  <span
                                    className={`font-sans ${
                                      tier.isDefault
                                        ? 'font-semibold text-teal-800'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    {tier.label} :
                                  </span>
                                  <span
                                    className={
                                      tier.isDefault
                                        ? 'font-bold text-slate-900'
                                        : 'font-medium text-slate-700'
                                    }
                                  >
                                    {formatCFA(tier.unitPrice)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditMedicationModal(cat)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCatalogMedId(cat.id);
                              setBatchPrice(cat.defaultUnitPrice);
                              setBatchMin(cat.defaultMinThreshold);
                              setShowNewBatchModal(true);
                            }}
                            className="px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded cursor-pointer"
                          >
                            + Ajouter un lot
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'types_prix' && (
        <PharmacyPriceTypesView
          medicationCatalog={medicationCatalog}
          medications={medications}
          visibleStorageLocationNames={visibleStorageLocationNames}
          priceTypeSuggestions={PRICE_TYPE_SUGGESTIONS}
          onUpdateCatalogMedication={onUpdateCatalogMedication}
        />
      )}

      {/* ==========================================================================
          SOUS-MENU 5 : LIEUX DE STOCKAGE (Gestion des Dépôts & Stocks par Lieu)
          ========================================================================== */}
      {activeSubTab === 'lieux_stockage' && (
        <div className="space-y-6">
          {excelImportNotice && (
            <div className="px-4 py-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-4 text-xs text-teal-950">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-medium">{excelImportNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setExcelImportNotice(null)}
                className="text-teal-800 hover:text-teal-950 font-semibold shrink-0 cursor-pointer"
              >
                Fermer
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Directory of Authorized Storage Locations */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Mes Lieux de Stockage ({visibleStorageLocations.length}/
                    {storageLocations.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Dépôts visibles par {activeUser.fullName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewLocationModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nouveau lieu
                </button>
              </div>

              <div className="divide-y divide-slate-200">
                {visibleStorageLocations.map((loc) => {
                  const locBatches = medications.filter(
                    (m) => m.storageLocation === loc.name
                  );
                  const locUnits = locBatches.reduce(
                    (sum, b) => sum + b.stockQuantity,
                    0
                  );
                  const locValue = locBatches.reduce(
                    (sum, b) => sum + b.stockQuantity * b.unitPrice,
                    0
                  );
                  const isSelected = selectedStorageLocName === loc.name;

                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => setSelectedStorageLocName(loc.name)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-teal-800">
                            {loc.id}
                          </span>
                          <span>·</span>
                          <span>{loc.type}</span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 mt-1">
                          {loc.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Responsable : {loc.manager}
                        </p>
                      </div>

                      <div className="text-right font-mono tabular-nums shrink-0">
                        <span className="text-sm font-bold text-slate-900 block">
                          {locBatches.length} lot(s) · {locUnits} u.
                        </span>
                        <span className="text-[11px] text-teal-800">
                          {formatCFA(locValue)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Inventory inside the Selected Storage Location */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-teal-700">
                    INVENTAIRE DU LIEU DE STOCKAGE SÉLECTIONNÉ
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    {selectedStorageLocName || visibleStorageLocations[0]?.name}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openExcelImportModal(
                        selectedStorageLocName ||
                          visibleStorageLocations[0]?.name ||
                          ''
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-teal-700" />
                    Importer Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBatchLocation(
                        selectedStorageLocName ||
                          visibleStorageLocations[0]?.name ||
                          ''
                      );
                      setShowNewBatchModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <PackagePlus className="w-3.5 h-3.5" />
                    Approvisionner ce lieu de stockage
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                      <th className="py-3 px-4">Médicament & DCI</th>
                      <th className="py-3 px-4">N° Lot & Péremption</th>
                      <th className="py-3 px-4 text-right">Quantité en stock</th>
                      <th className="py-3 px-4 text-right">Valeur Stock</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {medications
                      .filter(
                        (m) =>
                          m.storageLocation ===
                          (selectedStorageLocName ||
                            visibleStorageLocations[0]?.name)
                      )
                      .map((med) => (
                        <tr key={med.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">
                              {med.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {med.dci}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums">
                            <div className="font-semibold text-slate-800">
                              {med.batchNumber}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Exp. {med.expiryDate}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                            {med.stockQuantity} u.
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {formatCFA(med.stockQuantity * med.unitPrice)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => onRestockMedication(med.id, 25)}
                              className="px-2.5 py-1 text-[11px] font-mono font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded cursor-pointer"
                            >
                              +25 u.
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Affectation des lieux de stockage aux utilisateurs Facturation Pharmacie (Admin uniquement) */}
          {isAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Droits d’accès aux lieux de stockage — Utilisateurs Facturation Pharmacie
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Attribuez un ou plusieurs lieux de stockage visibles à chaque utilisateur du Service Facturation (au moins 1 lieu requis par utilisateur).
                  </p>
                </div>
              </div>

              {pharmacyBillingUsers.length === 0 ? (
                <div className="p-6 text-xs text-slate-500 text-center">
                  Aucun utilisateur n’est encore affecté à « Pharmacie · Service Facturation ». Créez un compte depuis le menu{' '}
                  <strong className="text-slate-800">Utilisateurs & Accès</strong>.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {pharmacyBillingUsers.map((user) => {
                    const userLocIds = user.allowedStorageLocationIds || [];
                    return (
                      <div key={user.id} className="p-4 space-y-3 bg-white">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {user.fullName}
                            </p>
                            <p className="text-xs text-slate-500">
                              {user.counterLabel} ·{' '}
                              <strong className="text-slate-700">
                                {userLocIds.length} lieu(x) de stockage autorisé(s)
                              </strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateUserStorageLocations(
                                  user.id,
                                  storageLocations.map((l) => l.id)
                                )
                              }
                              className="px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md cursor-pointer"
                            >
                              Tout autoriser ({storageLocations.length})
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {storageLocations.map((loc) => {
                            const checked = userLocIds.includes(loc.id);
                            const isOnlyOneLeft =
                              checked && userLocIds.length <= 1;
                            return (
                              <label
                                key={loc.id}
                                className={`flex items-start gap-2.5 p-3 rounded-lg border text-xs transition-colors ${
                                  checked
                                    ? 'border-teal-600 bg-teal-50/50 text-slate-900'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                } ${
                                  isOnlyOneLeft
                                    ? 'cursor-not-allowed opacity-90'
                                    : 'cursor-pointer'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={isOnlyOneLeft}
                                  onChange={() =>
                                    handleToggleUserStorageLocation(user, loc.id)
                                  }
                                  className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                                />
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-900 leading-snug">
                                    {loc.name}
                                  </p>
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    {loc.id} · {loc.type}
                                  </p>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==========================================================================
          MODAL 1 : CRÉER UN NOUVEAU MÉDICAMENT (+ DOTATION MULTI-LIEUX DE STOCKAGE)
          ========================================================================== */}
      {showCreateMedicationModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Créer un Nouveau Médicament au Référentiel Pharmacie
                </h2>
                <p className="text-xs text-slate-500">
                  Définissez la fiche du médicament et répartissez son stock initial sur un ou plusieurs lieux de stockage.
                </p>
              </div>
              <button
                onClick={() => setShowCreateMedicationModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewCatalogMedication} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nom commercial du médicament *
                  </label>
                  <input
                    type="text"
                    required
                    value={newMedName}
                    onChange={(e) => setNewMedName(e.target.value)}
                    placeholder="Ex: Rocephine 1 g Injectable / Spasfon 80 mg"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Code CIP / Réf.
                  </label>
                  <input
                    type="text"
                    value={newMedCodeCip}
                    onChange={(e) => setNewMedCodeCip(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    DCI (Molécule active) *
                  </label>
                  <input
                    type="text"
                    required
                    value={newMedDci}
                    onChange={(e) => setNewMedDci(e.target.value)}
                    placeholder="Ex: Phloroglucinol"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Forme & Dosage
                  </label>
                  <input
                    type="text"
                    value={newMedForm}
                    onChange={(e) => setNewMedForm(e.target.value)}
                    placeholder="Ex: Boîte de 30 comprimés"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Classe thérapeutique
                  </label>
                  <select
                    value={newMedCategory}
                    onChange={(e) =>
                      setNewMedCategory(e.target.value as MedicationCategory)
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  >
                    <option value="Antibiotique">Antibiotique</option>
                    <option value="Antipaludique">Antipaludique</option>
                    <option value="Antalgique">Antalgique</option>
                    <option value="Cardiovasculaire">Cardiovasculaire</option>
                    <option value="Soluté / Perfusion">Soluté / Perfusion</option>
                    <option value="Pédiatrie">Pédiatrie</option>
                    <option value="Antidiabétique">Antidiabétique</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Seuil d’alerte stock bas (par dépôt)
                  </label>
                  <input
                    type="number"
                    value={newMedMinThreshold}
                    onChange={(e) =>
                      setNewMedMinThreshold(Number(e.target.value))
                    }
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <p className="text-[11px] text-slate-500">
                    Le prix marqué <strong>Par défaut</strong> est appliqué automatiquement en stock et pré-sélectionné à la facturation.
                  </p>
                </div>
              </div>

              {/* Types de prix de vente multiples (Création) */}
              <div className="p-4 bg-teal-50/40 border border-teal-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-900 block">
                      Types de prix de vente ({newMedPriceTiers.length})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Définissez un ou plusieurs tarifs (ex : Prix Public, Assuré, Urgences, Social).
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setNewMedPriceTiers((prev) => {
                        const used = new Set(prev.map((p) => p.label.toLowerCase()));
                        const nextLabel =
                          PRICE_TYPE_SUGGESTIONS.find(
                            (s) => !used.has(s.toLowerCase())
                          ) || `Tarif ${prev.length + 1}`;
                        return [
                          ...prev,
                          {
                            id: `PT-NEW-${Date.now()}-${prev.length + 1}`,
                            label: nextLabel,
                            unitPrice: newMedPrice || 1000,
                            isDefault: prev.length === 0,
                          },
                        ];
                      })
                    }
                    className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    + Ajouter un type de prix
                  </button>
                </div>

                <datalist id="gcsante-price-type-suggestions">
                  {PRICE_TYPE_SUGGESTIONS.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>

                <div className="space-y-2">
                  <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[11px] font-semibold text-slate-500 px-1">
                    <div className="sm:col-span-5">Libellé du type de prix</div>
                    <div className="sm:col-span-4">Prix de vente (FCFA)</div>
                    <div className="sm:col-span-3 text-right">Par défaut</div>
                  </div>
                  {newMedPriceTiers.map((tier, idx) => (
                    <div
                      key={tier.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                    >
                      <div className="sm:col-span-5">
                        <input
                          type="text"
                          list="gcsante-price-type-suggestions"
                          value={tier.label}
                          onChange={(e) => {
                            const copy = [...newMedPriceTiers];
                            copy[idx] = { ...copy[idx], label: e.target.value };
                            setNewMedPriceTiers(copy);
                          }}
                          placeholder="Ex: Prix Public, Assuré..."
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <input
                          type="number"
                          min={0}
                          step={50}
                          value={tier.unitPrice}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            const copy = [...newMedPriceTiers];
                            copy[idx] = { ...copy[idx], unitPrice: val };
                            setNewMedPriceTiers(copy);
                            if (tier.isDefault) {
                              setNewMedPrice(val);
                            }
                          }}
                          className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                      <div className="sm:col-span-3 flex items-center justify-end gap-2">
                        <label className="inline-flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                          <input
                            type="radio"
                            name="new-med-default-price"
                            checked={Boolean(tier.isDefault)}
                            onChange={() => {
                              setNewMedPriceTiers((prev) =>
                                prev.map((item, i) => ({
                                  ...item,
                                  isDefault: i === idx,
                                }))
                              );
                              setNewMedPrice(tier.unitPrice);
                            }}
                            className="text-teal-700 focus:ring-teal-600"
                          />
                          <span>Défaut</span>
                        </label>
                        <button
                          type="button"
                          disabled={newMedPriceTiers.length <= 1}
                          onClick={() =>
                            setNewMedPriceTiers((prev) => {
                              const next = prev.filter((_, i) => i !== idx);
                              if (next.length > 0 && !next.some((t) => t.isDefault)) {
                                next[0] = { ...next[0], isDefault: true };
                                setNewMedPrice(next[0].unitPrice);
                              }
                              return next;
                            })
                          }
                          title="Retirer ce type de prix"
                          className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Fournisseurs & Prix d'achat multiples */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-slate-800 block">
                      Fournisseurs & Prix d’achat (un ou plusieurs grossistes)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Associez plusieurs fournisseurs avec leurs prix d’achat respectifs en FCFA.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddNewMedSupplierRow}
                    className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    + Ajouter un fournisseur
                  </button>
                </div>

                {newMedSuppliers.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Aucun fournisseur rattaché. Cliquez sur « + Ajouter un fournisseur ».
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[11px] font-semibold text-slate-500 px-1">
                      <div className="sm:col-span-6">Fournisseur</div>
                      <div className="sm:col-span-3">Prix d’achat (FCFA)</div>
                      <div className="sm:col-span-3">Réf. fournisseur</div>
                    </div>
                    {newMedSuppliers.map((supRow, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                      >
                        <div className="sm:col-span-6">
                          <select
                            value={supRow.supplierId}
                            onChange={(e) => {
                              const picked = pharmacySuppliers.find(
                                (ps) => ps.id === e.target.value
                              );
                              const copy = [...newMedSuppliers];
                              copy[idx] = {
                                ...copy[idx],
                                supplierId: e.target.value,
                                supplierName: picked?.name || '',
                              };
                              setNewMedSuppliers(copy);
                            }}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                          >
                            {pharmacySuppliers.map((ps) => (
                              <option key={ps.id} value={ps.id}>
                                {ps.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <input
                            type="number"
                            min={1}
                            step={50}
                            value={supRow.purchasePrice}
                            onChange={(e) => {
                              const copy = [...newMedSuppliers];
                              copy[idx] = {
                                ...copy[idx],
                                purchasePrice: Number(e.target.value),
                              };
                              setNewMedSuppliers(copy);
                            }}
                            placeholder="Prix achat"
                            className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div className="sm:col-span-3 flex items-center gap-1">
                          <input
                            type="text"
                            value={supRow.supplierRef || ''}
                            onChange={(e) => {
                              const copy = [...newMedSuppliers];
                              copy[idx] = {
                                ...copy[idx],
                                supplierRef: e.target.value,
                              };
                              setNewMedSuppliers(copy);
                            }}
                            placeholder="Ex: DP-ART60"
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setNewMedSuppliers((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Retirer ce fournisseur"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    Répartition initiale du stock dans un ou plusieurs lieux de stockage
                  </span>
                  <button
                    type="button"
                    onClick={handleAddAllocationRow}
                    className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                  >
                    + Ajouter un autre lieu de stockage
                  </button>
                </div>

                <div className="space-y-2">
                  {initialAllocations.map((alloc, index) => (
                    <div
                      key={index}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                    >
                      <div className="sm:col-span-5">
                        <select
                          value={alloc.storageLocation}
                          onChange={(e) => {
                            const copy = [...initialAllocations];
                            copy[index].storageLocation = e.target.value;
                            setInitialAllocations(copy);
                          }}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                        >
                          {visibleStorageLocations.map((loc) => (
                            <option key={loc.id} value={loc.name}>
                              {loc.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={alloc.batchNumber}
                          onChange={(e) => {
                            const copy = [...initialAllocations];
                            copy[index].batchNumber = e.target.value;
                            setInitialAllocations(copy);
                          }}
                          placeholder="N° Lot"
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="date"
                          value={alloc.expiryDate}
                          onChange={(e) => {
                            const copy = [...initialAllocations];
                            copy[index].expiryDate = e.target.value;
                            setInitialAllocations(copy);
                          }}
                          className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                      <div className="sm:col-span-2 flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          value={alloc.quantity}
                          onChange={(e) => {
                            const copy = [...initialAllocations];
                            copy[index].quantity = Number(e.target.value);
                            setInitialAllocations(copy);
                          }}
                          className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                        />
                        {initialAllocations.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setInitialAllocations((prev) =>
                                prev.filter((_, i) => i !== index)
                              )
                            }
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateMedicationModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Créer le médicament & Enregistrer les stocks
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================================================
          MODAL 2 : APPROVISIONNER UN MÉDICAMENT DANS UN LIEU DE STOCKAGE
          ========================================================================== */}
      {showNewBatchModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                Approvisionner un Lot dans un Lieu de Stockage
              </h2>
              <button
                onClick={() => setShowNewBatchModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBatchForExistingMed} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Médicament du référentiel *
                </label>
                <select
                  value={selectedCatalogMedId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedCatalogMedId(id);
                    const found = medicationCatalog.find((c) => c.id === id);
                    if (found) {
                      setBatchPrice(found.defaultUnitPrice);
                      setBatchMin(found.defaultMinThreshold);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  {medicationCatalog.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({cat.dci}) — {formatCFA(cat.defaultUnitPrice)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Lieu de stockage de destination *
                </label>
                <select
                  value={batchLocation}
                  onChange={(e) => setBatchLocation(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  {visibleStorageLocations.map((loc) => (
                    <option key={loc.id} value={loc.name}>
                      {loc.name} ({loc.type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Numéro de Lot *
                  </label>
                  <input
                    type="text"
                    required
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date de péremption *
                  </label>
                  <input
                    type="date"
                    required
                    value={batchExpiry}
                    onChange={(e) => setBatchExpiry(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Quantité reçue
                  </label>
                  <input
                    type="number"
                    value={batchStock}
                    onChange={(e) => setBatchStock(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Seuil d’alerte
                  </label>
                  <input
                    type="number"
                    value={batchMin}
                    onChange={(e) => setBatchMin(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Prix unitaire (FCFA)
                  </label>
                  <input
                    type="number"
                    step={100}
                    value={batchPrice}
                    onChange={(e) => setBatchPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewBatchModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Affecter au lieu de stockage
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================================================
          MODAL 3 : CRÉER UN NOUVEAU LIEU DE STOCKAGE
          ========================================================================== */}
      {showNewLocationModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">
                Créer un Nouveau Lieu de Stockage
              </h2>
              <button
                onClick={() => setShowNewLocationModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStorageLocation} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nom du lieu de stockage / Dépôt *
                </label>
                <input
                  type="text"
                  required
                  value={newLocName}
                  onChange={(e) => setNewLocName(e.target.value)}
                  placeholder="Ex: Dépôt Bloc Opératoire / Chambre Froide Vaccins"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Type de dépôt
                </label>
                <select
                  value={newLocType}
                  onChange={(e) =>
                    setNewLocType(e.target.value as StorageLocation['type'])
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  <option value="Dispensaire">Dispensaire</option>
                  <option value="Urgences">Urgences</option>
                  <option value="Hospitalisation">Hospitalisation</option>
                  <option value="Réserve Centrale">Réserve Centrale</option>
                  <option value="Chambre Froide">Chambre Froide</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Responsable du dépôt
                </label>
                <input
                  type="text"
                  value={newLocManager}
                  onChange={(e) => setNewLocManager(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewLocationModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Ajouter le lieu de stockage
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================================================
          MODAL 4 : MODIFIER UN MÉDICAMENT DU RÉFÉRENTIEL (& SES LOTS MULTI-DÉPÔTS)
          ========================================================================== */}
      {editingCatalogItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-xs font-mono font-semibold text-teal-700">
                  MODIFICATION FICHE MÉDICAMENT · {editingCatalogItem.id}
                </span>
                <h2 className="text-lg font-bold text-slate-900">
                  Modifier « {editingCatalogItem.name} »
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingCatalogItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedMedication} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nom commercial du médicament *
                  </label>
                  <input
                    type="text"
                    required
                    value={editMedName}
                    onChange={(e) => setEditMedName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Code CIP / Réf. *
                  </label>
                  <input
                    type="text"
                    required
                    value={editMedCodeCip}
                    onChange={(e) => setEditMedCodeCip(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    DCI (Molécule active) *
                  </label>
                  <input
                    type="text"
                    required
                    value={editMedDci}
                    onChange={(e) => setEditMedDci(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Forme & Dosage *
                  </label>
                  <input
                    type="text"
                    required
                    value={editMedForm}
                    onChange={(e) => setEditMedForm(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Classe thérapeutique
                  </label>
                  <select
                    value={editMedCategory}
                    onChange={(e) =>
                      setEditMedCategory(e.target.value as MedicationCategory)
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  >
                    <option value="Antibiotique">Antibiotique</option>
                    <option value="Antipaludique">Antipaludique</option>
                    <option value="Antalgique">Antalgique</option>
                    <option value="Cardiovasculaire">Cardiovasculaire</option>
                    <option value="Soluté / Perfusion">Soluté / Perfusion</option>
                    <option value="Pédiatrie">Pédiatrie</option>
                    <option value="Antidiabétique">Antidiabétique</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Seuil d’alerte stock bas (par dépôt)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editMedMinThreshold}
                    onChange={(e) =>
                      setEditMedMinThreshold(Number(e.target.value))
                    }
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <p className="text-[11px] text-slate-500">
                    Tarif par défaut actuel :{' '}
                    <strong className="font-mono text-slate-900">
                      {formatCFA(editMedPrice)}
                    </strong>
                  </p>
                </div>
              </div>

              {/* Types de prix de vente multiples (Modal Modifier) */}
              <div className="p-4 bg-teal-50/40 border border-teal-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-900 block">
                      Types de prix de vente ({editMedPriceTiers.length})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Ajoutez, modifiez ou supprimez les différents tarifs applicables à la vente.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditMedPriceTiers((prev) => {
                        const used = new Set(prev.map((p) => p.label.toLowerCase()));
                        const nextLabel =
                          PRICE_TYPE_SUGGESTIONS.find(
                            (s) => !used.has(s.toLowerCase())
                          ) || `Tarif ${prev.length + 1}`;
                        return [
                          ...prev,
                          {
                            id: `PT-EDIT-${Date.now()}-${prev.length + 1}`,
                            label: nextLabel,
                            unitPrice: editMedPrice || 1000,
                            isDefault: prev.length === 0,
                          },
                        ];
                      })
                    }
                    className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    + Ajouter un type de prix
                  </button>
                </div>

                <datalist id="gcsante-edit-price-type-suggestions">
                  {PRICE_TYPE_SUGGESTIONS.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>

                <div className="space-y-2">
                  <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[11px] font-semibold text-slate-500 px-1">
                    <div className="sm:col-span-5">Libellé du type de prix</div>
                    <div className="sm:col-span-4">Prix de vente (FCFA)</div>
                    <div className="sm:col-span-3 text-right">Par défaut</div>
                  </div>
                  {editMedPriceTiers.map((tier, idx) => (
                    <div
                      key={tier.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                    >
                      <div className="sm:col-span-5">
                        <input
                          type="text"
                          list="gcsante-edit-price-type-suggestions"
                          value={tier.label}
                          onChange={(e) => {
                            const copy = [...editMedPriceTiers];
                            copy[idx] = { ...copy[idx], label: e.target.value };
                            setEditMedPriceTiers(copy);
                          }}
                          placeholder="Ex: Prix Public, Assuré..."
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <input
                          type="number"
                          min={0}
                          step={50}
                          value={tier.unitPrice}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            const copy = [...editMedPriceTiers];
                            copy[idx] = { ...copy[idx], unitPrice: val };
                            setEditMedPriceTiers(copy);
                            if (tier.isDefault) {
                              setEditMedPrice(val);
                            }
                          }}
                          className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                      <div className="sm:col-span-3 flex items-center justify-end gap-2">
                        <label className="inline-flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                          <input
                            type="radio"
                            name="edit-med-default-price"
                            checked={Boolean(tier.isDefault)}
                            onChange={() => {
                              setEditMedPriceTiers((prev) =>
                                prev.map((item, i) => ({
                                  ...item,
                                  isDefault: i === idx,
                                }))
                              );
                              setEditMedPrice(tier.unitPrice);
                            }}
                            className="text-teal-700 focus:ring-teal-600"
                          />
                          <span>Défaut</span>
                        </label>
                        <button
                          type="button"
                          disabled={editMedPriceTiers.length <= 1}
                          onClick={() =>
                            setEditMedPriceTiers((prev) => {
                              const next = prev.filter((_, i) => i !== idx);
                              if (next.length > 0 && !next.some((t) => t.isDefault)) {
                                next[0] = { ...next[0], isDefault: true };
                                setEditMedPrice(next[0].unitPrice);
                              }
                              return next;
                            })
                          }
                          title="Retirer ce type de prix"
                          className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={editSyncPriceToBatches}
                  onChange={(e) => setEditSyncPriceToBatches(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>
                  Répercuter automatiquement le tarif par défaut et le seuil d’alerte sur tous les lots en stock de ce médicament
                </span>
              </label>

              {/* Fournisseurs & Prix d'achat multiples (Modal Modifier) */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-slate-800 block">
                      Fournisseurs & Prix d’achat ({editMedSuppliers.length})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Définissez un ou plusieurs fournisseurs avec leur prix d’achat unitaire respectif.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddSupplierInEditModal}
                    className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    + Ajouter un fournisseur
                  </button>
                </div>

                {editMedSuppliers.length === 0 ? (
                  <p className="text-xs text-slate-500 py-1">
                    Aucun fournisseur configuré pour ce médicament. Cliquez sur « + Ajouter un fournisseur ».
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[11px] font-semibold text-slate-500 px-1">
                      <div className="sm:col-span-6">Fournisseur</div>
                      <div className="sm:col-span-3">Prix d’achat (FCFA)</div>
                      <div className="sm:col-span-3">Réf. fournisseur</div>
                    </div>
                    {editMedSuppliers.map((supRow, idx) => (
                      <div
                        key={`${supRow.supplierId}-${idx}`}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                      >
                        <div className="sm:col-span-6">
                          <select
                            value={supRow.supplierId}
                            onChange={(e) => {
                              const picked = pharmacySuppliers.find(
                                (ps) => ps.id === e.target.value
                              );
                              const copy = [...editMedSuppliers];
                              copy[idx] = {
                                ...copy[idx],
                                supplierId: e.target.value,
                                supplierName: picked?.name || '',
                              };
                              setEditMedSuppliers(copy);
                            }}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                          >
                            {pharmacySuppliers.map((ps) => (
                              <option key={ps.id} value={ps.id}>
                                {ps.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <input
                            type="number"
                            min={1}
                            step={50}
                            value={supRow.purchasePrice}
                            onChange={(e) => {
                              const copy = [...editMedSuppliers];
                              copy[idx] = {
                                ...copy[idx],
                                purchasePrice: Number(e.target.value),
                              };
                              setEditMedSuppliers(copy);
                            }}
                            className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div className="sm:col-span-3 flex items-center gap-1">
                          <input
                            type="text"
                            value={supRow.supplierRef || ''}
                            onChange={(e) => {
                              const copy = [...editMedSuppliers];
                              copy[idx] = {
                                ...copy[idx],
                                supplierRef: e.target.value,
                              };
                              setEditMedSuppliers(copy);
                            }}
                            placeholder="Réf. article"
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setEditMedSuppliers((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            title="Retirer ce fournisseur"
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Lots associés dans les lieux de stockage */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-slate-800 block">
                      Lots rattachés par lieu de stockage ({editLinkedBatches.length})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Vous pouvez ajuster le dépôt, le N° de lot, la date de péremption ou la quantité en stock.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddBatchInEditModal}
                    className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                  >
                    + Ajouter un lot dans un dépôt
                  </button>
                </div>

                {editLinkedBatches.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    Aucun lot en stock pour ce médicament. Cliquez sur « + Ajouter un lot dans un dépôt » pour l’approvisionner.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[11px] font-semibold text-slate-500 px-1">
                      <div className="sm:col-span-5">Lieu de stockage</div>
                      <div className="sm:col-span-3">N° Lot</div>
                      <div className="sm:col-span-2">Péremption</div>
                      <div className="sm:col-span-2">Quantité</div>
                    </div>
                    {editLinkedBatches.map((batch, idx) => (
                      <div
                        key={batch.id}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                      >
                        <div className="sm:col-span-5">
                          <select
                            value={batch.storageLocation}
                            onChange={(e) => {
                              const copy = [...editLinkedBatches];
                              copy[idx] = {
                                ...copy[idx],
                                storageLocation: e.target.value,
                              };
                              setEditLinkedBatches(copy);
                            }}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                          >
                            {visibleStorageLocations.map((loc) => (
                              <option key={loc.id} value={loc.name}>
                                {loc.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <input
                            type="text"
                            value={batch.batchNumber}
                            onChange={(e) => {
                              const copy = [...editLinkedBatches];
                              copy[idx] = {
                                ...copy[idx],
                                batchNumber: e.target.value,
                              };
                              setEditLinkedBatches(copy);
                            }}
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <input
                            type="date"
                            value={batch.expiryDate}
                            onChange={(e) => {
                              const copy = [...editLinkedBatches];
                              copy[idx] = {
                                ...copy[idx],
                                expiryDate: e.target.value,
                              };
                              setEditLinkedBatches(copy);
                            }}
                            className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div className="sm:col-span-2 flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            value={batch.stockQuantity}
                            onChange={(e) => {
                              const copy = [...editLinkedBatches];
                              copy[idx] = {
                                ...copy[idx],
                                stockQuantity: Number(e.target.value),
                              };
                              setEditLinkedBatches(copy);
                            }}
                            className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setEditLinkedBatches((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            title="Supprimer ce lot"
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingCatalogItem(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Enregistrer les modifications
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================================================
          MODAL 5 : CONFIGURER LES LIEUX DE STOCKAGE AUTORISÉS (FACTURATION PHARMACIE)
          ========================================================================== */}
      {showStorageAccessModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Lieux de stockage autorisés — Facturation Pharmacie
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cochez un ou plusieurs lieux de stockage visibles pour chaque utilisateur du Service Facturation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStorageAccessModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {pharmacyBillingUsers.map((user) => {
                const userLocIds = user.allowedStorageLocationIds || [];
                const isCurrent = user.id === activeUser.id;
                return (
                  <div
                    key={user.id}
                    className={`p-4 rounded-xl border space-y-3 ${
                      isCurrent
                        ? 'border-teal-600 bg-teal-50/30'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {user.fullName}{' '}
                          {isCurrent && (
                            <span className="text-xs font-semibold text-teal-700">
                              (Poste actif)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          {user.counterLabel} ·{' '}
                          <strong className="text-slate-800">
                            {userLocIds.length} lieu(x) sélectionné(s)
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateUserStorageLocations(
                            user.id,
                            storageLocations.map((l) => l.id)
                          )
                        }
                        className="px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md whitespace-nowrap self-start sm:self-auto cursor-pointer"
                      >
                        Tout sélectionner
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {storageLocations.map((loc) => {
                        const checked = userLocIds.includes(loc.id);
                        const isOnlyOneLeft =
                          checked && userLocIds.length <= 1;
                        return (
                          <label
                            key={loc.id}
                            className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs transition-colors ${
                              checked
                                ? 'border-teal-600 bg-white text-slate-900'
                                : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300'
                            } ${
                              isOnlyOneLeft
                                ? 'cursor-not-allowed opacity-90'
                                : 'cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isOnlyOneLeft}
                              onChange={() =>
                                handleToggleUserStorageLocation(user, loc.id)
                              }
                              className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                            />
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-900 block leading-snug">
                                {loc.name}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {loc.id} · {loc.type}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <p className="text-xs text-slate-500">
                Les modifications s’appliquent immédiatement à la recherche et à la facturation.
              </p>
              <button
                type="button"
                onClick={() => setShowStorageAccessModal(false)}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
              >
                Valider et fermer
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal: Import Stock via Excel par lieu de stockage */}
      <PharmacyStockExcelImportModal
        isOpen={showExcelImportModal}
        onClose={() => setShowExcelImportModal(false)}
        defaultStorageLocation={excelImportDefaultLocation}
        visibleStorageLocations={visibleStorageLocations}
        medicationCatalog={medicationCatalog}
        medications={medications}
        suppliers={pharmacySuppliers}
        onConfirmImport={handleConfirmExcelImport}
      />

      {/* Modal: Scanner code barre / recherche par code patient */}
      <PharmacyPatientBarcodeModal
        isOpen={showPatientBarcodeModal}
        onClose={() => setShowPatientBarcodeModal(false)}
        patients={patients}
        onPatientResolved={handleBarcodeModalPatientResolved}
      />

      {/* Modal: Confirmation de suppression d'une facture non validée */}
      {deleteTargetInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4 text-red-700" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Supprimer la facture non validée
                  </h3>
                  <p className="text-[11px] font-mono text-slate-500">
                    {deleteTargetInvoice.id} · {deleteTargetInvoice.patientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTargetInvoice(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3 text-xs text-slate-700">
              <p>
                Cette facture est en statut <strong>Non validée</strong> et n’a
                pas été transmise au Service Caisse Pharmacie. Sa suppression
                est définitive.
              </p>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Patient :</span>
                  <span className="font-semibold text-slate-900">
                    {deleteTargetInvoice.patientName} (
                    {deleteTargetInvoice.patientId})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Lignes :</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {deleteTargetInvoice.items.length} médicament(s)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Net patient :</span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatCFA(deleteTargetInvoice.patientPayable)}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTargetInvoice(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg whitespace-nowrap cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteDraft}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Supprimer définitivement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Annulation d'une facture validée par le pharmacien */}
      {cancelTargetInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                  <Ban className="w-4 h-4 text-red-700" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Annuler la facture validée (Pharmacien)
                  </h3>
                  <p className="text-[11px] font-mono text-slate-500">
                    {cancelTargetInvoice.id} · {cancelTargetInvoice.patientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCancelTargetInvoice(null);
                  setCancelReasonInput('');
                }}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleConfirmCancelValidated();
              }}
            >
              <div className="p-6 space-y-4 text-xs text-slate-700">
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-950">
                  {cancelTargetInvoice.status === 'Payée & Délivrée' ? (
                    <span>
                      Cette facture a déjà été encaissée et délivrée (Reçu{' '}
                      <strong className="font-mono">
                        {cancelTargetInvoice.pharmacyReceiptId}
                      </strong>
                      ). Son annulation marquera la facture comme{' '}
                      <strong>Annulée</strong> dans le journal et réintégrera
                      automatiquement les quantités en stock.
                    </span>
                  ) : (
                    <span>
                      Cette facture validée est actuellement en attente au{' '}
                      <strong>Service Caisse Pharmacie</strong>. Son annulation
                      la retirera immédiatement de la caisse tout en conservant
                      sa trace dans le journal.
                    </span>
                  )}
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Patient :</span>
                    <span className="font-semibold text-slate-900">
                      {cancelTargetInvoice.patientName} (
                      {cancelTargetInvoice.patientId})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Montant brut :</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatCFA(cancelTargetInvoice.subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Net patient :</span>
                    <span className="font-mono font-bold text-slate-900">
                      {formatCFA(cancelTargetInvoice.patientPayable)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Pharmacien :</span>
                    <span className="font-medium text-teal-800">
                      {activeUser.fullName} ({activeUser.roleLabel})
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="cancel-invoice-reason"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    Motif d’annulation *
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Erreur de prescription',
                      'Modification d’ordonnance',
                      'Erreur de taux assurance',
                      'Patient n’a pas réglé en caisse',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCancelReasonInput(preset)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                          cancelReasonInput === preset
                            ? 'bg-teal-50 border-teal-500 text-teal-900'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <input
                    id="cancel-invoice-reason"
                    type="text"
                    required
                    value={cancelReasonInput}
                    onChange={(e) => setCancelReasonInput(e.target.value)}
                    placeholder="Saisissez le motif d’annulation..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
              </div>

              <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCancelTargetInvoice(null);
                    setCancelReasonInput('');
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  disabled={!cancelReasonInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  Confirmer l’annulation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
