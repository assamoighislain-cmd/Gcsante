import {
  ActiveUserProfile,
  Admission,
  Appointment,
  DispensationRecord,
  DocumentHeaderConfig,
  GoodsReceipt,
  HospitalService,
  InsuranceProvider,
  Invoice,
  MedicalCatalogAct,
  MedicationBatch,
  MedicationCatalogItem,
  MonthlyActivityStat,
  MonthlyStockClosing,
  Patient,
  PharmacyInvoice,
  PharmacyReceipt,
  PharmacySupplier,
  Practitioner,
  PractitionerThread,
  Receipt,
  StockInventory,
  StockTransfer,
  StorageLocation,
} from '../types/gcsante';

export const USER_PROFILES: ActiveUserProfile[] = [
  {
    id: 'USR-ADMIN',
    fullName: 'Administrateur GCsanté',
    userRole: 'admin',
    roleLabel: 'Administrateur',
    pole: 'admin',
    poleLabel: 'Administration',
    service: 'all',
    serviceLabel: 'Accès Complet',
    counterLabel: 'Direction & Administration Générale',
    roleTitle: 'Administrateur Système — GCsanté',
    permissionsSummary:
      'Accès complet à tous les modules : Tableau de bord, Dossiers Patients, Bureau d’entrée (Facturation & Caisse), Pharmacie (tous les dépôts), Messagerie, Utilisateurs et Paramétrage',
  },
  {
    id: 'USR-GERANT',
    fullName: 'Gérant GCsanté',
    userRole: 'gerant',
    roleLabel: 'Gérant',
    pole: 'gerant',
    poleLabel: 'Gérance',
    service: 'all',
    serviceLabel: 'Supervision globale',
    counterLabel: 'Direction & Gérance',
    roleTitle: 'Gérant — Centre Médical GCsanté',
    permissionsSummary:
      'Supervision opérationnelle complète (Tableau de bord, Bureau d’entrée, Pharmacie, stocks & paramétrage)',
  },
  {
    id: 'USR-PGP-STOCK',
    fullName: 'Gérant Stock Pharmacie',
    userRole: 'pgp',
    roleLabel: 'PGP',
    pole: 'pharmacie',
    poleLabel: 'Pharmacie',
    service: 'stock',
    serviceLabel: 'Gérant du stock',
    counterLabel: 'PGP · Gérant du Stock Pharmacie',
    roleTitle: 'PGP — Gérant du Stock Pharmacie',
    permissionsSummary:
      'Gestion complète du stock de la pharmacie : Bons de réception, Mouvements inter-dépôts, Inventaire, État du stock, Liste médicaments & Lieux de stockage',
  },
  {
    id: 'USR-BE-CAISSE',
    fullName: 'Caissière Bureau d’entrée',
    userRole: 'caissiere',
    roleLabel: 'Caissière Bureau d’entrée',
    pole: 'bureau_entree',
    poleLabel: 'Bureau d’entrée',
    service: 'caisse',
    serviceLabel: 'Service Caisse',
    counterLabel: 'Guichet Caisse Bureau d’entrée · Poste C1',
    roleTitle: 'Caissière — Bureau d’entrée',
    permissionsSummary:
      'Encaissement exclusif des factures d’actes médicaux & émission des reçus officiels (sans facturation)',
  },
  {
    id: 'USR-PH-FACT',
    fullName: 'Facturation Pharmacie',
    userRole: 'pharmacie',
    roleLabel: 'Pharmacie',
    pole: 'pharmacie',
    poleLabel: 'Pharmacie',
    service: 'facturation',
    serviceLabel: 'Facturation & Stocks',
    counterLabel: 'Comptoir Facturation Pharmacie · F1',
    roleTitle: 'Pharmacie — Facturation & Stocks (Multi-dépôts)',
    permissionsSummary:
      'Facturation des médicaments sur plusieurs lieux de stockage, Bons de réception, État du stock, Liste médicaments & Lieux de stockage (sans caisse)',
    allowedStorageLocationIds: [],
  },
  {
    id: 'USR-PH-CAISSE',
    fullName: 'Caissière Pharmacie',
    userRole: 'caissiere',
    roleLabel: 'Caissière Pharmacie',
    pole: 'pharmacie',
    poleLabel: 'Pharmacie',
    service: 'caisse',
    serviceLabel: 'Service Caisse',
    counterLabel: 'Guichet Caisse Pharmacie · P2',
    roleTitle: 'Caissière — Pharmacie',
    permissionsSummary:
      'Encaissement exclusif des factures médicaments, édition des reçus RPH & sortie de stock (sans facturation)',
  },
];

export const INITIAL_DOCUMENT_HEADER_CONFIG: DocumentHeaderConfig = {
  ministryHeader:
    'RÉPUBLIQUE DE CÔTE D’IVOIRE — MINISTÈRE DE LA SANTÉ, DE L’HYGIÈNE PUBLIQUE ET DE LA CMU',
  facilityName: 'CENTRE MÉDICAL & HOSPITALIER GCsanté',
  facilitySubtitle:
    'Direction Médicale, Hospitalisation, Imagerie & Services Cliniques',
  address:
    'Boulevard Latrille, Cocody II Plateaux · 01 BP 4582 Abidjan 01, Côte d’Ivoire',
  phoneStandard: '+225 27 22 44 88 00',
  phoneEmergency: '+225 07 08 99 11 22 (Urgences 24h/24)',
  email: 'contact@gcsante-clinique.ci · www.gcsante-clinique.ci',
  licenseNumber: 'Agrément MSP-CI-2026/084 · CC N° 1940284-N',
  admissionHeaderNote:
    'Direction Médicale & Bureau des Admissions — Fiche Officielle de Séjour Hospitalier',
  centralCashierHeaderNote:
    'Caisse Centrale — Reçu officiel d’encaissement des actes médicaux & soins',
  pharmacyCashierHeaderNote:
    'Service Caisse Pharmacie — Reçu officiel d’encaissement de facture médicaments',
  footerLegalNote:
    'Document officiel émis par le Centre de Santé GCsanté. Veuillez conserver ce justificatif pour toute démarche d’assurance ou de suivi médical.',
  showMinistryLine: true,
  showLogoBadge: true,
  logoAcronym: 'GC',
  layout: {
    paperFormat: 'A4',
    orientation: 'portrait',
    marginTopMm: 12,
    marginRightMm: 12,
    marginBottomMm: 12,
    marginLeftMm: 12,
    fontScale: 100,
    accentTheme: 'teal',
    headerAlignment: 'split',
    showBorderFrame: true,
    showPageNumber: true,
  },
};

export const INITIAL_INSURANCE_PROVIDERS: InsuranceProvider[] = [];

export const INITIAL_HOSPITAL_SERVICES: HospitalService[] = [];

export const INITIAL_PRACTITIONERS: Practitioner[] = [];

export const PRACTITIONERS: Practitioner[] = INITIAL_PRACTITIONERS;

export const INITIAL_MEDICAL_ACT_CATEGORIES: string[] = [];

export const MEDICAL_CATALOG_ACTS: MedicalCatalogAct[] = [];

export function generatePatientBarcode(patientId: string): string {
  const digits = (patientId || '').replace(/\D/g, '');
  const yearPart = digits.slice(0, 4).padEnd(4, '0');
  const seqPart = digits.slice(4).padStart(5, '0').slice(-5);
  const body12 = `200${yearPart}${seqPart}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(body12[i]) || 0;
    sum += i % 2 === 0 ? d : d * 3;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${body12}${checkDigit}`;
}

export function getPatientBarcode(
  patient: Pick<Patient, 'id' | 'barcode'>
): string {
  return patient.barcode?.trim() || generatePatientBarcode(patient.id);
}

export const INITIAL_PATIENTS: Patient[] = [];

export const INITIAL_ADMISSIONS: Admission[] = [];

export const INITIAL_APPOINTMENTS: Appointment[] = [];

export const INITIAL_INVOICES: Invoice[] = [];

export const INITIAL_RECEIPTS: Receipt[] = [];

export const INITIAL_STORAGE_LOCATIONS: StorageLocation[] = [];

export const INITIAL_PHARMACY_SUPPLIERS: PharmacySupplier[] = [];

export const INITIAL_MEDICATION_CATALOG: MedicationCatalogItem[] = [];

export const INITIAL_GOODS_RECEIPTS: GoodsReceipt[] = [];

export const INITIAL_MEDICATIONS: MedicationBatch[] = [];

export const INITIAL_PHARMACY_INVOICES: PharmacyInvoice[] = [];

export const INITIAL_PHARMACY_RECEIPTS: PharmacyReceipt[] = [];

export const INITIAL_DISPENSATIONS: DispensationRecord[] = [];

export const INITIAL_THREADS: PractitionerThread[] = [];

export const INITIAL_MONTHLY_STATS: MonthlyActivityStat[] = [];

export const INITIAL_STOCK_TRANSFERS: StockTransfer[] = [];

export const INITIAL_STOCK_INVENTORIES: StockInventory[] = [];

const FRENCH_MONTH_NAMES = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

export function formatMonthKeyLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  if (!year || monthIdx < 0 || monthIdx > 11) return monthKey;
  return `${FRENCH_MONTH_NAMES[monthIdx]} ${year}`;
}

export function getNextMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month) return monthKey;
  if (month === 12) {
    return `${year + 1}-01`;
  }
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function getDaysInMonth(monthKey: string): number {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month || month < 1 || month > 12) return 31;
  return new Date(year, month, 0).getDate();
}

export const INITIAL_MONTHLY_STOCK_CLOSINGS: MonthlyStockClosing[] = [];

export function formatCFA(amount: number): string {
  return new Intl.NumberFormat('fr-FR').format(Math.round(amount)) + ' FCFA';
}
