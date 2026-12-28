import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  FileDown,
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
  HospitalService,
  InsuranceBordereau,
  InsuranceBordereauPayment,
  InsuranceProvider,
  ManualStockMovement,
  MedicationBatch,
  MedicationCatalogItem,
  MedicationCategory,
  MedicationPriceTier,
  MedicationSupplierPrice,
  MonthlyStockClosing,
  CashierSession,
  Patient,
  PharmacyInvoice,
  PharmacyReceipt,
  PharmacySubTab,
  PharmacySupplier,
  Practitioner,
  ServiceDotation,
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
import { PharmacyInsuranceBordereauView } from './PharmacyInsuranceBordereauView';
import { PharmacyServiceDotationsView } from './PharmacyServiceDotationsView';
import { CashierSessionPanel } from './CashierSessionPanel';
import { exportPharmacyInvoicesPdf } from '../utils/billingPdfExport';
import { StockExcelImportPayload } from '../utils/pharmacyExcelImport';
import {
  printThermalTicket80mm,
  resolveDocumentLayout,
} from '../utils/documentLayoutEngine';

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
  serviceDotations: ServiceDotation[];
  stockInventories: StockInventory[];
  monthlyStockClosings: MonthlyStockClosing[];
  manualStockMovements: ManualStockMovement[];
  pharmacyInvoices: PharmacyInvoice[];
  pharmacyReceipts: PharmacyReceipt[];
  cashierSessions?: CashierSession[];
  onOpenCashierSession?: (session: CashierSession) => void;
  onCloseCashierSession?: (
    sessionId: string,
    closingData: {
      closedAt: string;
      closedBy: string;
      closingNote?: string;
      receiptsCount: number;
      totalCollected: number;
      totalCash: number;
      totalMobileMoney: number;
      totalCard: number;
      totalBankOrCheck: number;
      expectedCashInDrawer: number;
      countedCashInDrawer: number;
      cashVariance: number;
    }
  ) => void;
  insuranceProviders: InsuranceProvider[];
  insuranceBordereaux: InsuranceBordereau[];
  dispensations: DispensationRecord[];
  patients: Patient[];
  practitioners: Practitioner[];
  hospitalServices: HospitalService[];
  onSaveDraftPharmacyInvoice: (invoice: PharmacyInvoice) => void;
  onEmitPharmacyInvoice: (invoice: PharmacyInvoice) => void;
  onValidatePharmacyInvoice: (invoiceId: string, validatedBy: string) => void;
  onDeletePharmacyInvoice: (invoiceId: string) => void;
  onCancelPharmacyInvoice: (
    invoiceId: string,
    cancelledBy: string,
    reason: string
  ) => void;
  onCancelPharmacyReceipt?: (
    receiptId: string,
    cancelledBy: string,
    reason: string
  ) => void;
  onSettlePharmacyInvoice: (
    invoiceId: string,
    receipt: PharmacyReceipt,
    dispensation: DispensationRecord
  ) => void;
  onCreateInsuranceBordereau: (bordereau: InsuranceBordereau) => void;
  onRecordInsuranceBordereauPayment: (
    bordereauId: string,
    payment: InsuranceBordereauPayment
  ) => void;
  onDeleteInsuranceBordereau: (bordereauId: string) => void;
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
  onCreateGoodsReceipt: (receipt: GoodsReceipt) => void;
  onValidateGoodsReceipt: (receiptId: string, validatedBy: string) => void;
  onDeleteGoodsReceipt: (receiptId: string) => void;
  onCreateStockTransfer: (transfer: StockTransfer) => void;
  onCreateServiceDotation: (dotation: ServiceDotation) => void;
  onCancelServiceDotation: (dotationId: string, cancelledBy: string) => void;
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
  serviceDotations,
  stockInventories,
  monthlyStockClosings,
  manualStockMovements,
  pharmacyInvoices,
  pharmacyReceipts,
  cashierSessions = [],
  onOpenCashierSession,
  onCloseCashierSession,
  insuranceProviders,
  insuranceBordereaux,
  dispensations,
  patients,
  practitioners,
  hospitalServices,
  onSaveDraftPharmacyInvoice,
  onEmitPharmacyInvoice,
  onValidatePharmacyInvoice,
  onDeletePharmacyInvoice,
  onCancelPharmacyInvoice,
  onCancelPharmacyReceipt,
  onSettlePharmacyInvoice,
  onCreateInsuranceBordereau,
  onRecordInsuranceBordereauPayment,
  onDeleteInsuranceBordereau,
  onRestockMedication,
  onAddMedicationBatch,
  onCreateCatalogMedication,
  onUpdateCatalogMedication,
  onAddStorageLocation,
  onAddPharmacySupplier,
  onCreateGoodsReceipt,
  onValidateGoodsReceipt,
  onDeleteGoodsReceipt,
  onCreateStockTransfer,
  onCreateServiceDotation,
  onCancelServiceDotation,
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
    activeUser.userRole === 'gerant' ||
    activeUser.userRole === 'admin';

  const activePharmacyCashierSession = useMemo(
    () =>
      cashierSessions.find(
        (s) =>
          s.pole === 'pharmacie' &&
          s.cashierId === activeUser.id &&
          s.status === 'Ouverte'
      ) || null,
    [cashierSessions, activeUser.id]
  );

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

  const [billPatientId, setBillPatientId] = useState<string>('');
  const [patientSearchInput, setPatientSearchInput] = useState<string>('');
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
  const [cashierNotice, setCashierNotice] = useState<string | null>(null);
  const [cancelTargetReceipt, setCancelTargetReceipt] =
    useState<PharmacyReceipt | null>(null);
  const [cancelReceiptReason, setCancelReceiptReason] = useState<string>('');

  const [billPrescriber, setBillPrescriber] = useState<string>('');
  const [prescriberSearchInput, setPrescriberSearchInput] = useState<string>('');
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
  const [medQuantityInput, setMedQuantityInput] = useState<string>('');
  const [multiStockFeedback, setMultiStockFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [showStorageAccessModal, setShowStorageAccessModal] =
    useState<boolean>(false);

  const PRICE_TYPE_SUGGESTIONS = [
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

  const getSecondaryPriceTiers = (
    cat?: MedicationCatalogItem | null,
    fallbackUnitPrice = 0
  ): MedicationPriceTier[] => {
    const raw = cat?.priceTiers;
    if (!Array.isArray(raw)) return [];
    const defaultPrice = Math.max(
      0,
      Number(cat?.defaultUnitPrice ?? fallbackUnitPrice) || 0
    );
    return raw
      .filter((t) => {
        if (!t || !t.label || !t.label.trim()) return false;
        const lower = t.label.trim().toLowerCase();
        if (lower === 'prix catalogue') return false;
        if (
          lower === 'prix public' &&
          (t.isDefault || Math.abs((Number(t.unitPrice) || 0) - defaultPrice) < 0.01)
        ) {
          return false;
        }
        if (
          t.isDefault &&
          Math.abs((Number(t.unitPrice) || 0) - defaultPrice) < 0.01
        ) {
          return false;
        }
        return true;
      })
      .map((t, idx) => ({
        id: t.id || `PT-${idx + 1}`,
        label: t.label.trim(),
        unitPrice: Math.max(0, Number(t.unitPrice) || 0),
        isDefault: false,
      }));
  };

  const getCatalogPriceTiers = (
    cat?: MedicationCatalogItem | null,
    fallbackUnitPrice = 0
  ): MedicationPriceTier[] => {
    const defaultPrice = Math.max(
      0,
      Number(cat?.defaultUnitPrice ?? fallbackUnitPrice) || 0
    );
    return [
      {
        id: 'catalog-default',
        label: 'Prix Catalogue',
        unitPrice: defaultPrice,
        isDefault: true,
      },
      ...getSecondaryPriceTiers(cat, fallbackUnitPrice),
    ];
  };

  const normalizePriceTiers = (
    secondaryTiers: MedicationPriceTier[],
    catalogDefaultPrice: number
  ): { tiers: MedicationPriceTier[]; defaultUnitPrice: number } => {
    const safeCatalogPrice = Math.max(0, Number(catalogDefaultPrice) || 0);
    const cleanedSecondary: MedicationPriceTier[] = secondaryTiers
      .filter(
        (t) =>
          t.label.trim().length > 0 &&
          t.label.trim().toLowerCase() !== 'prix catalogue' &&
          Number(t.unitPrice) >= 0
      )
      .map((t, idx) => ({
        id: t.id || `PT-${Date.now()}-${idx + 1}`,
        label: t.label.trim(),
        unitPrice: Math.max(0, Number(t.unitPrice) || 0),
        isDefault: false,
      }));
    return {
      tiers: [
        {
          id: 'catalog-default',
          label: 'Prix Catalogue',
          unitPrice: safeCatalogPrice,
          isDefault: true,
        },
        ...cleanedSecondary,
      ],
      defaultUnitPrice: safeCatalogPrice,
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
  const patientInputRef = useRef<HTMLInputElement>(null);
  const suppressNextPatientFocusRef = useRef<boolean>(false);
  const prescriberBoxRef = useRef<HTMLDivElement>(null);
  const medBoxRef = useRef<HTMLDivElement>(null);
  const medInputRef = useRef<HTMLInputElement>(null);
  const suppressNextMedFocusRef = useRef<boolean>(false);

  const focusPatientFieldCleanly = () => {
    window.setTimeout(() => {
      if (patientInputRef.current) {
        suppressNextPatientFocusRef.current = true;
        patientInputRef.current.focus();
      }
    }, 0);
  };

  useEffect(() => {
    if (activeSubTab === 'facturation' && facturationViewMode === 'nouveau') {
      const timer = window.setTimeout(() => {
        if (patientInputRef.current) {
          suppressNextPatientFocusRef.current = true;
          patientInputRef.current.focus();
        }
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [activeSubTab, facturationViewMode]);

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

  const selectedPatientForBilling = billPatientId
    ? patients.find((p) => p.id === billPatientId)
    : undefined;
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
    if (!value.trim()) {
      setBillPatientId('');
    }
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
        const appliedPriceLabel = chosenTier?.label || 'Prix Catalogue';
        const idx = updated.findIndex((i) => i.medicationId === slice.batch.id);
        if (idx > -1) {
          updated[idx] = {
            ...updated[idx],
            quantity: updated[idx].quantity + slice.qty,
            unitPrice: appliedUnitPrice,
            priceTypeLabel: appliedPriceLabel,
            purchasePrice: pInfo.purchasePrice,
            supplierName: pInfo.supplierName,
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
            posology: '',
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
    setMedQuantityInput('');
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

  const resetBillingFormFields = () => {
    setEditingDraftInvoiceId(null);
    setBillPatientId('');
    setPatientSearchInput('');
    setPatientDropdownOpen(false);
    setBillPrescriber('');
    setPrescriberSearchInput('');
    setPrescriberDropdownOpen(false);
    setDraftMedItems([]);
    setSelectedMedId('');
    setSelectedPriceTierId('');
    setMedSearchInput('');
    setMedDropdownOpen(false);
    setMedQuantityInput('');
    setMultiStockFeedback(null);
    setPatientScanFeedback(null);
  };

  const handleOpenNewInvoice = () => {
    resetBillingFormFields();
    setFacturationNotice(null);
    setFacturationViewMode('nouveau');
    focusPatientFieldCleanly();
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
      prescriberName: billPrescriber.trim(),
      billingAgentName: billingAgent,
      createdAt: existingDraft?.createdAt || nowStr,
      items: draftMedItems,
      subtotal: draftSubtotal,
      totalPurchaseCost: draftTotalPurchaseCost,
      grossMargin: draftGrossMargin,
      insuranceCoverageRate: coverageRate,
      insuranceAmount: draftInsuranceAmount,
      insuranceProvider: selectedPatientForBilling.insuranceProvider,
      insuranceNumber: selectedPatientForBilling.insuranceNumber,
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
    resetBillingFormFields();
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
    setSelectedPendingInvoiceId(validatedInvoice.id);
    setCashierAmountReceived(validatedInvoice.patientPayable);
    resetBillingFormFields();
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
    const cancelMsg = wasPaid
      ? `Facture validée N° ${cancelledId} (${cancelledPatient}) annulée par ${activeUser.fullName} (${activeUser.roleLabel}). Les quantités délivrées ont été réintégrées en stock.`
      : `Facture validée N° ${cancelledId} (${cancelledPatient}) annulée par ${activeUser.fullName} (${activeUser.roleLabel}) et retirée de la Caisse Pharmacie.`;
    if (activeSubTab === 'caisse') {
      setCashierPaymentSuccess(cancelMsg);
    } else {
      setFacturationNotice(cancelMsg);
    }
  };

  const handleOpenCancelReceiptModal = (rec: PharmacyReceipt) => {
    setCancelTargetReceipt(rec);
    setCancelReceiptReason('');
  };

  const handleConfirmCancelReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTargetReceipt || !onCancelPharmacyReceipt) return;
    const target = cancelTargetReceipt;
    const reasonText =
      cancelReceiptReason.trim() || 'Annulation du reçu en caisse';
    const cancelledBy = `${activeUser.fullName} (${activeUser.counterLabel})`;
    onCancelPharmacyReceipt(target.id, cancelledBy, reasonText);

    setCashierNotice(
      `Reçu ${target.id} (${target.patientName}) annulé. La facture ${target.pharmacyInvoiceId} repasse en attente de règlement et le stock a été réintégré.`
    );
    setSelectedPendingInvoiceId(target.pharmacyInvoiceId);
    const linkedInv = pharmacyInvoices.find(
      (inv) => inv.id === target.pharmacyInvoiceId
    );
    if (linkedInv) {
      setCashierAmountReceived(linkedInv.patientPayable);
    }
    setCancelTargetReceipt(null);
    setCancelReceiptReason('');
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
    if (!activePharmacyCashierSession) {
      setCashierPaymentError(
        'Ouvrez d’abord votre session de caisse pharmacie pour pouvoir enregistrer cet encaissement.'
      );
      return;
    }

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
      cashierId: activeUser.id,
      cashierSessionId: activePharmacyCashierSession.id,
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
    []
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
    setShowCreateMedicationModal(false);
    setNewMedName('');
    setNewMedDci('');
    setNewMedPrice(3500);
    setNewMedPriceTiers([]);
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
    setEditMedPriceTiers(getSecondaryPriceTiers(cat).map((t) => ({ ...t })));
    setEditMedPrice(cat.defaultUnitPrice);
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
    <div className="space-y-4">
      {/* Contextual Header per Sub-menu */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3.5 border-b border-slate-200">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {activeSubTab === 'facturation' &&
              (facturationViewMode === 'journal'
                ? 'Facturation Pharmacie'
                : 'Nouvelle facture')}
            {activeSubTab === 'caisse' && 'Caisse Pharmacie'}
            {activeSubTab === 'bon_reception' && 'Bons de réception'}
            {activeSubTab === 'mouvement_stock' && 'Mouvements inter-dépôts'}
            {activeSubTab === 'dotations_services' && 'Dotations services'}
            {activeSubTab === 'inventaire_stock' && 'Inventaire du stock'}
            {activeSubTab === 'cloture_mensuelle' && 'Clôture mensuelle'}
            {activeSubTab === 'journal_mouvements' && 'Journal des mouvements'}
            {activeSubTab === 'synthese_ventes' && 'Synthèse des ventes'}
            {activeSubTab === 'etat_stock' && 'État du stock'}
            {activeSubTab === 'liste_medicaments' && 'Liste des médicaments'}
            {activeSubTab === 'types_prix' && 'Types de prix'}
            {activeSubTab === 'bordereaux_assurances' &&
              'Bordereaux assurances'}
            {activeSubTab === 'lieux_stockage' && 'Lieux de stockage'}
          </h1>
        </div>

        {/* Contextual Action Buttons */}
        {activeSubTab === 'caisse' ? (
          <div className="text-xs text-slate-600 font-medium tabular-nums whitespace-nowrap shrink-0">
            {pendingPharmacyInvoices.length} facture(s) en attente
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
            <div className="space-y-4">
              {/* Synthèse chiffrée du Journal */}
              <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-slate-200">
                <div className="px-4 py-3">
                  <span className="text-[11px] font-medium text-slate-500">
                    Brouillons
                  </span>
                  <div className="flex items-baseline justify-between gap-2 mt-0.5">
                    <span className="text-lg font-bold font-mono tabular-nums text-slate-800">
                      {journalDraftInvoices.length}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {formatCFA(journalDraftAmount)}
                    </span>
                  </div>
                </div>
                <div className="px-4 py-3">
                  <span className="text-[11px] font-medium text-slate-500">
                    En attente Caisse
                  </span>
                  <div className="flex items-baseline justify-between gap-2 mt-0.5">
                    <span className="text-lg font-bold font-mono tabular-nums text-amber-700">
                      {journalPendingInvoices.length}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {formatCFA(journalPendingAmount)}
                    </span>
                  </div>
                </div>
                <div className="px-4 py-3">
                  <span className="text-[11px] font-medium text-slate-500">
                    Payées
                  </span>
                  <div className="flex items-baseline justify-between gap-2 mt-0.5">
                    <span className="text-lg font-bold font-mono tabular-nums text-emerald-700">
                      {journalPaidInvoices.length}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {formatCFA(journalPaidAmount)}
                    </span>
                  </div>
                </div>
                <div className="px-4 py-3">
                  <span className="text-[11px] font-medium text-slate-500">
                    Total validé (Net patient)
                  </span>
                  <div className="flex items-baseline justify-between gap-2 mt-0.5">
                    <span className="text-lg font-bold font-mono tabular-nums text-teal-800">
                      {formatCFA(journalTotalPatientPayable)}
                    </span>
                    {journalCancelledInvoices.length > 0 && (
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {journalCancelledInvoices.length} ann.
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Journal des Factures Pharmacie */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b border-slate-200 space-y-3">
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <h2 className="text-sm font-bold text-slate-900">
                      Factures ({filteredFacturationInvoices.length})
                    </h2>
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
                      <button
                        type="button"
                        disabled={filteredFacturationInvoices.length === 0}
                        onClick={() => {
                          const statusLabel =
                            invoiceJournalStatusFilter === 'DRAFT'
                              ? 'Non validees'
                              : invoiceJournalStatusFilter === 'PENDING'
                              ? 'En attente Caisse'
                              : invoiceJournalStatusFilter === 'PAID'
                              ? 'Payees & Delivrees'
                              : invoiceJournalStatusFilter === 'CANCELLED'
                              ? 'Annulees'
                              : 'Toutes';
                          const periodLabel =
                            invoiceJournalDateFrom || invoiceJournalDateTo
                              ? `${invoiceJournalDateFrom || 'Debut'} au ${
                                  invoiceJournalDateTo || "Aujourd'hui"
                                }`
                              : 'Toutes periodes';
                          exportPharmacyInvoicesPdf(
                            filteredFacturationInvoices,
                            documentHeaderConfig,
                            {
                              statusLabel,
                              periodLabel,
                              searchQuery:
                                invoiceJournalSearch.trim() || undefined,
                            }
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 ml-1 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        Exporter PDF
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
                          placeholder="N° facture, patient, code barre ou médicament..."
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
                                  {inv.prescriberName && (
                                    <div className="text-[11px] text-slate-500">
                                      {inv.prescriberName}
                                    </div>
                                  )}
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
                                          title="Annuler cette facture validée"
                                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                        >
                                          <Ban className="w-3.5 h-3.5" />
                                          Annuler
                                        </button>
                                      ) : null)}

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
                                              Médicament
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
                                                {it.posology && (
                                                  <div className="text-[11px] text-slate-500">
                                                    {it.posology}
                                                  </div>
                                                )}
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
                      ref={patientInputRef}
                      type="text"
                      autoComplete="off"
                      value={patientSearchInput}
                      onFocus={() => {
                        if (suppressNextPatientFocusRef.current) {
                          suppressNextPatientFocusRef.current = false;
                          return;
                        }
                        setPatientDropdownOpen(true);
                      }}
                      onClick={() => setPatientDropdownOpen(true)}
                      onChange={(e) => handlePatientSearchChange(e.target.value)}
                      onKeyDown={handlePatientSearchKeyDown}
                      placeholder="Code patient, code barre ou nom..."
                      className="w-full pl-8 pr-8 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {patientSearchInput && (
                      <button
                        type="button"
                        title="Effacer la recherche patient"
                        onClick={() => {
                          setBillPatientId('');
                          setPatientSearchInput('');
                          setPatientScanFeedback(null);
                          setPatientDropdownOpen(true);
                          patientInputRef.current?.focus();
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
                  Prescripteur (facultatif)
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    autoComplete="off"
                    value={prescriberSearchInput}
                    onFocus={() => setPrescriberDropdownOpen(true)}
                    onChange={(e) => {
                      setPrescriberSearchInput(e.target.value);
                      setBillPrescriber(e.target.value);
                      setPrescriberDropdownOpen(true);
                    }}
                    placeholder="Nom du médecin ou spécialité..."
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
                  Médicament & dépôt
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
                      autoComplete="off"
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
                    autoComplete="off"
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

              <div className="flex justify-end">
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
                    <th className="py-2.5 px-3">Médicament</th>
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
                          {item.posology && (
                            <div className="text-[11px] text-slate-500">
                              {item.posology}
                            </div>
                          )}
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
                    {billPrescriber || 'Non renseigné'}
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
                disabled={!selectedPatientForBilling || draftMedItems.length === 0}
                onClick={handleEmitMedicationInvoice}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Valider & Transmettre à la Caisse Pharmacie</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                disabled={!selectedPatientForBilling || draftMedItems.length === 0}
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
          SOUS-MENU 2 : CAISSE (Service Caisse Pharmacie & Reçus RPH — SANS FACTURATION NI ANNULATION)
          ========================================================================== */}
      {activeSubTab === 'caisse' && (
        <div className="space-y-6">
          {onOpenCashierSession && onCloseCashierSession && (
            <CashierSessionPanel
              pole="pharmacie"
              poleLabel="Caisse Pharmacie"
              activeUser={activeUser}
              sessions={cashierSessions}
              receipts={pharmacyReceipts.map((rec) => {
                const linked = pharmacyInvoices.find(
                  (inv) => inv.id === rec.pharmacyInvoiceId
                );
                return {
                  id: rec.id,
                  invoiceId: rec.pharmacyInvoiceId,
                  patientId: rec.patientId,
                  patientName: rec.patientName,
                  referenceCode: rec.referenceCode,
                  cashierId: rec.cashierId,
                  cashierSessionId: rec.cashierSessionId,
                  cashierName: rec.cashierName,
                  paymentMethod: rec.paymentMethod,
                  amountDue: rec.amountDue,
                  amountReceived: rec.amountReceived,
                  changeReturned: rec.changeReturned,
                  paidAt: rec.paidAt,
                  itemsSummary: rec.itemsSummary,
                  isCancelled:
                    rec.status === 'Annulé' || linked?.status === 'Annulée',
                };
              })}
              documentHeaderConfig={documentHeaderConfig}
              pendingInvoicesCount={pendingPharmacyInvoices.length}
              pendingInvoicesAmount={pendingPharmacyInvoices.reduce(
                (sum, inv) => sum + (Number(inv.patientPayable) || 0),
                0
              )}
              onOpenSession={onOpenCashierSession}
              onCloseSession={onCloseCashierSession}
            />
          )}

          {cashierNotice && (
            <div className="px-4 py-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-4 text-xs text-teal-950 no-print">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-medium">{cashierNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setCashierNotice(null)}
                className="text-teal-800 hover:text-teal-950 font-semibold shrink-0 cursor-pointer"
              >
                Fermer
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Queue of Pharmacy Invoices waiting at the Pharmacy Cashier (Read/Settle Only) */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    Factures à encaisser ({pendingPharmacyInvoices.length})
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
                      placeholder="Patient, code barre, N° facture..."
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
                      <div
                        key={inv.id}
                        onClick={() => {
                          setSelectedPendingInvoiceId(inv.id);
                          setCashierAmountReceived(inv.patientPayable);
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedPendingInvoiceId(inv.id);
                            setCashierAmountReceived(inv.patientPayable);
                          }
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
                      </div>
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
                        Transmis par : {activePendingInvoice.billingAgentName}
                        {activePendingInvoice.prescriberName
                          ? ` · Prescripteur : ${activePendingInvoice.prescriberName}`
                          : ''}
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

                  <div className="pt-3 border-t border-slate-200 space-y-2.5">
                    {!activePharmacyCashierSession && (
                      <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-[11px] font-medium text-amber-900">
                        Session de caisse fermée : ouvrez d’abord votre caisse
                        pharmacie ci-dessus pour valider cet encaissement.
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-slate-500">
                        Caissière : <strong>{pharmacyCashierName}</strong>
                        {activePharmacyCashierSession && (
                          <span className="ml-1.5 font-mono text-[11px] text-emerald-700">
                            · {activePharmacyCashierSession.id}
                          </span>
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={!activePharmacyCashierSession}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                      >
                        <Banknote className="w-4 h-4" />
                        Encaisser, Émettre le Reçu & Décrémenter les Stocks
                      </button>
                    </div>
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
                {pharmacyReceipts.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Aucun reçu émis pour le moment.
                  </div>
                ) : (
                  pharmacyReceipts.map((rec) => {
                    const isSelected = selectedReceipt?.id === rec.id;
                    const linked = pharmacyInvoices.find(
                      (inv) => inv.id === rec.pharmacyInvoiceId
                    );
                    const isRecCancelled =
                      rec.status === 'Annulé' || linked?.status === 'Annulée';
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => setSelectedReceiptId(rec.id)}
                        className={`w-full text-left p-4 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                          isSelected
                            ? isRecCancelled
                              ? 'bg-red-50/70'
                              : 'bg-teal-50/70'
                            : isRecCancelled
                            ? 'bg-red-50/20 hover:bg-red-50/40'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-mono font-bold tabular-nums ${
                                isRecCancelled
                                  ? 'text-red-700 line-through'
                                  : 'text-teal-800'
                              }`}
                            >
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
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            Caissière : <strong>{rec.cashierName}</strong>
                            {rec.cashierSessionId
                              ? ` · ${rec.cashierSessionId}`
                              : ''}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span
                            className={`text-sm font-bold font-mono tabular-nums ${
                              isRecCancelled
                                ? 'text-slate-400 line-through'
                                : 'text-emerald-700'
                            }`}
                          >
                            {formatCFA(rec.amountDue)}
                          </span>
                          <p
                            className={`text-[11px] mt-0.5 ${
                              isRecCancelled
                                ? 'text-red-700 font-semibold'
                                : 'text-slate-500'
                            }`}
                          >
                            {isRecCancelled ? 'Annulé' : 'Acquitté'}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              {selectedReceipt && (() => {
                const linkedInvoice = pharmacyInvoices.find(
                  (inv) => inv.id === selectedReceipt.pharmacyInvoiceId
                );
                const isSelectedReceiptCancelled =
                  selectedReceipt.status === 'Annulé' ||
                  linkedInvoice?.status === 'Annulée';
                const ticketHeaderConfig: DocumentHeaderConfig = {
                  ...documentHeaderConfig,
                  layout: {
                    ...resolveDocumentLayout(documentHeaderConfig),
                    paperFormat: '80mm',
                    orientation: 'portrait',
                    headerAlignment: 'centered',
                    showBorderFrame: false,
                    showPageNumber: false,
                  },
                };
                return (
                  <>
                    <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-2 no-print">
                      <div
                        className={`flex items-center gap-2 text-xs font-medium ${
                          isSelectedReceiptCancelled
                            ? 'text-red-700'
                            : 'text-emerald-800'
                        }`}
                      >
                        {isSelectedReceiptCancelled ? (
                          <Ban className="w-4 h-4 text-red-600 shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        <span>
                          Ticket 80 mm :{' '}
                          <strong className="font-mono">
                            {selectedReceipt.id}
                          </strong>
                          {isSelectedReceiptCancelled ? ' (Annulé)' : ''}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {!isSelectedReceiptCancelled &&
                          onCancelPharmacyReceipt && (
                            <button
                              type="button"
                              onClick={() =>
                                handleOpenCancelReceiptModal(selectedReceipt)
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-300 hover:bg-red-50 rounded-lg cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5 shrink-0" />
                              Annuler le reçu
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() =>
                            printThermalTicket80mm(documentHeaderConfig)
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5 shrink-0" />
                          Imprimer Ticket 80 mm
                        </button>
                      </div>
                    </div>

                    <div className="bg-slate-100/80 border border-slate-200 rounded-xl py-6 px-4 flex justify-center print:bg-white print:border-0 print:p-0">
                      <div
                        id="printable-document"
                        className="thermal-ticket-80mm w-[302px] max-w-full bg-white border border-dashed border-slate-400 shadow-sm px-4 py-5 space-y-3 text-[11px] leading-snug text-slate-900"
                      >
                        <PrintableDocumentHeader
                          config={ticketHeaderConfig}
                          serviceSubtitle={
                            documentHeaderConfig.pharmacyCashierHeaderNote
                          }
                          documentTitle={`TICKET REÇU ${selectedReceipt.id}`}
                          documentDateLabel={`Le ${selectedReceipt.paidAt}`}
                        />

                        {isSelectedReceiptCancelled && (
                          <div className="border-2 border-dashed border-red-600 bg-red-50 px-2.5 py-2 text-center space-y-0.5 text-[10px]">
                            <p className="font-bold uppercase tracking-wider text-red-700">
                              {linkedInvoice?.status === 'Annulée'
                                ? 'FACTURE & REÇU ANNULÉS'
                                : 'REÇU ANNULÉ'}
                            </p>
                            {(selectedReceipt.cancelledAt ||
                              linkedInvoice?.cancelledAt) && (
                              <p className="font-mono text-red-700">
                                Le{' '}
                                {selectedReceipt.cancelledAt ||
                                  linkedInvoice?.cancelledAt}
                              </p>
                            )}
                            {(selectedReceipt.cancellationReason ||
                              linkedInvoice?.cancellationReason) && (
                              <p className="text-red-800">
                                Motif :{' '}
                                {selectedReceipt.cancellationReason ||
                                  linkedInvoice?.cancellationReason}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="space-y-1 font-mono text-[10px]">
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Facture :</span>
                            <span className="font-semibold text-slate-900">
                              {selectedReceipt.pharmacyInvoiceId}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Réf. :</span>
                            <span className="text-slate-900">
                              {selectedReceipt.referenceCode}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Patient :</span>
                            <span className="font-semibold text-right text-slate-900 truncate">
                              {selectedReceipt.patientName}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Dossier :</span>
                            <span className="text-slate-900">
                              {selectedReceipt.patientId}
                            </span>
                          </div>
                          {selectedReceipt.cashierName && (
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-500">Caissière :</span>
                              <span className="text-right text-slate-900 truncate">
                                {selectedReceipt.cashierName}
                              </span>
                            </div>
                          )}
                          {selectedReceipt.cashierSessionId && (
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-500">Session :</span>
                              <span className="text-right text-slate-900">
                                {selectedReceipt.cashierSessionId}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="border-t border-dashed border-slate-400 pt-2">
                          {linkedInvoice && linkedInvoice.items.length > 0 ? (
                            <table className="w-full text-[10px] font-mono border-collapse">
                              <thead>
                                <tr className="border-b border-dashed border-slate-300 text-slate-500">
                                  <th className="py-1 text-left font-semibold">
                                    Désignation
                                  </th>
                                  <th className="py-1 text-center font-semibold w-8">
                                    Qté
                                  </th>
                                  <th className="py-1 text-right font-semibold">
                                    Montant
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-dotted divide-slate-200">
                                {linkedInvoice.items.map((item, idx) => (
                                  <tr key={`${item.medicationId}-${idx}`}>
                                    <td className="py-1 pr-1 align-top">
                                      <div className="font-semibold text-slate-900">
                                        {item.medicationName}
                                      </div>
                                      <div className="text-[9px] text-slate-500">
                                        {formatCFA(item.unitPrice)} / u.
                                      </div>
                                    </td>
                                    <td className="py-1 text-center align-top tabular-nums">
                                      {item.quantity}
                                    </td>
                                    <td className="py-1 text-right align-top tabular-nums font-semibold whitespace-nowrap">
                                      {formatCFA(item.unitPrice * item.quantity)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          ) : (
                            <div className="text-[10px] space-y-1">
                              <span className="font-semibold text-slate-700 block">
                                Détail articles :
                              </span>
                              <p className="text-slate-900">
                                {selectedReceipt.itemsSummary}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="border-t border-dashed border-slate-400 pt-2 space-y-1 font-mono tabular-nums text-[10px]">
                          {linkedInvoice && (
                            <>
                              <div className="flex justify-between">
                                <span className="text-slate-600">Sous-total :</span>
                                <span>{formatCFA(linkedInvoice.subtotal)}</span>
                              </div>
                              {linkedInvoice.insuranceAmount > 0 && (
                                <div className="flex justify-between text-slate-600">
                                  <span>
                                    Assurance ({linkedInvoice.insuranceCoverageRate}
                                    %) :
                                  </span>
                                  <span>
                                    -{formatCFA(linkedInvoice.insuranceAmount)}
                                  </span>
                                </div>
                              )}
                            </>
                          )}
                          <div className="flex justify-between items-baseline border-y border-dashed border-slate-400 py-1.5 text-[12px] font-bold text-slate-900">
                            <span>NET PAYÉ</span>
                            <span>{formatCFA(selectedReceipt.amountDue)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-600">Mode :</span>
                            <span className="font-semibold">
                              {selectedReceipt.paymentMethod}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-600">Reçu :</span>
                            <span>
                              {formatCFA(selectedReceipt.amountReceived)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-600">Monnaie :</span>
                            <span className="font-semibold">
                              {formatCFA(selectedReceipt.changeReturned)}
                            </span>
                          </div>
                        </div>

                        <div className="border-t border-dashed border-slate-400 pt-2.5 text-center space-y-1">
                          <p className="font-bold text-[10px] uppercase tracking-wider text-slate-800">
                            Merci de votre confiance
                          </p>
                          {documentHeaderConfig.footerLegalNote && (
                            <p className="text-[9px] text-slate-500 leading-tight">
                              {documentHeaderConfig.footerLegalNote}
                            </p>
                          )}
                          <p className="text-[9px] font-mono text-slate-400 pt-1">
                            Format Ticket 80 mm · Visa Caisse
                          </p>
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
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
          <div className="grid grid-cols-3 bg-white border border-slate-200 rounded-xl divide-x divide-slate-200">
            <div className="px-4 py-3">
              <span className="text-[11px] text-slate-500 block">Périmés</span>
              <span className="text-lg font-bold font-mono tabular-nums text-red-700">
                {expiredCount}
              </span>
            </div>

            <div className="px-4 py-3">
              <span className="text-[11px] text-slate-500 block">
                Bientôt périmés (&le; 45 j.)
              </span>
              <span className="text-lg font-bold font-mono tabular-nums text-amber-700">
                {nearExpiryCount}
              </span>
            </div>

            <div className="px-4 py-3">
              <span className="text-[11px] text-slate-500 block">
                Stock bas
              </span>
              <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                {lowStockCount}
              </span>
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
                          {del.patientId}
                          {del.prescriberName
                            ? ` · Prescrit par ${del.prescriberName}`
                            : ''}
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
          onValidateGoodsReceipt={onValidateGoodsReceipt}
          onDeleteGoodsReceipt={onDeleteGoodsReceipt}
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
          SOUS-MENU : DOTATIONS DES SERVICES (Allocation Médicaments & Suivi Période)
          ========================================================================== */}
      {activeSubTab === 'dotations_services' && (
        <PharmacyServiceDotationsView
          activeUser={activeUser}
          documentHeaderConfig={documentHeaderConfig}
          hospitalServices={hospitalServices}
          practitioners={practitioners}
          medications={medications}
          visibleStorageLocations={visibleStorageLocations}
          serviceDotations={serviceDotations}
          onCreateServiceDotation={onCreateServiceDotation}
          onCancelServiceDotation={onCancelServiceDotation}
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
          serviceDotations={serviceDotations}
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
          pharmacyReceipts={pharmacyReceipts}
        />
      )}

      {/* ==========================================================================
          SOUS-MENU 4 : LISTE MÉDICAMENTS (Référentiel & Création de Médicaments)
          ========================================================================== */}
      {activeSubTab === 'liste_medicaments' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-900">
              Médicaments ({filteredCatalog.length})
            </h2>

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
                  <th className="py-3 px-4">Code CIP</th>
                  <th className="py-3 px-4">Médicament</th>
                  <th className="py-3 px-4">Fournisseurs</th>
                  <th className="py-3 px-4">Stock par dépôt</th>
                  <th className="py-3 px-4 text-right">Stock total</th>
                  <th className="py-3 px-4 text-right">Prix de vente</th>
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

      {activeSubTab === 'bordereaux_assurances' && (
        <PharmacyInsuranceBordereauView
          activeUser={activeUser}
          documentHeaderConfig={documentHeaderConfig}
          insuranceProviders={insuranceProviders}
          patients={patients}
          pharmacyInvoices={pharmacyInvoices}
          bordereaux={insuranceBordereaux}
          onCreateBordereau={onCreateInsuranceBordereau}
          onRecordPayment={onRecordInsuranceBordereauPayment}
          onDeleteBordereau={onDeleteInsuranceBordereau}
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
                <h2 className="text-sm font-bold text-slate-900">
                  Dépôts ({visibleStorageLocations.length}/{storageLocations.length})
                </h2>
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
                <h3 className="text-sm font-bold text-slate-900">
                  {selectedStorageLocName || visibleStorageLocations[0]?.name}
                </h3>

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
                    Prix Catalogue (Par défaut) (FCFA) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    required
                    value={newMedPrice}
                    onChange={(e) => setNewMedPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono font-semibold border border-teal-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Seul prix appliqué par défaut en stock et à la facturation.
                  </p>
                </div>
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
              </div>

              {/* Autres types de prix de vente (Création — jamais par défaut) */}
              <div className="p-4 bg-teal-50/40 border border-teal-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-900 block">
                      Autres types de prix ({newMedPriceTiers.length})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Optionnels et jamais par défaut (ex : Assuré, Mutualiste, Urgences, Social).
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
                            isDefault: false,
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

                {newMedPriceTiers.length === 0 ? (
                  <p className="text-[11px] text-slate-500 italic">
                    Aucun autre type de prix ajouté. Seul le Prix Catalogue ({formatCFA(newMedPrice)}) s’appliquera par défaut.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[11px] font-semibold text-slate-500 px-1">
                      <div className="sm:col-span-5">Libellé du type de prix</div>
                      <div className="sm:col-span-4">Prix de vente (FCFA)</div>
                      <div className="sm:col-span-3 text-right">Statut</div>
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
                            placeholder="Ex: Assuré, Urgences, Social..."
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
                              const copy = [...newMedPriceTiers];
                              copy[idx] = {
                                ...copy[idx],
                                unitPrice: Number(e.target.value),
                              };
                              setNewMedPriceTiers(copy);
                            }}
                            className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div className="sm:col-span-3 flex items-center justify-end gap-2">
                          <span className="text-[11px] text-slate-500">
                            Non par défaut
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setNewMedPriceTiers((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            title="Retirer ce type de prix"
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
                    Prix Catalogue (Par défaut) (FCFA) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    required
                    value={editMedPrice}
                    onChange={(e) => setEditMedPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono font-semibold border border-teal-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Seul prix appliqué par défaut en stock et à la facturation.
                  </p>
                </div>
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
              </div>

              {/* Autres types de prix (Modal Modifier — jamais par défaut) */}
              <div className="p-4 bg-teal-50/40 border border-teal-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-900 block">
                      Autres types de prix ({editMedPriceTiers.length})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Optionnels et jamais par défaut. Le Prix Catalogue ci-dessus reste toujours le prix par défaut.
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
                            isDefault: false,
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

                {editMedPriceTiers.length === 0 ? (
                  <p className="text-[11px] text-slate-500 italic">
                    Aucun autre type de prix configuré. Seul le Prix Catalogue ({formatCFA(editMedPrice)}) s’applique par défaut.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[11px] font-semibold text-slate-500 px-1">
                      <div className="sm:col-span-5">Libellé du type de prix</div>
                      <div className="sm:col-span-4">Prix de vente (FCFA)</div>
                      <div className="sm:col-span-3 text-right">Statut</div>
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
                            placeholder="Ex: Assuré, Urgences, Social..."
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
                              const copy = [...editMedPriceTiers];
                              copy[idx] = {
                                ...copy[idx],
                                unitPrice: Number(e.target.value),
                              };
                              setEditMedPriceTiers(copy);
                            }}
                            className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div className="sm:col-span-3 flex items-center justify-end gap-2">
                          <span className="text-[11px] text-slate-500">
                            Non par défaut
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setEditMedPriceTiers((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            title="Retirer ce type de prix"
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

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={editSyncPriceToBatches}
                  onChange={(e) => setEditSyncPriceToBatches(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>
                  Répercuter automatiquement le Prix Catalogue (par défaut) et le seuil d’alerte sur tous les lots en stock de ce médicament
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
                    Annuler la facture validée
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
                    <span className="text-slate-500">Demandé par :</span>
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

      {/* Confirmation Modal: Cancel Pharmacy Cashier Receipt */}
      {cancelTargetReceipt && (() => {
        const linkedSession = cancelTargetReceipt.cashierSessionId
          ? cashierSessions.find(
              (s) => s.id === cancelTargetReceipt.cashierSessionId
            )
          : undefined;
        const isClosedSession = linkedSession?.status === 'Clôturée';
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 no-print">
            <form
              onSubmit={handleConfirmCancelReceipt}
              className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Ban className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Annuler le reçu {cancelTargetReceipt.id}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {cancelTargetReceipt.patientName} · Facture{' '}
                      <span className="font-mono">
                        {cancelTargetReceipt.pharmacyInvoiceId}
                      </span>{' '}
                      ·{' '}
                      <strong className="font-mono">
                        {formatCFA(cancelTargetReceipt.amountDue)}
                      </strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelTargetReceipt(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-xs text-slate-700 leading-relaxed">
                  L’annulation marquera ce reçu comme <strong>Annulé</strong>,
                  déduira le montant ({formatCFA(cancelTargetReceipt.amountDue)}
                  ) des encaissements, réintégrera les quantités délivrées en
                  stock et replacera la facture{' '}
                  <strong className="font-mono">
                    {cancelTargetReceipt.pharmacyInvoiceId}
                  </strong>{' '}
                  en statut <strong>En attente Caisse Pharmacie</strong>.
                </p>

                {isClosedSession && (
                  <div className="px-3 py-2 bg-amber-50 border border-amber-300 rounded-lg text-[11px] text-amber-900">
                    Attention : ce reçu est rattaché à une session déjà clôturée
                    ({linkedSession?.id}). L’annulation sera tracée dans le
                    journal des reçus.
                  </div>
                )}

                <div>
                  <label
                    htmlFor="cancel-pharmacy-receipt-reason"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Motif d’annulation (optionnel)
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[
                      'Erreur de mode de paiement',
                      'Erreur de montant saisi',
                      'Double encaissement',
                      'Remboursement patient',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCancelReceiptReason(preset)}
                        className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                          cancelReceiptReason === preset
                            ? 'bg-red-50 border-red-400 text-red-800'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <textarea
                    id="cancel-pharmacy-receipt-reason"
                    rows={2}
                    value={cancelReceiptReason}
                    onChange={(e) => setCancelReceiptReason(e.target.value)}
                    placeholder="Ex. : Erreur de mode de paiement, erreur de saisie..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCancelTargetReceipt(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Conserver le reçu
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  Confirmer l’annulation
                </button>
              </div>
            </form>
          </div>
        );
      })()}
    </div>
  );
};
