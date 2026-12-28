export type NavigationTab =
  | 'dashboard'
  | 'patients'
  | 'admissions'
  | 'appointments'
  | 'billing_cashier'
  | 'pharmacy'
  | 'messaging'
  | 'doctors'
  | 'services'
  | 'users'
  | 'settings';

export type OperationalUserRole = 'gerant' | 'pharmacie' | 'pgp' | 'caissiere';

export type UserRole = 'admin' | OperationalUserRole;

export type UserPole = 'admin' | 'gerant' | 'bureau_entree' | 'pharmacie';

export type UserService = 'all' | 'facturation' | 'caisse' | 'stock';

export type BureauEntreeSubTab = 'facturation' | 'caisse' | 'actes';

export type PharmacySubTab =
  | 'facturation'
  | 'caisse'
  | 'bon_reception'
  | 'mouvement_stock'
  | 'dotations_services'
  | 'inventaire_stock'
  | 'cloture_mensuelle'
  | 'journal_mouvements'
  | 'synthese_ventes'
  | 'etat_stock'
  | 'liste_medicaments'
  | 'types_prix'
  | 'bordereaux_assurances'
  | 'lieux_stockage';

export interface ManagedUserAccount {
  id: string;
  fullName: string;
  email: string;
  userRole: OperationalUserRole;
  pole: 'gerant' | 'bureau_entree' | 'pharmacie';
  service: 'all' | 'facturation' | 'caisse' | 'stock';
  counterLabel: string;
  allowedStorageLocationIds: string[];
  active: boolean;
  createdAt: string;
}

export interface AuthenticatedSession {
  token: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: 'admin' | 'user';
    userRole: UserRole;
    pole: UserPole;
    service: UserService;
    counterLabel: string;
    allowedStorageLocationIds?: string[];
  };
}

export interface ActiveUserProfile {
  id: string;
  fullName: string;
  userRole: UserRole;
  roleLabel: string;
  pole: UserPole;
  poleLabel: string;
  service: UserService;
  serviceLabel: string;
  counterLabel: string;
  roleTitle: string;
  permissionsSummary: string;
  allowedStorageLocationIds?: string[];
}

export type DocumentPaperFormat = 'A4' | 'A5' | '80mm';
export type DocumentOrientation = 'portrait' | 'landscape';
export type DocumentAccentTheme = 'teal' | 'blue' | 'slate' | 'emerald';

export interface DocumentLayoutConfig {
  paperFormat: DocumentPaperFormat;
  orientation: DocumentOrientation;
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  fontScale: 90 | 100 | 110;
  accentTheme: DocumentAccentTheme;
  headerAlignment: 'split' | 'centered';
  showBorderFrame: boolean;
  showPageNumber: boolean;
}

export interface DocumentHeaderConfig {
  ministryHeader: string;
  facilityName: string;
  facilitySubtitle: string;
  address: string;
  phoneStandard: string;
  phoneEmergency: string;
  email: string;
  licenseNumber: string;
  admissionHeaderNote: string;
  centralCashierHeaderNote: string;
  pharmacyCashierHeaderNote: string;
  footerLegalNote: string;
  showMinistryLine: boolean;
  showLogoBadge: boolean;
  logoAcronym: string;
  layout?: DocumentLayoutConfig;
}

export interface InsuranceProvider {
  id: string;
  name: string;
  code?: string;
  defaultCoverageRate: number; // 0 to 100
  phone?: string;
  email?: string;
  active: boolean;
}

export interface InsuranceChangeRecord {
  date: string;
  previousProvider: string;
  newProvider: string;
  previousCoverageRate: number;
  newCoverageRate: number;
  previousNumber: string;
  newNumber: string;
  reason?: string;
  changedBy?: string;
}

export interface VitalSigns {
  bp: string;
  heartRate: number;
  temperature: number;
  spo2: number;
  weight: number;
  height?: number; // cm
  respiratoryRate?: number; // cpm
  bloodGlucose?: number; // g/L
  recordedBy?: string;
  notes?: string;
  recordedAt: string;
}

export interface Patient {
  id: string;
  barcode?: string;
  fullName: string;
  birthDate: string;
  gender: 'F' | 'M';
  bloodGroup: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
  phone: string;
  email: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  insuranceProvider: string;
  insuranceNumber: string;
  coverageRate: number; // 0 to 100
  insuranceHistory?: InsuranceChangeRecord[];
  allergies: string[];
  chronicConditions: string[];
  vitals: VitalSigns;
  vitalsHistory?: VitalSigns[];
  lastVisit: string;
  status: 'Actif' | 'Hospitalisé' | 'En consultation';
  clinicalNotes: {
    date: string;
    doctor: string;
    specialty: string;
    summary: string;
  }[];
}

export type AdmissionDepartment = string;

export interface HospitalService {
  id: string;
  name: string;
  code: string;
  description?: string;
  headDoctor?: string;
  bedCapacity?: number;
  active: boolean;
}

export interface AdmissionServiceStay {
  id: string;
  department: AdmissionDepartment;
  roomBed: string;
  attendingDoctor: string;
  entryDate: string; // YYYY-MM-DD
  entryTime: string; // HH:mm
  exitDate?: string; // YYYY-MM-DD
  exitTime?: string; // HH:mm
  status: 'En cours' | 'Sortie validée' | 'Transféré';
  notes?: string;
}

export interface Admission {
  id: string;
  patientId: string;
  patientName: string;
  patientBirthDate: string;
  patientGender: 'F' | 'M';
  bloodGroup: string;
  admissionDate: string;
  admissionTime: string;
  type: 'Hospitalisation' | 'Urgence' | 'Observation' | 'Ambulatoire';
  department: AdmissionDepartment;
  roomBed: string;
  attendingDoctor: string;
  reason: string;
  diagnosis: string;
  vitalsOnEntry: {
    bp: string;
    pulse: number;
    temp: number;
    spo2: number;
    weight: number;
  };
  insuranceInfo: string;
  emergencyContact: string;
  status: 'En cours' | 'Sortie validée' | 'Transféré';
  dischargeDate?: string;
  serviceStays?: AdmissionServiceStay[];
  notes: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  doctorName: string;
  specialty: string;
  date: string;
  time: string;
  durationMinutes: number;
  channel: 'Portail en ligne' | 'Accueil clinique' | 'Téléphone';
  reason: string;
  status: 'Confirmé' | 'Salle d\'attente' | 'En consultation' | 'Terminé' | 'Annulé';
  fee: number;
  isBillable?: boolean;
}

export type MedicalActCategory = string;

export interface MedicalCatalogAct {
  code: string;
  label: string;
  category: MedicalActCategory;
  defaultPrice: number;
}

export interface InvoiceItem {
  code: string;
  label: string;
  category: MedicalActCategory;
  quantity: number;
  unitPrice: number;
}

export interface Invoice {
  id: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  createdAt: string;
  items: InvoiceItem[];
  subtotal: number;
  insuranceCoverageRate: number;
  insuranceAmount: number;
  patientPayable: number;
  status: 'En attente caisse' | 'Payée' | 'Annulée';
  receiptId?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancellationReason?: string;
}

export interface Receipt {
  id: string;
  invoiceId: string;
  patientId: string;
  patientName: string;
  paidAt: string;
  paymentMethod: 'Espèces' | 'Carte Bancaire' | 'Mobile Money' | 'Virement / Chèque';
  amountDue: number;
  amountReceived: number;
  changeReturned: number;
  cashierId?: string;
  cashierSessionId?: string;
  cashierName: string;
  referenceCode: string;
  itemsSummary: string;
  status?: 'Valide' | 'Annulé';
  cancelledAt?: string;
  cancelledBy?: string;
  cancellationReason?: string;
}

export type CashierSessionPole = 'bureau_entree' | 'pharmacie';

export interface CashierSession {
  id: string;
  pole: CashierSessionPole;
  cashierId: string;
  cashierName: string;
  counterLabel: string;
  status: 'Ouverte' | 'Clôturée';
  openedAt: string;
  openingFloat: number;
  openingNote?: string;
  closedAt?: string;
  closedBy?: string;
  closingNote?: string;
  receiptsCount: number;
  totalCollected: number;
  totalCash: number;
  totalMobileMoney: number;
  totalCard: number;
  totalBankOrCheck: number;
  expectedCashInDrawer: number;
  countedCashInDrawer?: number;
  cashVariance?: number;
}

export type MedicationCategory =
  | 'Antibiotique'
  | 'Antalgique'
  | 'Antipaludique'
  | 'Cardiovasculaire'
  | 'Soluté / Perfusion'
  | 'Pédiatrie'
  | 'Antidiabétique';

export interface StorageLocation {
  id: string;
  name: string;
  type: 'Dispensaire' | 'Urgences' | 'Hospitalisation' | 'Réserve Centrale' | 'Chambre Froide';
  manager: string;
}

export interface PharmacySupplier {
  id: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
}

export interface MedicationSupplierPrice {
  supplierId: string;
  supplierName: string;
  purchasePrice: number; // Prix d'achat unitaire (FCFA)
  supplierRef?: string;
  leadTimeDays?: number;
}

export interface MedicationPriceTier {
  id: string;
  label: string; // Ex: "Prix Public", "Assuré / Tiers Payant", "Urgences", "Social"
  unitPrice: number; // Prix de vente unitaire (FCFA)
  isDefault?: boolean;
}

export interface MedicationCatalogItem {
  id: string;
  codeCip: string;
  name: string;
  dci: string;
  formDosage: string;
  category: MedicationCategory;
  defaultUnitPrice: number;
  defaultMinThreshold: number;
  priceTiers?: MedicationPriceTier[];
  suppliers?: MedicationSupplierPrice[];
}

export interface MedicationBatch {
  id: string;
  catalogId?: string;
  codeCip: string;
  name: string;
  dci: string;
  formDosage: string;
  category: MedicationCategory;
  batchNumber: string;
  expiryDate: string; // YYYY-MM-DD
  stockQuantity: number;
  minThreshold: number;
  unitPrice: number;
  purchasePrice?: number;
  supplierId?: string;
  supplierName?: string;
  storageLocation: string;
}

export interface GoodsReceiptItem {
  catalogId: string;
  codeCip: string;
  medicationName: string;
  dci: string;
  batchNumber: string;
  expiryDate: string; // YYYY-MM-DD
  storageLocation: string;
  quantityReceived: number;
  purchasePrice: number;
  lineTotal: number;
}

export interface GoodsReceipt {
  id: string;
  receiptDate: string; // YYYY-MM-DD HH:mm
  supplierId: string;
  supplierName: string;
  deliveryNoteRef: string;
  storageLocation: string;
  receivedBy: string;
  notes?: string;
  items: GoodsReceiptItem[];
  totalPurchaseAmount: number;
  status: 'En attente de validation' | 'Validé & Entré en stock';
  validatedAt?: string;
  validatedBy?: string;
  syncSupplierPrice?: boolean;
}

export interface StockTransferItem {
  sourceMedicationId: string;
  catalogId?: string;
  codeCip: string;
  medicationName: string;
  dci: string;
  formDosage: string;
  category: MedicationCategory;
  batchNumber: string;
  expiryDate: string; // YYYY-MM-DD
  quantityTransferred: number;
  unitPrice: number;
  purchasePrice: number;
  supplierId?: string;
  supplierName?: string;
}

export interface StockTransfer {
  id: string;
  transferDate: string; // YYYY-MM-DD HH:mm
  sourceLocation: string;
  destinationLocation: string;
  reference?: string;
  reason: string;
  initiatedBy: string;
  items: StockTransferItem[];
  totalQuantity: number;
  totalPurchaseValue: number;
  status: 'Validé & Transféré';
}

export interface ServiceDotationItem {
  sourceMedicationId: string;
  catalogId?: string;
  codeCip: string;
  medicationName: string;
  dci: string;
  formDosage: string;
  category: MedicationCategory;
  batchNumber: string;
  expiryDate: string; // YYYY-MM-DD
  quantity: number;
  unitPrice: number;
  purchasePrice: number;
}

export interface ServiceDotation {
  id: string;
  dotationDate: string; // YYYY-MM-DD
  dotationTime?: string; // HH:mm
  periodLabel: string; // YYYY-MM
  serviceId: string;
  serviceName: string;
  sourceLocation: string;
  requestedBy?: string;
  deliveredBy: string;
  notes?: string;
  items: ServiceDotationItem[];
  totalQuantity: number;
  totalPurchaseValue: number;
  totalSaleValue: number;
  status: 'Validée' | 'Annulée';
  cancelledAt?: string;
  cancelledBy?: string;
}

export interface InventoryCountItem {
  medicationId: string;
  catalogId?: string;
  codeCip: string;
  medicationName: string;
  dci: string;
  batchNumber: string;
  expiryDate: string;
  storageLocation: string;
  theoreticalQuantity: number;
  physicalQuantity: number;
  variance: number; // physicalQuantity - theoreticalQuantity
  purchasePrice: number;
  varianceValue: number; // variance * purchasePrice
  note?: string;
}

export interface StockInventory {
  id: string;
  inventoryDate: string; // YYYY-MM-DD HH:mm
  storageLocation: string;
  conductedBy: string;
  notes?: string;
  applyStockAdjustment: boolean;
  items: InventoryCountItem[];
  totalLinesCounted: number;
  linesWithVariance: number;
  totalTheoreticalUnits: number;
  totalPhysicalUnits: number;
  totalVarianceUnits: number;
  totalVarianceValue: number;
  status: 'Validé & Régularisé' | 'Validé (Sans ajustement)';
}

export interface MonthlyStockClosingItem {
  medicationId: string;
  catalogId?: string;
  codeCip: string;
  medicationName: string;
  dci: string;
  batchNumber: string;
  expiryDate: string;
  storageLocation: string;
  initialStock: number;
  entriesQty: number;
  exitsQty: number;
  inventoryAdjustment: number;
  lossQty: number;
  lossReason?: string;
  lossValue: number;
  stockoutDays: number;
  finalStock: number;
  purchasePrice: number;
  initialStockValue: number;
  finalStockValue: number;
}

export interface MonthlyStockClosing {
  id: string;
  monthKey: string; // YYYY-MM (ex: '2026-10')
  monthLabel: string; // ex: 'Octobre 2026'
  nextMonthKey: string; // YYYY-MM (ex: '2026-11')
  nextMonthLabel: string; // ex: 'Novembre 2026'
  closedAt: string; // YYYY-MM-DD HH:mm
  closedAtEpoch?: number; // Watermark for subsequent open-month movements
  closedBy: string;
  notes?: string;
  includedReceiptIds?: string[];
  includedTransferIds?: string[];
  includedDispensationIds?: string[];
  includedInventoryIds?: string[];
  items: MonthlyStockClosingItem[];
  totalInitialUnits: number;
  totalEntriesUnits: number;
  totalExitsUnits: number;
  totalAdjustmentUnits: number;
  totalLossUnits: number;
  totalLossValue: number;
  totalStockoutDays: number;
  itemsWithStockout: number;
  totalFinalUnits: number;
  totalInitialValue: number;
  totalFinalValue: number;
  status: 'Clôturé & Reporté';
}

export interface ManualStockMovement {
  id: string;
  timestamp: string; // YYYY-MM-DD HH:mm
  movementType:
    | 'Import Excel'
    | 'Réapprovisionnement direct'
    | 'Approvisionnement lot';
  reference: string;
  medicationId?: string;
  catalogId?: string;
  codeCip: string;
  medicationName: string;
  dci: string;
  batchNumber: string;
  storageLocation: string;
  qtyIn: number;
  qtyOut: number;
  unitPurchasePrice: number;
  operatorName: string;
  detail: string;
}

export interface DispensationItem {
  medicationId: string;
  medicationName: string;
  batchNumber: string;
  storageLocation: string;
  quantity: number;
  unitPrice: number;
  priceTypeLabel?: string;
  purchasePrice: number;
  supplierName?: string;
  posology: string;
}

export type PharmacyInvoiceStatus =
  | 'Non validée'
  | 'En attente Caisse Pharmacie'
  | 'Payée & Délivrée'
  | 'Annulée';

export interface PharmacyInvoice {
  id: string;
  patientId: string;
  patientName: string;
  prescriberName: string;
  billingAgentName: string;
  createdAt: string;
  items: DispensationItem[];
  subtotal: number;
  totalPurchaseCost?: number;
  grossMargin?: number;
  insuranceCoverageRate: number;
  insuranceAmount: number;
  insuranceProvider?: string;
  insuranceNumber?: string;
  patientPayable: number;
  status: PharmacyInvoiceStatus;
  validatedAt?: string;
  validatedBy?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancellationReason?: string;
  pharmacyReceiptId?: string;
}

export type InsuranceBordereauStatus =
  | 'Émis / En attente'
  | 'Partiellement réglé'
  | 'Réglé';

export interface InsuranceBordereauPayment {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number; // FCFA
  method: 'Virement' | 'Chèque' | 'Espèces' | 'Mobile Money';
  reference?: string;
  note?: string;
  recordedBy: string;
}

export interface InsuranceBordereauItem {
  pharmacyInvoiceId: string;
  invoiceDate: string; // YYYY-MM-DD HH:mm
  patientId: string;
  patientName: string;
  insuranceNumber: string;
  subtotal: number;
  coverageRate: number;
  insuranceAmount: number;
  patientPayable: number;
  receiptId?: string;
}

export interface InsuranceBordereau {
  id: string; // Ex: BDA-2026-001
  insuranceProviderName: string;
  insuranceProviderId?: string;
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  createdAt: string; // YYYY-MM-DD HH:mm
  createdBy: string;
  items: InsuranceBordereauItem[];
  totalInvoiceAmount: number;
  totalInsuranceAmount: number;
  amountPaid: number;
  balanceDue: number;
  payments: InsuranceBordereauPayment[];
  status: InsuranceBordereauStatus;
  notes?: string;
}

export interface PharmacyReceipt {
  id: string;
  pharmacyInvoiceId: string;
  patientId: string;
  patientName: string;
  paidAt: string;
  paymentMethod: 'Espèces' | 'Carte Bancaire' | 'Mobile Money' | 'Virement / Chèque';
  amountDue: number;
  amountReceived: number;
  changeReturned: number;
  cashierId?: string;
  cashierSessionId?: string;
  cashierName: string;
  referenceCode: string;
  itemsSummary: string;
  status?: 'Valide' | 'Annulé';
  cancelledAt?: string;
  cancelledBy?: string;
  cancellationReason?: string;
}

export interface DispensationRecord {
  id: string;
  timestamp: string;
  patientId: string;
  patientName: string;
  prescriberName: string;
  pharmacistName: string;
  items: DispensationItem[];
  totalAmount: number;
  sentToBilling: boolean;
  pharmacyInvoiceId?: string;
  pharmacyReceiptId?: string;
}

export interface SecureMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  timestamp: string;
  content: string;
  linkedPatientId?: string;
  linkedPatientName?: string;
  priority: 'Normale' | 'Avis spécialisé' | 'Urgence clinique';
}

export interface Practitioner {
  id: string;
  name: string;
  role: string;
  specialty: string;
  department: string;
  phone?: string;
  email?: string;
  orderNumber?: string;
  active: boolean;
}

export interface PractitionerThread {
  id: string;
  title: string;
  participants: string[];
  departmentTag: string;
  unreadCount: number;
  messages: SecureMessage[];
}

export interface MonthlyActivityStat {
  monthKey: string;
  monthLabel: string;
  monthShort: string;
  consultations: number;
  admissions: number;
  onlineBookings: number;
  revenueTotal: number;
  cashCollected: number;
  pharmacyDispensations: number;
  bedOccupancyRate: number;
  byDepartment: {
    medecineGenerale: number;
    pediatrie: number;
    gynecoObstetrique: number;
    cardiologie: number;
    laboratoireImagerie: number;
  };
}

export interface PatientCounterConfig {
  prefix: string;
  year: string;
  nextNumber: number | null;
  padLength: number;
}

