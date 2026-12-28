import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BedDouble,
  Building2,
  Calendar,
  ChevronDown,
  ChevronRight,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareLock,
  Pill,
  RotateCcw,
  Settings,
  Stethoscope,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  ActiveUserProfile,
  Admission,
  Appointment,
  AuthenticatedSession,
  BureauEntreeSubTab,
  CashierSession,
  DispensationRecord,
  DocumentHeaderConfig,
  GoodsReceipt,
  HospitalService,
  InsuranceBordereau,
  InsuranceBordereauPayment,
  InsuranceBordereauStatus,
  InsuranceProvider,
  Invoice,
  ManagedUserAccount,
  ManualStockMovement,
  MedicalCatalogAct,
  MedicationBatch,
  MedicationCatalogItem,
  MonthlyActivityStat,
  MonthlyStockClosing,
  NavigationTab,
  Patient,
  PatientCounterConfig,
  PharmacyInvoice,
  PharmacyReceipt,
  PharmacySubTab,
  PharmacySupplier,
  Practitioner,
  PractitionerThread,
  Receipt,
  SecureMessage,
  ServiceDotation,
  StockInventory,
  StockTransfer,
  StorageLocation,
} from './types/gcsante';
import {
  INITIAL_ADMISSIONS,
  INITIAL_APPOINTMENTS,
  INITIAL_DISPENSATIONS,
  INITIAL_DOCUMENT_HEADER_CONFIG,
  INITIAL_GOODS_RECEIPTS,
  INITIAL_HOSPITAL_SERVICES,
  INITIAL_INSURANCE_PROVIDERS,
  INITIAL_INVOICES,
  INITIAL_MEDICATION_CATALOG,
  INITIAL_MEDICATIONS,
  INITIAL_MONTHLY_STATS,
  INITIAL_MONTHLY_STOCK_CLOSINGS,
  INITIAL_PATIENTS,
  INITIAL_PHARMACY_INVOICES,
  INITIAL_PHARMACY_RECEIPTS,
  INITIAL_PHARMACY_SUPPLIERS,
  INITIAL_PRACTITIONERS,
  INITIAL_RECEIPTS,
  INITIAL_STOCK_INVENTORIES,
  INITIAL_STOCK_TRANSFERS,
  INITIAL_STORAGE_LOCATIONS,
  INITIAL_MEDICAL_ACT_CATEGORIES,
  INITIAL_THREADS,
  MEDICAL_CATALOG_ACTS,
  getPatientBarcode,
} from './data/initialData';
import { LoginPage } from './components/LoginPage';
import { HospitalServicesModal } from './components/HospitalServicesModal';
import { DashboardModule } from './components/DashboardModule';
import { PatientsModule } from './components/PatientsModule';
import { AdmissionsModule } from './components/AdmissionsModule';
import { AppointmentsModule } from './components/AppointmentsModule';
import { BillingCashierModule } from './components/BillingCashierModule';
import { PharmacyModule } from './components/PharmacyModule';
import { StockExcelImportPayload } from './utils/pharmacyExcelImport';
import { MessagingModule } from './components/MessagingModule';
import { UsersManagementModule } from './components/UsersManagementModule';
import { DoctorsManagementModule } from './components/DoctorsManagementModule';
import { SettingsModule } from './components/SettingsModule';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  DataSyncState,
  SyncStatusBadge,
  SyncStatusBanner,
} from './components/SyncStatusIndicator';
import {
  DEFAULT_PATIENT_COUNTER_CONFIG,
  extractPatientSequenceNumber,
  sanitizePatientCounterConfig,
} from './utils/patientCounter';
import {
  addOfflineDirtyKeys,
  clearOfflineDirtyKeys,
  readOfflineDirtyKeys,
  saveOfflineUserProfile,
} from './utils/offlineStorage';
import {
  applyPrintLayoutRules,
  resolveDocumentLayout,
} from './utils/documentLayoutEngine';

const STORAGE_KEY = 'gcsante_clinical_state_v3';

const NAV_ITEMS: {
  id: NavigationTab;
  label: string;
  breadcrumb: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'dashboard',
    label: 'Tableau de bord',
    breadcrumb: 'Activités Mensuelles & Statistiques',
    icon: LayoutDashboard,
  },
  {
    id: 'patients',
    label: 'Dossiers Patients',
    breadcrumb: 'Répertoire & Dossiers Médicaux',
    icon: Users,
  },
  {
    id: 'admissions',
    label: 'Admissions & Fiches',
    breadcrumb: 'Hospitalisations & Impression Fiches',
    icon: BedDouble,
  },
  {
    id: 'appointments',
    label: 'Rendez-vous en ligne',
    breadcrumb: 'Portail RDV & Planning Consultations',
    icon: Calendar,
  },
  {
    id: 'billing_cashier',
    label: 'Bureau d’entrée',
    breadcrumb: 'Bureau d’entrée',
    icon: CreditCard,
  },
  {
    id: 'pharmacy',
    label: 'Pharmacie',
    breadcrumb: 'Pharmacie Hospitalière',
    icon: Pill,
  },
  {
    id: 'messaging',
    label: 'Messagerie Praticiens',
    breadcrumb: 'Coordination Clinique Sécurisée',
    icon: MessageSquareLock,
  },
  {
    id: 'doctors',
    label: 'Docteurs & Praticiens',
    breadcrumb: 'Équipe Médicale · Création, Modification & Statut',
    icon: Stethoscope,
  },
  {
    id: 'services',
    label: 'Service',
    breadcrumb: 'Gestion des Services Médicaux',
    icon: Building2,
  },
  {
    id: 'users',
    label: 'Utilisateurs & Accès',
    breadcrumb: 'Administration · Gestion des Comptes & Services',
    icon: UserCog,
  },
  {
    id: 'settings',
    label: 'Paramétrage',
    breadcrumb: 'Paramétrage · En-tête des Documents à Imprimer',
    icon: Settings,
  },
];

const BUREAU_ENTREE_SUB_ITEMS: {
  id: BureauEntreeSubTab;
  label: string;
  breadcrumb: string;
}[] = [
  {
    id: 'facturation',
    label: 'Facturation',
    breadcrumb: 'Service Facturation des Actes Médicaux',
  },
  {
    id: 'caisse',
    label: 'Caisse',
    breadcrumb: 'Service Caisse Bureau d’entrée & Reçus',
  },
  {
    id: 'actes',
    label: 'Gérer les actes',
    breadcrumb: 'Catalogue & Tarifs des Actes Médicaux',
  },
];

const PHARMACY_SUB_ITEMS: {
  id: PharmacySubTab;
  label: string;
  breadcrumb: string;
}[] = [
  {
    id: 'facturation',
    label: 'Facturation',
    breadcrumb: 'Service Facturation des Médicaments (Multi-Stocks)',
  },
  {
    id: 'caisse',
    label: 'Caisse',
    breadcrumb: 'Service Caisse Pharmacie & Reçus',
  },
  {
    id: 'bon_reception',
    label: 'Bon de réception',
    breadcrumb: 'Réception Fournisseurs & Entrées en Stock',
  },
  {
    id: 'mouvement_stock',
    label: 'Mouvement dépôts',
    breadcrumb: 'Mouvement Dépôt vers Dépôt (Multi-Médicaments)',
  },
  {
    id: 'dotations_services',
    label: 'Dotations services',
    breadcrumb: 'Dotations Médicaments par Service & Période',
  },
  {
    id: 'inventaire_stock',
    label: 'Inventaire du stock',
    breadcrumb: 'Inventaire Physique, Écarts & PV PDF',
  },
  {
    id: 'cloture_mensuelle',
    label: 'Clôture mensuelle',
    breadcrumb: 'Stock Final (M-1) → Stock Initial (M) & Clôture PDF',
  },
  {
    id: 'journal_mouvements',
    label: 'Journal mouvements',
    breadcrumb: 'Journal des Mouvements de Stock par Période & Dépôt',
  },
  {
    id: 'synthese_ventes',
    label: 'Synthèse ventes',
    breadcrumb: 'Synthèse des Médicaments Vendus par Période & Dépôt',
  },
  {
    id: 'etat_stock',
    label: 'État du stock',
    breadcrumb: 'État du Stock & Lots par Lieu de Stockage',
  },
  {
    id: 'liste_medicaments',
    label: 'Liste médicaments',
    breadcrumb: 'Catalogue & Création de Médicaments',
  },
  {
    id: 'types_prix',
    label: 'Types de prix',
    breadcrumb: 'Grille Tarifaire & Types de Prix de Vente',
  },
  {
    id: 'bordereaux_assurances',
    label: 'Bordereaux assurances',
    breadcrumb: 'Recouvrement & Suivi des Règlements Assurances',
  },
  {
    id: 'lieux_stockage',
    label: 'Lieux de stockage',
    breadcrumb: 'Gestion des Lieux de Stockage',
  },
];

function buildActiveUserProfile(
  session: AuthenticatedSession | null
): ActiveUserProfile {
  if (!session || session.user.role === 'admin' || session.user.userRole === 'admin') {
    return {
      id: session?.user.id || 'USR-ADMIN',
      fullName: session?.user.fullName || 'Administrateur GCsanté',
      userRole: 'admin',
      roleLabel: 'Administrateur',
      pole: 'admin',
      poleLabel: 'Administration',
      service: 'all',
      serviceLabel: 'Accès complet',
      counterLabel: session?.user.counterLabel || 'Direction Générale',
      roleTitle: 'Administrateur Principal',
      permissionsSummary:
        'Création des comptes utilisateurs, attribution des rôles et supervision complète.',
    };
  }

  const u = session.user;

  if (u.userRole === 'gerant' || u.pole === 'gerant') {
    return {
      id: u.id,
      fullName: u.fullName,
      userRole: 'gerant',
      roleLabel: 'Gérant',
      pole: 'gerant',
      poleLabel: 'Gérance',
      service: 'all',
      serviceLabel: 'Supervision globale',
      counterLabel: u.counterLabel || 'Direction & Gérance',
      roleTitle: 'Gérant du Centre de Santé',
      permissionsSummary:
        'Supervision opérationnelle complète (Tableau de bord, Bureau d’entrée, Pharmacie, stocks et paramétrage).',
    };
  }

  if (u.userRole === 'pgp' || u.service === 'stock') {
    return {
      id: u.id,
      fullName: u.fullName,
      userRole: 'pgp',
      roleLabel: 'PGP',
      pole: 'pharmacie',
      poleLabel: 'Pharmacie',
      service: 'stock',
      serviceLabel: 'Gérant du stock',
      counterLabel: u.counterLabel || 'PGP · Gérant du Stock Pharmacie',
      roleTitle: 'PGP — Gérant du Stock Pharmacie',
      permissionsSummary:
        'Gestion complète du stock de la pharmacie : Bons de réception, Mouvements inter-dépôts, Inventaire, État du stock, Liste médicaments et Lieux de stockage.',
    };
  }

  if (u.userRole === 'pharmacie' || (u.pole === 'pharmacie' && u.service === 'facturation')) {
    return {
      id: u.id,
      fullName: u.fullName,
      userRole: 'pharmacie',
      roleLabel: 'Pharmacie',
      pole: 'pharmacie',
      poleLabel: 'Pharmacie',
      service: 'facturation',
      serviceLabel: 'Facturation',
      counterLabel: u.counterLabel || 'Comptoir Facturation Pharmacie',
      roleTitle: 'Pharmacie — Service Facturation',
      permissionsSummary:
        'Facturation des médicaments et consultation du stock sur ses lieux de stockage autorisés.',
      allowedStorageLocationIds: u.allowedStorageLocationIds || [],
    };
  }

  const isPharmacyCashier = u.pole === 'pharmacie';
  return {
    id: u.id,
    fullName: u.fullName,
    userRole: 'caissiere',
    roleLabel: isPharmacyCashier
      ? 'Caissière Pharmacie'
      : 'Caissière Bureau d’entrée',
    pole: isPharmacyCashier ? 'pharmacie' : 'bureau_entree',
    poleLabel: isPharmacyCashier ? 'Pharmacie' : 'Bureau d’entrée',
    service: 'caisse',
    serviceLabel: 'Caisse',
    counterLabel:
      u.counterLabel ||
      (isPharmacyCashier
        ? 'Guichet Caisse Pharmacie'
        : 'Guichet Caisse Bureau d’entrée'),
    roleTitle: isPharmacyCashier
      ? 'Caissière — Pharmacie'
      : 'Caissière — Bureau d’entrée',
    permissionsSummary: isPharmacyCashier
      ? 'Encaissement des factures pharmacie et délivrance des reçus de caisse.'
      : 'Encaissement des factures d’actes médicaux et délivrance des reçus.',
  };
}

function managedUserToProfile(u: ManagedUserAccount): ActiveUserProfile {
  if (u.userRole === 'gerant') {
    return {
      id: u.id,
      fullName: u.fullName,
      userRole: 'gerant',
      roleLabel: 'Gérant',
      pole: 'gerant',
      poleLabel: 'Gérance',
      service: 'all',
      serviceLabel: 'Supervision globale',
      counterLabel: u.counterLabel,
      roleTitle: 'Gérant',
      permissionsSummary: 'Supervision complète des opérations.',
    };
  }
  if (u.userRole === 'pharmacie') {
    return {
      id: u.id,
      fullName: u.fullName,
      userRole: 'pharmacie',
      roleLabel: 'Pharmacie',
      pole: 'pharmacie',
      poleLabel: 'Pharmacie',
      service: 'facturation',
      serviceLabel: 'Facturation',
      counterLabel: u.counterLabel,
      roleTitle: 'Pharmacie — Facturation',
      permissionsSummary: 'Facturation des médicaments sur dépôts autorisés.',
      allowedStorageLocationIds: u.allowedStorageLocationIds,
    };
  }
  if (u.userRole === 'pgp') {
    return {
      id: u.id,
      fullName: u.fullName,
      userRole: 'pgp',
      roleLabel: 'PGP',
      pole: 'pharmacie',
      poleLabel: 'Pharmacie',
      service: 'stock',
      serviceLabel: 'Gérant du stock',
      counterLabel: u.counterLabel,
      roleTitle: 'PGP — Gérant du Stock Pharmacie',
      permissionsSummary:
        'Gestion du stock pharmacie : réceptions, mouvements dépôts, inventaire et catalogue.',
    };
  }
  const isPharmacyCashier = u.pole === 'pharmacie';
  return {
    id: u.id,
    fullName: u.fullName,
    userRole: 'caissiere',
    roleLabel: isPharmacyCashier
      ? 'Caissière Pharmacie'
      : 'Caissière Bureau d’entrée',
    pole: isPharmacyCashier ? 'pharmacie' : 'bureau_entree',
    poleLabel: isPharmacyCashier ? 'Pharmacie' : 'Bureau d’entrée',
    service: 'caisse',
    serviceLabel: 'Caisse',
    counterLabel: u.counterLabel,
    roleTitle: `Caissière — ${
      isPharmacyCashier ? 'Pharmacie' : 'Bureau d’entrée'
    }`,
    permissionsSummary: 'Encaissement et délivrance des reçus.',
  };
}

export default function App() {
  // Server-verified auth session held strictly in React memory (never persisted to localStorage)
  const [authSession, setAuthSession] = useState<AuthenticatedSession | null>(
    null
  );
  const [isOfflineSession, setIsOfflineSession] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlinePendingCount, setOfflinePendingCount] = useState<number>(
    () => readOfflineDirtyKeys().length
  );
  const [managedUsers, setManagedUsers] = useState<ManagedUserAccount[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  const isAdmin = authSession?.user.role === 'admin';
  const activeUser: ActiveUserProfile = buildActiveUserProfile(authSession);

  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');
  const [bureauEntreeSubTab, setBureauEntreeSubTab] =
    useState<BureauEntreeSubTab>('facturation');
  const [bureauEntreeMenuOpen, setBureauEntreeMenuOpen] =
    useState<boolean>(true);
  const [pharmacySubTab, setPharmacySubTab] =
    useState<PharmacySubTab>('facturation');
  const [pharmacyMenuOpen, setPharmacyMenuOpen] = useState<boolean>(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [preselectedPatientId, setPreselectedPatientId] = useState<string | null>(
    null
  );
  const [billingResetNonce, setBillingResetNonce] = useState<number>(0);
  const [showWipeConfirm, setShowWipeConfirm] = useState<boolean>(false);
  const [wipeInProgress, setWipeInProgress] = useState<boolean>(false);
  const [wipeFeedback, setWipeFeedback] = useState<string | null>(null);

  // Fetch Admin-managed user accounts strictly when authenticated online as Administrator
  useEffect(() => {
    if (
      !authSession ||
      !authSession.token ||
      !navigator.onLine ||
      authSession.user.role !== 'admin'
    ) {
      setManagedUsers([]);
      setUsersLoading(false);
      return;
    }

    let cancelled = false;
    setUsersLoading(true);
    fetch('/api/users', {
      headers: {
        Authorization: `Bearer ${authSession.token}`,
      },
    })
      .then(async (res) => {
        if (res.status === 401) {
          if (!cancelled) setAuthSession(null);
          return null;
        }
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.users)) {
          setManagedUsers(data.users);
        }
      })
      .catch(() => {
        // ignore transient network errors
      })
      .finally(() => {
        if (!cancelled) setUsersLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authSession?.token, authSession?.user.role]);

  const [patients, setPatients] = useState<Patient[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsedPatients = JSON.parse(saved).patients;
        if (Array.isArray(parsedPatients) && parsedPatients.length > 0) {
          return parsedPatients.map((p: Patient) => ({
            ...p,
            barcode: getPatientBarcode(p),
          }));
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_PATIENTS;
  });

  const [insuranceProviders, setInsuranceProviders] = useState<
    InsuranceProvider[]
  >(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsedIns = JSON.parse(saved).insuranceProviders;
        if (Array.isArray(parsedIns) && parsedIns.length > 0) {
          return parsedIns as InsuranceProvider[];
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_INSURANCE_PROVIDERS;
  });

  const [practitioners, setPractitioners] = useState<Practitioner[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsedPrac = JSON.parse(saved).practitioners;
        if (Array.isArray(parsedPrac) && parsedPrac.length > 0) {
          return (parsedPrac as Practitioner[]).map((p) => ({
            ...p,
            active: p.active !== false,
          }));
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_PRACTITIONERS;
  });

  const [admissions, setAdmissions] = useState<Admission[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).admissions || INITIAL_ADMISSIONS;
    } catch {
      // ignore
    }
    return INITIAL_ADMISSIONS;
  });

  const [appointments, setAppointments] = useState<Appointment[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).appointments || INITIAL_APPOINTMENTS;
    } catch {
      // ignore
    }
    return INITIAL_APPOINTMENTS;
  });

  const [invoices, setInvoices] = useState<Invoice[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).invoices || INITIAL_INVOICES;
    } catch {
      // ignore
    }
    return INITIAL_INVOICES;
  });

  const [receipts, setReceipts] = useState<Receipt[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).receipts || INITIAL_RECEIPTS;
    } catch {
      // ignore
    }
    return INITIAL_RECEIPTS;
  });

  const [storageLocations, setStorageLocations] = useState<StorageLocation[]>(
    () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved)
          return (
            JSON.parse(saved).storageLocations || INITIAL_STORAGE_LOCATIONS
          );
      } catch {
        // ignore
      }
      return INITIAL_STORAGE_LOCATIONS;
    }
  );

  const [medicationCatalog, setMedicationCatalog] = useState<
    MedicationCatalogItem[]
  >(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsedCat = JSON.parse(saved).medicationCatalog;
        if (Array.isArray(parsedCat) && parsedCat.length > 0) {
          return parsedCat.map((item: MedicationCatalogItem) => {
            if (Array.isArray(item.suppliers) && item.suppliers.length > 0) {
              return item;
            }
            const fallback = INITIAL_MEDICATION_CATALOG.find(
              (init) => init.id === item.id || init.codeCip === item.codeCip
            );
            return fallback?.suppliers
              ? { ...item, suppliers: fallback.suppliers }
              : item;
          });
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_MEDICATION_CATALOG;
  });

  const [pharmacySuppliers, setPharmacySuppliers] = useState<
    PharmacySupplier[]
  >(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsedSup = JSON.parse(saved).pharmacySuppliers;
        if (Array.isArray(parsedSup) && parsedSup.length > 0) return parsedSup;
      }
    } catch {
      // ignore
    }
    return INITIAL_PHARMACY_SUPPLIERS;
  });

  const [goodsReceipts, setGoodsReceipts] = useState<GoodsReceipt[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsedRec = JSON.parse(saved).goodsReceipts;
        if (Array.isArray(parsedRec)) return parsedRec;
      }
    } catch {
      // ignore
    }
    return INITIAL_GOODS_RECEIPTS;
  });

  const [stockTransfers, setStockTransfers] = useState<StockTransfer[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsedTr = JSON.parse(saved).stockTransfers;
        if (Array.isArray(parsedTr)) return parsedTr;
      }
    } catch {
      // ignore
    }
    return INITIAL_STOCK_TRANSFERS;
  });

  const [serviceDotations, setServiceDotations] = useState<ServiceDotation[]>(
    () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsedDot = JSON.parse(saved).serviceDotations;
          if (Array.isArray(parsedDot)) return parsedDot;
        }
      } catch {
        // ignore
      }
      return [];
    }
  );

  const [stockInventories, setStockInventories] = useState<StockInventory[]>(
    () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsedInv = JSON.parse(saved).stockInventories;
          if (Array.isArray(parsedInv)) return parsedInv;
        }
      } catch {
        // ignore
      }
      return INITIAL_STOCK_INVENTORIES;
    }
  );

  const [monthlyStockClosings, setMonthlyStockClosings] = useState<
    MonthlyStockClosing[]
  >(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsedClosings = JSON.parse(saved).monthlyStockClosings;
        if (Array.isArray(parsedClosings) && parsedClosings.length > 0) {
          return parsedClosings.map((c: MonthlyStockClosing) => {
            const normalizedItems = (c.items || []).map((it) => ({
              ...it,
              lossQty: typeof it.lossQty === 'number' ? it.lossQty : 0,
              lossValue:
                typeof it.lossValue === 'number'
                  ? it.lossValue
                  : (it.lossQty || 0) * (it.purchasePrice || 0),
              stockoutDays:
                typeof it.stockoutDays === 'number' ? it.stockoutDays : 0,
            }));
            return {
              ...c,
              items: normalizedItems,
              totalLossUnits:
                typeof c.totalLossUnits === 'number'
                  ? c.totalLossUnits
                  : normalizedItems.reduce((s, it) => s + it.lossQty, 0),
              totalLossValue:
                typeof c.totalLossValue === 'number'
                  ? c.totalLossValue
                  : normalizedItems.reduce((s, it) => s + it.lossValue, 0),
              totalStockoutDays:
                typeof c.totalStockoutDays === 'number'
                  ? c.totalStockoutDays
                  : normalizedItems.reduce((s, it) => s + it.stockoutDays, 0),
              itemsWithStockout:
                typeof c.itemsWithStockout === 'number'
                  ? c.itemsWithStockout
                  : normalizedItems.filter((it) => it.stockoutDays > 0).length,
            };
          });
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_MONTHLY_STOCK_CLOSINGS;
  });

  const [manualStockMovements, setManualStockMovements] = useState<
    ManualStockMovement[]
  >(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved).manualStockMovements;
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [medications, setMedications] = useState<MedicationBatch[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsedMeds = JSON.parse(saved).medications;
        if (Array.isArray(parsedMeds) && parsedMeds.length > 0) {
          return parsedMeds.map((m: MedicationBatch) => {
            if (typeof m.purchasePrice === 'number' && m.purchasePrice > 0) {
              return m;
            }
            const initMatch = INITIAL_MEDICATIONS.find((im) => im.id === m.id);
            if (initMatch?.purchasePrice) {
              return {
                ...m,
                purchasePrice: initMatch.purchasePrice,
                supplierId: m.supplierId || initMatch.supplierId,
                supplierName: m.supplierName || initMatch.supplierName,
              };
            }
            const catMatch = INITIAL_MEDICATION_CATALOG.find(
              (c) => c.id === m.catalogId || c.codeCip === m.codeCip
            );
            const firstSup = catMatch?.suppliers?.[0];
            return firstSup
              ? {
                  ...m,
                  purchasePrice: firstSup.purchasePrice,
                  supplierId: m.supplierId || firstSup.supplierId,
                  supplierName: m.supplierName || firstSup.supplierName,
                }
              : m;
          });
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_MEDICATIONS;
  });

  const [pharmacyInvoices, setPharmacyInvoices] = useState<PharmacyInvoice[]>(
    () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsedInv = JSON.parse(saved).pharmacyInvoices;
          if (Array.isArray(parsedInv) && parsedInv.length > 0) {
            return parsedInv.map((inv: PharmacyInvoice) => {
              const items = (inv.items || []).map((it) => {
                if (typeof it.purchasePrice === 'number' && it.purchasePrice > 0) {
                  return it;
                }
                const medMatch = INITIAL_MEDICATIONS.find(
                  (m) => m.id === it.medicationId
                );
                return {
                  ...it,
                  purchasePrice: medMatch?.purchasePrice || 0,
                  supplierName: it.supplierName || medMatch?.supplierName,
                };
              });
              const totalPurchaseCost =
                typeof inv.totalPurchaseCost === 'number' &&
                inv.totalPurchaseCost > 0
                  ? inv.totalPurchaseCost
                  : items.reduce(
                      (s, it) => s + it.quantity * (it.purchasePrice || 0),
                      0
                    );
              return {
                ...inv,
                items,
                totalPurchaseCost,
                grossMargin: inv.subtotal - totalPurchaseCost,
              };
            });
          }
        }
      } catch {
        // ignore
      }
      return INITIAL_PHARMACY_INVOICES;
    }
  );

  const [pharmacyReceipts, setPharmacyReceipts] = useState<PharmacyReceipt[]>(
    () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved)
          return (
            JSON.parse(saved).pharmacyReceipts || INITIAL_PHARMACY_RECEIPTS
          );
      } catch {
        // ignore
      }
      return INITIAL_PHARMACY_RECEIPTS;
    }
  );

  const [cashierSessions, setCashierSessions] = useState<CashierSession[]>(
    () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) return JSON.parse(saved).cashierSessions || [];
      } catch {
        // ignore
      }
      return [];
    }
  );

  const [pharmacyInsuranceBordereaux, setPharmacyInsuranceBordereaux] =
    useState<InsuranceBordereau[]>(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved).pharmacyInsuranceBordereaux;
          if (Array.isArray(parsed)) return parsed as InsuranceBordereau[];
        }
      } catch {
        // ignore
      }
      return [];
    });

  const [dispensations, setDispensations] = useState<DispensationRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).dispensations || INITIAL_DISPENSATIONS;
    } catch {
      // ignore
    }
    return INITIAL_DISPENSATIONS;
  });

  const [threads, setThreads] = useState<PractitionerThread[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).threads || INITIAL_THREADS;
    } catch {
      // ignore
    }
    return INITIAL_THREADS;
  });

  const [monthlyStats, setMonthlyStats] = useState<MonthlyActivityStat[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).monthlyStats || INITIAL_MONTHLY_STATS;
    } catch {
      // ignore
    }
    return INITIAL_MONTHLY_STATS;
  });

  const [documentHeaderConfig, setDocumentHeaderConfig] =
    useState<DocumentHeaderConfig>(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved)
          return (
            JSON.parse(saved).documentHeaderConfig ||
            INITIAL_DOCUMENT_HEADER_CONFIG
          );
      } catch {
        // ignore
      }
      return INITIAL_DOCUMENT_HEADER_CONFIG;
    });

  const [patientCounterConfig, setPatientCounterConfig] =
    useState<PatientCounterConfig>(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          return sanitizePatientCounterConfig(
            JSON.parse(saved).patientCounterConfig
          );
        }
      } catch {
        // ignore
      }
      return { ...DEFAULT_PATIENT_COUNTER_CONFIG };
    });

  const [hospitalServices, setHospitalServices] = useState<HospitalService[]>(
    () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved).hospitalServices;
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {
        // ignore
      }
      return INITIAL_HOSPITAL_SERVICES;
    }
  );

  const [medicalCatalogActs, setMedicalCatalogActs] = useState<
    MedicalCatalogAct[]
  >(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved).medicalCatalogActs;
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return MEDICAL_CATALOG_ACTS;
  });

  const [medicalActCategories, setMedicalActCategories] = useState<string[]>(
    () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved).medicalActCategories;
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {
        // ignore
      }
      return INITIAL_MEDICAL_ACT_CATEGORIES;
    }
  );

  const clientIdRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `client-${Math.random().toString(36).slice(2)}-${Date.now()}`
  );
  const [isRealtimeConnected, setIsRealtimeConnected] =
    useState<boolean>(false);
  const [remoteSyncReady, setRemoteSyncReady] = useState<boolean>(false);

  const remoteSyncEnabledRef = useRef<boolean>(false);
  const isHydratingRemoteRef = useRef<boolean>(false);
  const isPullingRemoteRef = useRef<boolean>(false);
  const isSavingRemoteRef = useRef<boolean>(false);
  const lastBackgroundPullAtRef = useRef<number>(0);
  const lastSyncedSnapshotRef = useRef<Record<string, string>>({});
  const offlineBaselineSnapshotRef = useRef<Record<string, string>>({});
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncAttemptRef = useRef<number>(0);
  const pendingSyncRef = useRef<boolean>(false);
  const [syncRetryNonce, setSyncRetryNonce] = useState<number>(0);
  const [showSyncDetails, setShowSyncDetails] = useState<boolean>(false);
  const [syncState, setSyncState] = useState<DataSyncState>({ status: 'idle' });

  const formatSyncTime = () =>
    new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

  const buildCurrentStateMap = () => ({
    patients,
    insuranceProviders,
    practitioners,
    admissions,
    appointments,
    invoices,
    receipts,
    storageLocations,
    medicationCatalog,
    pharmacySuppliers,
    goodsReceipts,
    stockTransfers,
    serviceDotations,
    stockInventories,
    monthlyStockClosings,
    manualStockMovements,
    medications,
    pharmacyInvoices,
    pharmacyReceipts,
    cashierSessions,
    pharmacyInsuranceBordereaux,
    dispensations,
    threads,
    monthlyStats,
    documentHeaderConfig,
    patientCounterConfig,
    hospitalServices,
    medicalCatalogActs,
    medicalActCategories,
  });

  const latestStateMapRef = useRef<Record<string, unknown>>(
    buildCurrentStateMap()
  );
  latestStateMapRef.current = buildCurrentStateMap();

  const extractApiError = async (
    res: Response,
    fallback: string
  ): Promise<string> => {
    try {
      const body = (await res.json()) as { error?: unknown };
      if (typeof body?.error === 'string' && body.error.trim().length > 0) {
        return body.error.trim();
      }
    } catch {
      // ignore non-JSON body
    }
    if (res.status === 413) {
      return 'Données trop volumineuses pour la sauvegarde serveur (erreur 413).';
    }
    if (res.status >= 500) {
      return `${fallback} (erreur serveur ${res.status}).`;
    }
    return fallback;
  };

  const computePendingChanges = (stateMap: Record<string, unknown>) => {
    const changed: Record<string, unknown> = {};
    const nextSnapshots: Record<string, string> = {};
    for (const [key, value] of Object.entries(stateMap)) {
      try {
        const serialized = JSON.stringify(value);
        if (lastSyncedSnapshotRef.current[key] !== serialized) {
          changed[key] = value;
          nextSnapshots[key] = serialized;
        }
      } catch {
        // ignore non-serializable values
      }
    }
    return { changed, nextSnapshots, keys: Object.keys(changed) };
  };

  const applyRemoteCollections = (
    cols: Record<string, unknown>,
    options?: { onlyChanged?: boolean; skipKeys?: Set<string> }
  ): string[] => {
    const onlyChanged = Boolean(options?.onlyChanged);
    const skipKeys = options?.skipKeys;
    const appliedKeys: string[] = [];

    const shouldApply = (key: string, value: unknown): string | null => {
      if (skipKeys?.has(key)) return null;
      let serialized: string;
      try {
        serialized = JSON.stringify(value);
      } catch {
        return null;
      }
      if (onlyChanged && lastSyncedSnapshotRef.current[key] === serialized) {
        return null;
      }
      return serialized;
    };

    const recordApplied = (key: string, serialized: string) => {
      lastSyncedSnapshotRef.current[key] = serialized;
      appliedKeys.push(key);
    };

    const applyArray = <T,>(
      key: string,
      setter: (items: T[]) => void,
      transform?: (items: T[]) => T[]
    ) => {
      const value = cols[key];
      if (!Array.isArray(value)) return;
      const serialized = shouldApply(key, value);
      if (serialized === null) return;
      setter(transform ? transform(value as T[]) : (value as T[]));
      recordApplied(key, serialized);
    };

    applyArray<Patient>('patients', setPatients, (items) =>
      items.map((p) => ({ ...p, barcode: getPatientBarcode(p) }))
    );
    applyArray<InsuranceProvider>('insuranceProviders', setInsuranceProviders);
    applyArray<Practitioner>('practitioners', setPractitioners, (items) =>
      items.map((p) => ({ ...p, active: p.active !== false }))
    );
    applyArray<Admission>('admissions', setAdmissions);
    applyArray<Appointment>('appointments', setAppointments);
    applyArray<Invoice>('invoices', setInvoices);
    applyArray<Receipt>('receipts', setReceipts);
    applyArray<StorageLocation>('storageLocations', setStorageLocations);
    applyArray<MedicationCatalogItem>(
      'medicationCatalog',
      setMedicationCatalog
    );
    applyArray<PharmacySupplier>('pharmacySuppliers', setPharmacySuppliers);
    applyArray<GoodsReceipt>('goodsReceipts', setGoodsReceipts);
    applyArray<StockTransfer>('stockTransfers', setStockTransfers);
    applyArray<ServiceDotation>('serviceDotations', setServiceDotations);
    applyArray<StockInventory>('stockInventories', setStockInventories);
    applyArray<MonthlyStockClosing>(
      'monthlyStockClosings',
      setMonthlyStockClosings
    );
    applyArray<ManualStockMovement>(
      'manualStockMovements',
      setManualStockMovements
    );
    applyArray<MedicationBatch>('medications', setMedications);
    applyArray<PharmacyInvoice>('pharmacyInvoices', setPharmacyInvoices);
    applyArray<PharmacyReceipt>('pharmacyReceipts', setPharmacyReceipts);
    applyArray<CashierSession>('cashierSessions', setCashierSessions);
    applyArray<InsuranceBordereau>(
      'pharmacyInsuranceBordereaux',
      setPharmacyInsuranceBordereaux
    );
    applyArray<DispensationRecord>('dispensations', setDispensations);
    applyArray<PractitionerThread>('threads', setThreads);
    applyArray<MonthlyActivityStat>('monthlyStats', setMonthlyStats);

    if (
      cols.documentHeaderConfig &&
      typeof cols.documentHeaderConfig === 'object'
    ) {
      const serialized = shouldApply(
        'documentHeaderConfig',
        cols.documentHeaderConfig
      );
      if (serialized !== null) {
        setDocumentHeaderConfig(
          cols.documentHeaderConfig as DocumentHeaderConfig
        );
        recordApplied('documentHeaderConfig', serialized);
      }
    }
    if (
      cols.patientCounterConfig &&
      typeof cols.patientCounterConfig === 'object'
    ) {
      const serialized = shouldApply(
        'patientCounterConfig',
        cols.patientCounterConfig
      );
      if (serialized !== null) {
        setPatientCounterConfig(
          sanitizePatientCounterConfig(cols.patientCounterConfig)
        );
        recordApplied('patientCounterConfig', serialized);
      }
    }
    applyArray<HospitalService>('hospitalServices', setHospitalServices);
    applyArray<MedicalCatalogAct>('medicalCatalogActs', setMedicalCatalogActs);
    applyArray<string>('medicalActCategories', setMedicalActCategories);

    return appliedKeys;
  };

  const flushRemoteSync = async (options?: {
    keepalive?: boolean;
  }): Promise<void> => {
    const token = authSession?.token;
    if (!token || !remoteSyncEnabledRef.current || isHydratingRemoteRef.current) {
      return;
    }
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    const { changed, nextSnapshots, keys } = computePendingChanges(
      latestStateMapRef.current
    );
    if (keys.length === 0) {
      pendingSyncRef.current = false;
      return;
    }

    if (!navigator.onLine) {
      const mergedDirty = addOfflineDirtyKeys(keys);
      setOfflinePendingCount(mergedDirty.length);
      pendingSyncRef.current = true;
      setSyncState({
        status: 'offline',
        pendingKeysCount: mergedDirty.length,
      });
      return;
    }

    const attemptId = ++syncAttemptRef.current;
    pendingSyncRef.current = true;
    isSavingRemoteRef.current = true;
    setSyncState((prev) => ({
      ...prev,
      status: 'saving',
      errorMessage: undefined,
      pendingKeysCount: keys.length,
    }));

    const payload = JSON.stringify({ collections: changed });
    const allowKeepalive = Boolean(options?.keepalive && payload.length < 60000);

    try {
      const res = await fetch('/api/data', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-GCsante-Client-Id': clientIdRef.current,
        },
        body: payload,
        ...(allowKeepalive ? { keepalive: true } : {}),
      });
      if (attemptId !== syncAttemptRef.current) return;
      if (res.status === 401) {
        pendingSyncRef.current = false;
        setAuthSession(null);
        return;
      }
      if (!res.ok) {
        const msg = await extractApiError(
          res,
          'Impossible de sauvegarder vos modifications.'
        );
        const mergedDirty = addOfflineDirtyKeys(keys);
        setOfflinePendingCount(mergedDirty.length);
        pendingSyncRef.current = true;
        setSyncState({
          status: 'error',
          errorMessage: msg,
          pendingKeysCount: mergedDirty.length,
        });
        return;
      }
      const data = (await res.json()) as { configured?: boolean };
      if (data?.configured === false) {
        remoteSyncEnabledRef.current = false;
        pendingSyncRef.current = false;
        setSyncState({ status: 'local_only' });
        return;
      }
      lastSyncedSnapshotRef.current = {
        ...lastSyncedSnapshotRef.current,
        ...nextSnapshots,
      };
      const remainingDirty = clearOfflineDirtyKeys(keys);
      setOfflinePendingCount(remainingDirty.length);
      const remaining = computePendingChanges(latestStateMapRef.current);
      pendingSyncRef.current = remaining.keys.length > 0;
      setSyncState({
        status: remaining.keys.length > 0 ? 'saving' : 'synced',
        lastSyncedAt: formatSyncTime(),
        pendingKeysCount: remaining.keys.length,
      });
    } catch {
      if (attemptId !== syncAttemptRef.current) return;
      const mergedDirty = addOfflineDirtyKeys(keys);
      setOfflinePendingCount(mergedDirty.length);
      pendingSyncRef.current = true;
      if (!navigator.onLine) {
        setSyncState({
          status: 'offline',
          pendingKeysCount: mergedDirty.length,
        });
      } else {
        setSyncState({
          status: 'error',
          errorMessage:
            'Serveur inaccessible : vos modifications restent conservées localement et seront renvoyées automatiquement.',
          pendingKeysCount: mergedDirty.length,
        });
      }
    } finally {
      if (attemptId === syncAttemptRef.current) {
        isSavingRemoteRef.current = false;
      }
    }
  };

  const pullRemoteUpdatesSilent = async (options?: {
    force?: boolean;
  }): Promise<void> => {
    const token = authSession?.token;
    if (
      !token ||
      !navigator.onLine ||
      !remoteSyncEnabledRef.current ||
      isHydratingRemoteRef.current ||
      isPullingRemoteRef.current ||
      isSavingRemoteRef.current
    ) {
      return;
    }

    const now = Date.now();
    if (!options?.force && now - lastBackgroundPullAtRef.current < 4000) {
      return;
    }

    // If there are unsaved local edits, silently retry pushing them first
    // so remote snapshots never overwrite user work.
    if (pendingSyncRef.current) {
      lastBackgroundPullAtRef.current = now;
      await flushRemoteSync();
      return;
    }

    isPullingRemoteRef.current = true;
    lastBackgroundPullAtRef.current = now;
    try {
      const res = await fetch('/api/data', {
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status === 401) {
        setAuthSession(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as {
        configured?: boolean;
        collections?: Record<string, unknown>;
      };
      if (data?.configured !== true || !data.collections) return;

      // Re-check for local unsaved edits made while the GET was in flight.
      const { keys: dirtyKeys } = computePendingChanges(
        latestStateMapRef.current
      );
      const skipKeys = new Set(dirtyKeys);

      isHydratingRemoteRef.current = true;
      const updatedKeys = applyRemoteCollections(data.collections, {
        onlyChanged: true,
        skipKeys,
      });
      setTimeout(() => {
        isHydratingRemoteRef.current = false;
      }, 0);

      if (updatedKeys.length > 0) {
        setSyncState((prev) =>
          prev.status === 'error' || prev.status === 'synced'
            ? {
                status: 'synced',
                lastSyncedAt: formatSyncTime(),
                pendingKeysCount: dirtyKeys.length,
              }
            : prev
        );
      }
    } catch {
      // Completely silent background check: keep app usable without popups or flicker
    } finally {
      isPullingRemoteRef.current = false;
    }
  };

  const handleRetrySync = () => {
    if (!authSession) return;
    if (!remoteSyncEnabledRef.current) {
      setSyncRetryNonce((n) => n + 1);
      return;
    }
    void flushRemoteSync();
  };

  const handleSyncBadgeClick = () => {
    if (syncState.status === 'error') {
      handleRetrySync();
      return;
    }
    if (syncState.status === 'local_only' || syncState.status === 'offline') {
      setShowSyncDetails((prev) => !prev);
      return;
    }
    if (syncState.status === 'synced') {
      void flushRemoteSync();
    }
  };

  // Load operational collections from Supabase when configured and authenticated online
  useEffect(() => {
    if (!authSession) {
      remoteSyncEnabledRef.current = false;
      setRemoteSyncReady(false);
      setIsRealtimeConnected(false);
      isHydratingRemoteRef.current = false;
      pendingSyncRef.current = false;
      lastSyncedSnapshotRef.current = {};
      offlineBaselineSnapshotRef.current = {};
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      setSyncState({ status: 'idle' });
      setShowSyncDetails(false);
      return;
    }

    const existingDirty = readOfflineDirtyKeys();
    setOfflinePendingCount(existingDirty.length);

    if (!authSession.token || !navigator.onLine) {
      remoteSyncEnabledRef.current = false;
      const baseline: Record<string, string> = {};
      for (const [k, v] of Object.entries(latestStateMapRef.current)) {
        try {
          baseline[k] = JSON.stringify(v);
        } catch {
          // ignore
        }
      }
      offlineBaselineSnapshotRef.current = baseline;
      setSyncState({
        status: 'offline',
        pendingKeysCount: existingDirty.length,
      });
      return;
    }

    let cancelled = false;
    const token = authSession.token;
    setSyncState((prev) => ({
      ...prev,
      status: 'loading',
      errorMessage: undefined,
    }));

    fetch('/api/data', {
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then(async (res) => {
        if (res.status === 401) {
          if (!cancelled) setAuthSession(null);
          return null;
        }
        if (!res.ok) {
          const msg = await extractApiError(
            res,
            'Impossible de contacter la base de données.'
          );
          if (!cancelled) {
            remoteSyncEnabledRef.current = false;
            setSyncState({
              status: 'error',
              errorMessage: msg,
            });
          }
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (cancelled || !data) return;
        if (data.configured !== true) {
          remoteSyncEnabledRef.current = false;
          pendingSyncRef.current = false;
          setSyncState({ status: 'local_only' });
          return;
        }

        const cols = (data.collections || {}) as Record<string, unknown>;
        const keys = Object.keys(cols);
        const offlineDirtyKeys = readOfflineDirtyKeys();
        const skipDirtySet = new Set(offlineDirtyKeys);

        isHydratingRemoteRef.current = true;
        if (keys.length > 0) {
          // Never overwrite collections that were edited locally while offline.
          applyRemoteCollections(cols, { skipKeys: skipDirtySet });
          if (offlineDirtyKeys.length > 0) {
            pendingSyncRef.current = true;
            setOfflinePendingCount(offlineDirtyKeys.length);
            setSyncState({
              status: 'saving',
              pendingKeysCount: offlineDirtyKeys.length,
            });
          } else {
            pendingSyncRef.current = false;
            setSyncState({
              status: 'synced',
              lastSyncedAt: formatSyncTime(),
            });
          }
        } else {
          // Brand-new Supabase database: seed with current local collections once
          const seed = latestStateMapRef.current;
          setSyncState({ status: 'saving' });
          void fetch('/api/data', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ collections: seed }),
          })
            .then(async (r) => {
              if (cancelled) return;
              if (!r.ok) {
                const msg = await extractApiError(
                  r,
                  'Impossible d’initialiser la base de données.'
                );
                pendingSyncRef.current = true;
                setSyncState({
                  status: 'error',
                  errorMessage: msg,
                  pendingKeysCount: Object.keys(seed).length,
                });
                return;
              }
              const snapshot: Record<string, string> = {};
              for (const [k, v] of Object.entries(seed)) {
                try {
                  snapshot[k] = JSON.stringify(v);
                } catch {
                  // ignore
                }
              }
              lastSyncedSnapshotRef.current = snapshot;
              pendingSyncRef.current = false;
              setSyncState({
                status: 'synced',
                lastSyncedAt: formatSyncTime(),
              });
            })
            .catch(() => {
              if (cancelled) return;
              pendingSyncRef.current = true;
              setSyncState({
                status: 'error',
                errorMessage:
                  'Serveur inaccessible : impossible d’initialiser la base de données.',
                pendingKeysCount: Object.keys(seed).length,
              });
            });
        }

        remoteSyncEnabledRef.current = true;
        setRemoteSyncReady(true);
        setShowSyncDetails(false);
        const hasOfflineQueue = readOfflineDirtyKeys().length > 0;
        setTimeout(() => {
          isHydratingRemoteRef.current = false;
          if (hasOfflineQueue && !cancelled) {
            void flushRemoteSync();
          }
        }, 0);
      })
      .catch(() => {
        if (!cancelled) {
          remoteSyncEnabledRef.current = false;
          if (!navigator.onLine) {
            setSyncState({
              status: 'offline',
              pendingKeysCount: readOfflineDirtyKeys().length,
            });
          } else {
            setSyncState({
              status: 'error',
              errorMessage:
                'Serveur inaccessible : impossible de vérifier la synchronisation. Vos données locales restent accessibles.',
              pendingKeysCount: readOfflineDirtyKeys().length,
            });
          }
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession?.token, syncRetryNonce]);

  useEffect(() => {
    const stateMap = {
      patients,
      insuranceProviders,
      practitioners,
      admissions,
      appointments,
      invoices,
      receipts,
      storageLocations,
      medicationCatalog,
      pharmacySuppliers,
      goodsReceipts,
      stockTransfers,
      serviceDotations,
      stockInventories,
      monthlyStockClosings,
      manualStockMovements,
      medications,
      pharmacyInvoices,
      pharmacyReceipts,
      cashierSessions,
      pharmacyInsuranceBordereaux,
      dispensations,
      threads,
      monthlyStats,
      documentHeaderConfig,
      patientCounterConfig,
      hospitalServices,
      medicalCatalogActs,
      medicalActCategories,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stateMap));
    } catch {
      // ignore storage quota errors
    }

    if (!authSession || isHydratingRemoteRef.current) {
      return;
    }

    // Track locally edited collections while offline so reconnecting online
    // pushes them cleanly without being overwritten by stale server data.
    if (isOfflineSession || !navigator.onLine) {
      const refSnapshot =
        Object.keys(lastSyncedSnapshotRef.current).length > 0
          ? lastSyncedSnapshotRef.current
          : offlineBaselineSnapshotRef.current;
      const offlineChanged: string[] = [];
      for (const [key, value] of Object.entries(stateMap)) {
        try {
          const serialized = JSON.stringify(value);
          if (refSnapshot[key] !== undefined && refSnapshot[key] !== serialized) {
            offlineChanged.push(key);
          }
        } catch {
          // ignore
        }
      }
      if (offlineChanged.length > 0) {
        const mergedDirty = addOfflineDirtyKeys(offlineChanged);
        setOfflinePendingCount(mergedDirty.length);
        pendingSyncRef.current = true;
        setSyncState({
          status: 'offline',
          pendingKeysCount: mergedDirty.length,
        });
      }
      return;
    }

    if (!remoteSyncEnabledRef.current) {
      return;
    }

    const { keys: changedKeys } = computePendingChanges(stateMap);
    if (changedKeys.length === 0) return;

    pendingSyncRef.current = true;
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = setTimeout(() => {
      void flushRemoteSync();
    }, 250);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession, isOfflineSession, patients, insuranceProviders, practitioners, admissions, appointments, invoices, receipts, storageLocations, medicationCatalog, pharmacySuppliers, goodsReceipts, stockTransfers, serviceDotations, stockInventories, monthlyStockClosings, manualStockMovements, medications, pharmacyInvoices, pharmacyReceipts, cashierSessions, pharmacyInsuranceBordereaux, dispensations, threads, monthlyStats, documentHeaderConfig, patientCounterConfig, hospitalServices, medicalCatalogActs, medicalActCategories]);

  // Real-time Server-Sent Events (SSE) stream + same-browser multi-tab storage sync
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      if (isHydratingRemoteRef.current || isSavingRemoteRef.current) return;
      try {
        const incoming = JSON.parse(e.newValue) as Record<string, unknown>;
        if (!incoming || typeof incoming !== 'object') return;
        const { keys: dirtyKeys } = computePendingChanges(
          latestStateMapRef.current
        );
        const skipKeys = new Set(dirtyKeys);
        isHydratingRemoteRef.current = true;
        applyRemoteCollections(incoming, { onlyChanged: true, skipKeys });
        setTimeout(() => {
          isHydratingRemoteRef.current = false;
        }, 0);
      } catch {
        // ignore malformed storage updates
      }
    };
    window.addEventListener('storage', handleStorage);

    const token = authSession?.token;
    if (!token || isOfflineSession || !remoteSyncReady || !navigator.onLine) {
      setIsRealtimeConnected(false);
      return () => {
        window.removeEventListener('storage', handleStorage);
      };
    }

    let closed = false;
    let reconnectAttempt = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;

    const scheduleReconnect = () => {
      if (closed || !navigator.onLine) return;
      const delayMs = Math.min(15000, 1000 * 2 ** reconnectAttempt);
      reconnectAttempt = Math.min(reconnectAttempt + 1, 5);
      reconnectTimer = setTimeout(() => {
        void connectStream();
      }, delayMs);
    };

    const connectStream = async () => {
      if (closed || !navigator.onLine) return;
      controller = new AbortController();
      try {
        const res = await fetch('/api/data/stream', {
          method: 'GET',
          cache: 'no-store',
          headers: {
            Accept: 'text/event-stream',
            Authorization: `Bearer ${token}`,
            'X-GCsante-Client-Id': clientIdRef.current,
          },
          signal: controller.signal,
        });
        if (closed) return;
        if (res.status === 401) {
          setIsRealtimeConnected(false);
          setAuthSession(null);
          return;
        }
        if (res.status === 204 || !res.ok || !res.body) {
          setIsRealtimeConnected(false);
          scheduleReconnect();
          return;
        }

        const wasReconnect = reconnectAttempt > 0;
        reconnectAttempt = 0;
        setIsRealtimeConnected(true);
        if (wasReconnect) {
          void pullRemoteUpdatesSilent({ force: true });
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!closed) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            const lines = frame.split('\n');
            for (const line of lines) {
              if (!line.startsWith('data:')) continue;
              const rawJson = line.slice(5).trim();
              if (!rawJson) continue;
              try {
                const evt = JSON.parse(rawJson) as {
                  type?: string;
                  collections?: Record<string, unknown>;
                  sourceClientId?: string | null;
                };
                if (evt.type !== 'collections_updated' || !evt.collections) {
                  continue;
                }
                if (
                  evt.sourceClientId &&
                  evt.sourceClientId === clientIdRef.current
                ) {
                  continue;
                }
                const { keys: dirtyKeys } = computePendingChanges(
                  latestStateMapRef.current
                );
                const skipKeys = new Set(dirtyKeys);
                isHydratingRemoteRef.current = true;
                const updatedKeys = applyRemoteCollections(evt.collections, {
                  onlyChanged: true,
                  skipKeys,
                });
                setTimeout(() => {
                  isHydratingRemoteRef.current = false;
                }, 0);
                if (updatedKeys.length > 0) {
                  setSyncState((prev) =>
                    prev.status === 'synced' || prev.status === 'error'
                      ? {
                          status: 'synced',
                          lastSyncedAt: formatSyncTime(),
                          pendingKeysCount: dirtyKeys.length,
                        }
                      : prev
                  );
                }
              } catch {
                // ignore malformed SSE chunk
              }
            }
          }
        }
      } catch {
        // stream interrupted or aborted
      } finally {
        if (!closed) {
          setIsRealtimeConnected(false);
          scheduleReconnect();
        }
      }
    };

    void connectStream();

    return () => {
      closed = true;
      setIsRealtimeConnected(false);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      controller?.abort();
      window.removeEventListener('storage', handleStorage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession?.token, isOfflineSession, remoteSyncReady, isOnline]);

  // Track live connectivity, silent background polling, focus refresh, online auto-retry, and safe unload flush
  useEffect(() => {
    const handleGlobalOnline = () => {
      setIsOnline(true);
      if (!authSession) return;
      if (isOfflineSession) {
        setSyncState({
          status: 'offline',
          pendingKeysCount: readOfflineDirtyKeys().length,
        });
        return;
      }
      if (!remoteSyncEnabledRef.current) {
        setSyncRetryNonce((n) => n + 1);
        return;
      }
      if (pendingSyncRef.current || readOfflineDirtyKeys().length > 0) {
        void flushRemoteSync();
      } else {
        void pullRemoteUpdatesSilent({ force: true });
      }
    };

    const handleGlobalOffline = () => {
      setIsOnline(false);
      if (!authSession) return;
      const dirtyCount = readOfflineDirtyKeys().length;
      setSyncState({
        status: 'offline',
        pendingKeysCount: dirtyCount,
      });
    };

    window.addEventListener('online', handleGlobalOnline);
    window.addEventListener('offline', handleGlobalOffline);

    if (!authSession) {
      return () => {
        window.removeEventListener('online', handleGlobalOnline);
        window.removeEventListener('offline', handleGlobalOffline);
      };
    }

    const BACKGROUND_PULL_INTERVAL_MS = 20 * 1000;
    const intervalId = window.setInterval(() => {
      if (
        !isOfflineSession &&
        document.visibilityState === 'visible' &&
        navigator.onLine
      ) {
        void pullRemoteUpdatesSilent();
      }
    }, BACKGROUND_PULL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (!isOfflineSession && navigator.onLine && pendingSyncRef.current) {
          void flushRemoteSync({ keepalive: true });
        }
      } else if (
        document.visibilityState === 'visible' &&
        !isOfflineSession &&
        navigator.onLine
      ) {
        void pullRemoteUpdatesSilent();
      }
    };

    const handleFocus = () => {
      if (!isOfflineSession && navigator.onLine) {
        void pullRemoteUpdatesSilent();
      }
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (
        !isOfflineSession &&
        remoteSyncEnabledRef.current &&
        pendingSyncRef.current
      ) {
        void flushRemoteSync({ keepalive: true });
        e.preventDefault();
        e.returnValue = '';
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleGlobalOnline);
      window.removeEventListener('offline', handleGlobalOffline);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession?.token, isOfflineSession]);

  useEffect(() => {
    applyPrintLayoutRules(resolveDocumentLayout(documentHeaderConfig));
  }, [documentHeaderConfig]);

  const allowedNavIds: NavigationTab[] =
    activeUser.userRole === 'admin'
      ? [
          'dashboard',
          'patients',
          'admissions',
          'appointments',
          'billing_cashier',
          'pharmacy',
          'messaging',
          'doctors',
          'services',
          'users',
          'settings',
        ]
      : activeUser.userRole === 'gerant'
      ? [
          'dashboard',
          'patients',
          'admissions',
          'appointments',
          'billing_cashier',
          'pharmacy',
          'messaging',
          'doctors',
          'services',
          'settings',
        ]
      : activeUser.userRole === 'pgp'
      ? ['dashboard', 'pharmacy', 'messaging', 'settings']
      : activeUser.userRole === 'pharmacie'
      ? ['dashboard', 'pharmacy', 'messaging', 'settings']
      : activeUser.pole === 'bureau_entree'
      ? ['dashboard', 'billing_cashier', 'settings']
      : ['dashboard', 'pharmacy', 'settings'];

  const allowedBureauEntreeSubItems = BUREAU_ENTREE_SUB_ITEMS.filter((sub) => {
    if (activeUser.userRole === 'admin' || activeUser.userRole === 'gerant') {
      return true;
    }
    if (activeUser.pole !== 'bureau_entree') return false;
    if (activeUser.service === 'caisse') {
      return sub.id === 'caisse';
    }
    return sub.id === 'facturation' || sub.id === 'actes';
  });

  const allowedPharmacySubItems = PHARMACY_SUB_ITEMS.filter((sub) => {
    if (activeUser.userRole === 'admin' || activeUser.userRole === 'gerant') {
      return true;
    }
    if (activeUser.pole !== 'pharmacie') return false;
    if (activeUser.userRole === 'caissiere' || activeUser.service === 'caisse') {
      return sub.id === 'caisse';
    }
    if (activeUser.userRole === 'pgp' || activeUser.service === 'stock') {
      return sub.id !== 'facturation' && sub.id !== 'caisse';
    }
    return (
      sub.id === 'facturation' ||
      sub.id === 'dotations_services' ||
      sub.id === 'journal_mouvements' ||
      sub.id === 'synthese_ventes' ||
      sub.id === 'etat_stock' ||
      sub.id === 'liste_medicaments' ||
      sub.id === 'types_prix' ||
      sub.id === 'bordereaux_assurances'
    );
  });

  const visibleNavItems = NAV_ITEMS.filter((item) =>
    allowedNavIds.includes(item.id)
  );

  useEffect(() => {
    if (!allowedNavIds.includes(activeTab)) {
      setActiveTab(
        activeUser.userRole === 'admin' || activeUser.userRole === 'gerant'
          ? 'dashboard'
          : activeUser.pole === 'bureau_entree'
          ? 'billing_cashier'
          : 'pharmacy'
      );
    }
    if (activeUser.pole === 'bureau_entree') {
      const allowedSubIds = allowedBureauEntreeSubItems.map((s) => s.id);
      if (
        allowedSubIds.length > 0 &&
        !allowedSubIds.includes(bureauEntreeSubTab)
      ) {
        setBureauEntreeSubTab(
          activeUser.service === 'caisse' ? 'caisse' : 'facturation'
        );
      }
    } else if (activeUser.pole === 'pharmacie') {
      const allowedSubIds = allowedPharmacySubItems.map((s) => s.id);
      if (allowedSubIds.length > 0 && !allowedSubIds.includes(pharmacySubTab)) {
        const defaultSub: PharmacySubTab =
          activeUser.userRole === 'pgp'
            ? 'etat_stock'
            : activeUser.service === 'caisse'
            ? 'caisse'
            : 'facturation';
        setPharmacySubTab(
          allowedSubIds.includes(defaultSub) ? defaultSub : allowedSubIds[0]
        );
      }
    }
  }, [
    activeUser.userRole,
    activeUser.pole,
    activeUser.service,
    activeTab,
    bureauEntreeSubTab,
    pharmacySubTab,
  ]);

  const applyWorkspaceNavigationForUser = (
    user: AuthenticatedSession['user']
  ) => {
    setMobileMenuOpen(false);
    setPreselectedPatientId(null);

    if (
      user.role === 'admin' ||
      user.userRole === 'admin' ||
      user.userRole === 'gerant'
    ) {
      setActiveTab('dashboard');
      setBureauEntreeSubTab('facturation');
      setPharmacySubTab('facturation');
      setBureauEntreeMenuOpen(true);
      setPharmacyMenuOpen(true);
    } else if (user.pole === 'bureau_entree') {
      setActiveTab('billing_cashier');
      setBureauEntreeSubTab(
        user.service === 'caisse' ? 'caisse' : 'facturation'
      );
      setBureauEntreeMenuOpen(true);
    } else if (user.userRole === 'pgp' || user.service === 'stock') {
      setActiveTab('pharmacy');
      setPharmacySubTab('etat_stock');
      setPharmacyMenuOpen(true);
    } else {
      setActiveTab('pharmacy');
      setPharmacySubTab(user.service === 'caisse' ? 'caisse' : 'facturation');
      setPharmacyMenuOpen(true);
    }
  };

  const handleAuthenticated = (session: AuthenticatedSession) => {
    saveOfflineUserProfile(session.user);
    setIsOfflineSession(false);
    setAuthSession(session);
    applyWorkspaceNavigationForUser(session.user);
  };

  const handleContinueOffline = (user: AuthenticatedSession['user']) => {
    setIsOfflineSession(true);
    setAuthSession({ token: '', user });
    applyWorkspaceNavigationForUser(user);
  };

  const handleLogout = async () => {
    const token = authSession?.token;
    setIsOfflineSession(false);
    setAuthSession(null);
    setManagedUsers([]);
    setMobileMenuOpen(false);
    setPreselectedPatientId(null);
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
      } catch {
        // ignore network errors on logout
      }
    }
  };

  const handleNavigate = (tab: NavigationTab) => {
    if (!allowedNavIds.includes(tab)) return;
    setActiveTab(tab);
    if (tab === 'billing_cashier') {
      setBureauEntreeMenuOpen(true);
      if (
        !(activeUser.pole === 'bureau_entree' && activeUser.service === 'caisse')
      ) {
        setPreselectedPatientId(null);
        setBillingResetNonce((n) => n + 1);
      }
      if (activeUser.pole === 'bureau_entree') {
        setBureauEntreeSubTab(
          activeUser.service === 'caisse' ? 'caisse' : 'facturation'
        );
      }
    } else if (tab === 'pharmacy') {
      setPharmacyMenuOpen(true);
      if (activeUser.pole === 'pharmacie') {
        const allowedSubIds = allowedPharmacySubItems.map((s) => s.id);
        if (
          allowedSubIds.length > 0 &&
          !allowedSubIds.includes(pharmacySubTab)
        ) {
          setPharmacySubTab(
            activeUser.userRole === 'pgp'
              ? 'etat_stock'
              : activeUser.service === 'caisse'
              ? 'caisse'
              : 'facturation'
          );
        }
      }
    }
  };

  const handleNavigateWithPatient = (tab: NavigationTab, patientId: string) => {
    if (!allowedNavIds.includes(tab)) return;
    if (tab === 'billing_cashier') {
      const isCaisseOnly =
        activeUser.pole === 'bureau_entree' && activeUser.service === 'caisse';
      setPreselectedPatientId(isCaisseOnly ? patientId : null);
      setBillingResetNonce((n) => n + 1);
      handleNavigate(tab);
      if (!isCaisseOnly) {
        setBureauEntreeSubTab('facturation');
        setBureauEntreeMenuOpen(true);
      }
      return;
    }
    setPreselectedPatientId(patientId);
    handleNavigate(tab);
  };

  const handleOpenCashierForPatient = (
    module: 'billing_cashier' | 'pharmacy',
    subTab: 'facturation' | 'caisse',
    patientId: string
  ) => {
    if (!allowedNavIds.includes(module)) return;
    setPreselectedPatientId(patientId);
    if (module === 'billing_cashier') {
      setBureauEntreeSubTab(subTab);
      setBureauEntreeMenuOpen(true);
    } else {
      setPharmacySubTab(subTab);
      setPharmacyMenuOpen(true);
    }
    setActiveTab(module);
  };

  // Patient Handlers
  const handleAddPatient = (newPatient: Patient) => {
    setPatients((prev) => [newPatient, ...prev]);
    setPatientCounterConfig((prev) => {
      if (prev.nextNumber === null) return prev;
      const usedSeq = extractPatientSequenceNumber(
        newPatient.id,
        prev.prefix,
        prev.year
      );
      if (usedSeq === null) return prev;
      const next = Math.max(prev.nextNumber, usedSeq + 1);
      return next === prev.nextNumber ? prev : { ...prev, nextNumber: next };
    });
  };

  const handleUpdatePatient = (updated: Patient) => {
    setPatients((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  // Hospital Service Handlers
  const handleAddHospitalService = (service: HospitalService) => {
    setHospitalServices((prev) => [...prev, service]);
  };

  const handleUpdateHospitalService = (
    updated: HospitalService,
    previousName?: string
  ) => {
    setHospitalServices((prev) =>
      prev.map((s) => (s.id === updated.id ? updated : s))
    );
    if (previousName && previousName !== updated.name) {
      setAdmissions((prev) =>
        prev.map((adm) => ({
          ...adm,
          department:
            adm.department === previousName ? updated.name : adm.department,
          serviceStays: adm.serviceStays?.map((st) =>
            st.department === previousName
              ? { ...st, department: updated.name }
              : st
          ),
        }))
      );
      setPractitioners((prev) =>
        prev.map((p) =>
          p.department === previousName ? { ...p, department: updated.name } : p
        )
      );
      setServiceDotations((prev) =>
        prev.map((d) =>
          d.serviceId === updated.id ? { ...d, serviceName: updated.name } : d
        )
      );
    }
  };

  const handleDeleteHospitalService = (serviceId: string) => {
    setHospitalServices((prev) => prev.filter((s) => s.id !== serviceId));
  };

  // Medical Catalog Act Handlers (Bureau d'entrée)
  const handleAddMedicalCatalogAct = (act: MedicalCatalogAct) => {
    setMedicalCatalogActs((prev) => {
      if (prev.some((a) => a.code.toUpperCase() === act.code.toUpperCase())) {
        return prev;
      }
      return [...prev, act];
    });
  };

  const handleUpdateMedicalCatalogAct = (
    updated: MedicalCatalogAct,
    previousCode: string
  ) => {
    setMedicalCatalogActs((prev) =>
      prev.map((a) => (a.code === previousCode ? updated : a))
    );
  };

  // Medical Act Category Handlers (Bureau d'entrée)
  const handleAddMedicalActCategory = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setMedicalActCategories((prev) => {
      if (prev.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      return [...prev, trimmed];
    });
  };

  const handleRenameMedicalActCategory = (oldName: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed || oldName === trimmed) return;
    setMedicalActCategories((prev) => {
      if (
        prev.some(
          (c) =>
            c !== oldName && c.toLowerCase() === trimmed.toLowerCase()
        )
      ) {
        return prev;
      }
      return prev.map((c) => (c === oldName ? trimmed : c));
    });
    setMedicalCatalogActs((prev) =>
      prev.map((a) =>
        a.category === oldName ? { ...a, category: trimmed } : a
      )
    );
  };

  const handleDeleteMedicalActCategory = (name: string) => {
    setMedicalActCategories((prev) => prev.filter((c) => c !== name));
  };

  // Insurance Provider Handlers
  const handleAddInsuranceProvider = (provider: InsuranceProvider) => {
    setInsuranceProviders((prev) => [...prev, provider]);
  };

  const handleUpdateInsuranceProvider = (
    updated: InsuranceProvider,
    previousName?: string
  ) => {
    setInsuranceProviders((prev) =>
      prev.map((ins) => (ins.id === updated.id ? updated : ins))
    );
    if (previousName && previousName !== updated.name) {
      setPatients((prev) =>
        prev.map((p) =>
          p.insuranceProvider === previousName
            ? { ...p, insuranceProvider: updated.name }
            : p
        )
      );
    }
  };

  // Practitioner / Doctor Handlers
  const handleAddPractitioner = (practitioner: Practitioner) => {
    setPractitioners((prev) => [...prev, practitioner]);
  };

  const handleUpdatePractitioner = (
    updated: Practitioner,
    previousName?: string
  ) => {
    setPractitioners((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p))
    );
    if (previousName && previousName !== updated.name) {
      setPatients((prev) =>
        prev.map((pat) => ({
          ...pat,
          clinicalNotes: pat.clinicalNotes.map((n) =>
            n.doctor === previousName ? { ...n, doctor: updated.name } : n
          ),
        }))
      );
      setAdmissions((prev) =>
        prev.map((adm) => ({
          ...adm,
          attendingDoctor:
            adm.attendingDoctor === previousName
              ? updated.name
              : adm.attendingDoctor,
          serviceStays: adm.serviceStays?.map((stay) =>
            stay.attendingDoctor === previousName
              ? { ...stay, attendingDoctor: updated.name }
              : stay
          ),
        }))
      );
      setAppointments((prev) =>
        prev.map((app) =>
          app.doctorName === previousName
            ? { ...app, doctorName: updated.name, specialty: updated.specialty }
            : app
        )
      );
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.doctorName === previousName
            ? { ...inv, doctorName: updated.name }
            : inv
        )
      );
      setPharmacyInvoices((prev) =>
        prev.map((inv) =>
          inv.prescriberName === previousName
            ? { ...inv, prescriberName: updated.name }
            : inv
        )
      );
      setDispensations((prev) =>
        prev.map((disp) =>
          disp.prescriberName === previousName
            ? { ...disp, prescriberName: updated.name }
            : disp
        )
      );
      setThreads((prev) =>
        prev.map((t) => ({
          ...t,
          participants: t.participants.map((name) =>
            name === previousName ? updated.name : name
          ),
          messages: t.messages.map((m) =>
            m.senderName === previousName
              ? { ...m, senderName: updated.name }
              : m
          ),
        }))
      );
    }
  };

  // Admission Handlers
  const handleAddAdmission = (newAdmission: Admission) => {
    setAdmissions((prev) => [newAdmission, ...prev]);
    if (newAdmission.status === 'En cours') {
      setPatients((prev) =>
        prev.map((p) =>
          p.id === newAdmission.patientId ? { ...p, status: 'Hospitalisé' } : p
        )
      );
    }
    setMonthlyStats((prev) =>
      prev.map((m, idx) =>
        idx === prev.length - 1 ? { ...m, admissions: m.admissions + 1 } : m
      )
    );
  };

  const handleUpdateAdmission = (updated: Admission) => {
    setAdmissions((prev) => {
      const nextAdmissions = prev.map((a) =>
        a.id === updated.id ? updated : a
      );
      const stillHospitalized = nextAdmissions.some(
        (a) => a.patientId === updated.patientId && a.status === 'En cours'
      );
      setPatients((prevPatients) =>
        prevPatients.map((p) => {
          if (p.id !== updated.patientId) return p;
          if (stillHospitalized) return { ...p, status: 'Hospitalisé' };
          return p.status === 'Hospitalisé' ? { ...p, status: 'Actif' } : p;
        })
      );
      return nextAdmissions;
    });
  };

  const handleUpdateAdmissionStatus = (
    admissionId: string,
    status: Admission['status'],
    dischargeDateTime?: string
  ) => {
    const target = admissions.find((a) => a.id === admissionId);
    if (!target) return;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const defaultDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
      now.getDate()
    )}`;
    const defaultTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const resolvedDateTime =
      dischargeDateTime?.trim() || `${defaultDate} ${defaultTime}`;
    const [resolvedExitDate, resolvedExitTime] = resolvedDateTime.split(' ');

    const updatedStays = target.serviceStays?.map((stay) => {
      if (status === 'Sortie validée' && stay.status === 'En cours') {
        return {
          ...stay,
          status: 'Sortie validée' as const,
          exitDate: stay.exitDate || resolvedExitDate || defaultDate,
          exitTime: stay.exitTime || resolvedExitTime || defaultTime,
        };
      }
      return stay;
    });

    handleUpdateAdmission({
      ...target,
      status,
      dischargeDate:
        status === 'Sortie validée'
          ? resolvedDateTime
          : status === 'En cours'
          ? undefined
          : target.dischargeDate,
      serviceStays: updatedStays,
    });
  };

  // Appointment Handlers
  const handleAddAppointment = (newApp: Appointment) => {
    setAppointments((prev) => [newApp, ...prev]);
    setMonthlyStats((prev) =>
      prev.map((m, idx) =>
        idx === prev.length - 1
          ? {
              ...m,
              consultations: m.consultations + 1,
              onlineBookings:
                newApp.channel === 'Portail en ligne'
                  ? m.onlineBookings + 1
                  : m.onlineBookings,
            }
          : m
      )
    );
  };

  const handleUpdateAppointmentStatus = (
    id: string,
    status: Appointment['status']
  ) => {
    setAppointments((prev) =>
      prev.map((app) => (app.id === id ? { ...app, status } : app))
    );
  };

  // Medical Acts Billing & Central Cashier Handlers
  const handleCreateInvoice = (newInvoice: Invoice) => {
    setInvoices((prev) => [newInvoice, ...prev]);
    setMonthlyStats((prev) =>
      prev.map((m, idx) =>
        idx === prev.length - 1
          ? { ...m, revenueTotal: m.revenueTotal + newInvoice.subtotal }
          : m
      )
    );
  };

  const handleProcessPayment = (invoiceId: string, newReceipt: Receipt) => {
    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, status: 'Payée', receiptId: newReceipt.id }
          : inv
      )
    );
    setReceipts((prev) => [newReceipt, ...prev]);
    setMonthlyStats((prev) =>
      prev.map((m, idx) =>
        idx === prev.length - 1
          ? { ...m, cashCollected: m.cashCollected + newReceipt.amountDue }
          : m
      )
    );
  };

  const handleCancelInvoice = (
    invoiceId: string,
    cancelledBy: string,
    reason: string
  ) => {
    const target = invoices.find(
      (inv) =>
        inv.id === invoiceId &&
        (inv.status === 'En attente caisse' || inv.status === 'Payée')
    );
    if (!target) return;

    const wasPaid = target.status === 'Payée';
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const finalReason = reason.trim() || 'Annulation en caisse';

    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? {
              ...inv,
              status: 'Annulée',
              cancelledAt: nowStr,
              cancelledBy,
              cancellationReason: finalReason,
            }
          : inv
      )
    );

    if (wasPaid) {
      const linkedReceipt = receipts.find(
        (rec) => rec.invoiceId === invoiceId || (target.receiptId && rec.id === target.receiptId)
      );
      setReceipts((prev) =>
        prev.map((rec) =>
          rec.invoiceId === invoiceId || (target.receiptId && rec.id === target.receiptId)
            ? {
                ...rec,
                status: 'Annulé',
                cancelledAt: nowStr,
                cancelledBy,
                cancellationReason: finalReason,
              }
            : rec
        )
      );
      const amountToDeduct = linkedReceipt ? linkedReceipt.amountDue : target.patientPayable;
      setMonthlyStats((prev) =>
        prev.map((m, idx) =>
          idx === prev.length - 1
            ? {
                ...m,
                revenueTotal: Math.max(0, m.revenueTotal - target.subtotal),
                cashCollected: Math.max(0, m.cashCollected - amountToDeduct),
              }
            : m
        )
      );
    } else {
      setMonthlyStats((prev) =>
        prev.map((m, idx) =>
          idx === prev.length - 1
            ? {
                ...m,
                revenueTotal: Math.max(0, m.revenueTotal - target.subtotal),
              }
            : m
        )
      );
    }
  };

  const handleCancelReceipt = (
    receiptId: string,
    cancelledBy: string,
    reason: string
  ) => {
    const target = receipts.find(
      (rec) => rec.id === receiptId && rec.status !== 'Annulé'
    );
    if (!target) return;

    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const finalReason = reason.trim() || 'Annulation du reçu en caisse';

    setReceipts((prev) =>
      prev.map((rec) =>
        rec.id === receiptId
          ? {
              ...rec,
              status: 'Annulé',
              cancelledAt: nowStr,
              cancelledBy,
              cancellationReason: finalReason,
            }
          : rec
      )
    );

    const linkedInvoice = invoices.find((inv) => inv.id === target.invoiceId);
    if (linkedInvoice && linkedInvoice.status === 'Payée') {
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === target.invoiceId
            ? {
                ...inv,
                status: 'En attente caisse',
                receiptId: undefined,
              }
            : inv
        )
      );
    }

    setMonthlyStats((prev) =>
      prev.map((m, idx) =>
        idx === prev.length - 1
          ? {
              ...m,
              cashCollected: Math.max(0, m.cashCollected - target.amountDue),
            }
          : m
      )
    );
  };

  const handleOpenCashierSession = (session: CashierSession) => {
    setCashierSessions((prev) => [session, ...prev]);
  };

  const handleCloseCashierSession = (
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
  ) => {
    setCashierSessions((prev) =>
      prev.map((sess) =>
        sess.id === sessionId
          ? {
              ...sess,
              status: 'Clôturée',
              ...closingData,
            }
          : sess
      )
    );
  };

  // Pharmacy Entity 1 (Service Facturation des Médicaments) & Entity 2 (Service Caisse Pharmacie)
  const handleSaveDraftPharmacyInvoice = (invoice: PharmacyInvoice) => {
    const draftInvoice: PharmacyInvoice = {
      ...invoice,
      status: 'Non validée',
    };
    setPharmacyInvoices((prev) => {
      const exists = prev.some((i) => i.id === draftInvoice.id);
      if (exists) {
        return prev.map((i) =>
          i.id === draftInvoice.id && i.status === 'Non validée'
            ? draftInvoice
            : i
        );
      }
      return [draftInvoice, ...prev];
    });
  };

  const handleEmitPharmacyInvoice = (invoice: PharmacyInvoice) => {
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const validatedInvoice: PharmacyInvoice = {
      ...invoice,
      status: 'En attente Caisse Pharmacie',
      validatedAt: invoice.validatedAt || nowStr,
      validatedBy: invoice.validatedBy || invoice.billingAgentName,
    };
    setPharmacyInvoices((prev) => {
      const exists = prev.some((i) => i.id === validatedInvoice.id);
      if (exists) {
        return prev.map((i) =>
          i.id === validatedInvoice.id ? validatedInvoice : i
        );
      }
      return [validatedInvoice, ...prev];
    });
    setMonthlyStats((prev) =>
      prev.map((m, idx) =>
        idx === prev.length - 1
          ? { ...m, revenueTotal: m.revenueTotal + validatedInvoice.subtotal }
          : m
      )
    );
  };

  const handleValidatePharmacyInvoice = (
    invoiceId: string,
    validatedBy: string
  ) => {
    const target = pharmacyInvoices.find(
      (i) => i.id === invoiceId && i.status === 'Non validée'
    );
    if (!target) return;

    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setPharmacyInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId && inv.status === 'Non validée'
          ? {
              ...inv,
              status: 'En attente Caisse Pharmacie',
              validatedAt: nowStr,
              validatedBy,
            }
          : inv
      )
    );
    setMonthlyStats((prev) =>
      prev.map((m, idx) =>
        idx === prev.length - 1
          ? { ...m, revenueTotal: m.revenueTotal + target.subtotal }
          : m
      )
    );
  };

  const handleCreateInsuranceBordereau = (bordereau: InsuranceBordereau) => {
    setPharmacyInsuranceBordereaux((prev) => [bordereau, ...prev]);
  };

  const handleRecordInsuranceBordereauPayment = (
    bordereauId: string,
    payment: InsuranceBordereauPayment
  ) => {
    setPharmacyInsuranceBordereaux((prev) =>
      prev.map((b) => {
        if (b.id !== bordereauId) return b;
        const nextPayments = [...b.payments, payment];
        const nextAmountPaid = nextPayments.reduce(
          (sum, p) => sum + p.amount,
          0
        );
        const nextBalanceDue = Math.max(
          0,
          b.totalInsuranceAmount - nextAmountPaid
        );
        const nextStatus: InsuranceBordereauStatus =
          nextBalanceDue === 0
            ? 'Réglé'
            : nextAmountPaid > 0
            ? 'Partiellement réglé'
            : 'Émis / En attente';
        return {
          ...b,
          payments: nextPayments,
          amountPaid: nextAmountPaid,
          balanceDue: nextBalanceDue,
          status: nextStatus,
        };
      })
    );
  };

  const handleDeleteInsuranceBordereau = (bordereauId: string) => {
    setPharmacyInsuranceBordereaux((prev) =>
      prev.filter((b) => !(b.id === bordereauId && b.payments.length === 0))
    );
  };

  const handleDeletePharmacyInvoice = (invoiceId: string) => {
    setPharmacyInvoices((prev) =>
      prev.filter(
        (inv) => !(inv.id === invoiceId && inv.status === 'Non validée')
      )
    );
  };

  const handleCancelPharmacyInvoice = (
    invoiceId: string,
    cancelledBy: string,
    reason: string
  ) => {
    const target = pharmacyInvoices.find(
      (inv) =>
        inv.id === invoiceId &&
        (inv.status === 'En attente Caisse Pharmacie' ||
          inv.status === 'Payée & Délivrée')
    );
    if (!target) return;

    const wasPaidAndDispensed = target.status === 'Payée & Délivrée';
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');

    setPharmacyInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? {
              ...inv,
              status: 'Annulée',
              cancelledAt: nowStr,
              cancelledBy,
              cancellationReason: reason.trim() || 'Annulation de la facture',
            }
          : inv
      )
    );

    if (wasPaidAndDispensed) {
      const finalReason = reason.trim() || 'Annulation de la facture';
      setPharmacyReceipts((prev) =>
        prev.map((rec) =>
          rec.pharmacyInvoiceId === invoiceId ||
          (target.pharmacyReceiptId && rec.id === target.pharmacyReceiptId)
            ? {
                ...rec,
                status: 'Annulé',
                cancelledAt: nowStr,
                cancelledBy,
                cancellationReason: finalReason,
              }
            : rec
        )
      );
      // Restock dispensed batch quantities and remove the associated dispensation
      setMedications((prev) =>
        prev.map((med) => {
          const matchingLines = target.items.filter(
            (it) => it.medicationId === med.id
          );
          if (matchingLines.length === 0) return med;
          const totalRestored = matchingLines.reduce(
            (sum, it) => sum + it.quantity,
            0
          );
          return {
            ...med,
            stockQuantity: med.stockQuantity + totalRestored,
          };
        })
      );
      setDispensations((prev) =>
        prev.filter((d) => d.pharmacyInvoiceId !== invoiceId)
      );
      setMonthlyStats((prev) =>
        prev.map((m, idx) =>
          idx === prev.length - 1
            ? {
                ...m,
                revenueTotal: Math.max(0, m.revenueTotal - target.subtotal),
                cashCollected: Math.max(
                  0,
                  m.cashCollected - target.patientPayable
                ),
                pharmacyDispensations: Math.max(0, m.pharmacyDispensations - 1),
              }
            : m
        )
      );
    } else {
      setMonthlyStats((prev) =>
        prev.map((m, idx) =>
          idx === prev.length - 1
            ? {
                ...m,
                revenueTotal: Math.max(0, m.revenueTotal - target.subtotal),
              }
            : m
        )
      );
    }
  };

  const handleCancelPharmacyReceipt = (
    receiptId: string,
    cancelledBy: string,
    reason: string
  ) => {
    const target = pharmacyReceipts.find(
      (rec) => rec.id === receiptId && rec.status !== 'Annulé'
    );
    if (!target) return;

    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const finalReason = reason.trim() || 'Annulation du reçu en caisse';

    setPharmacyReceipts((prev) =>
      prev.map((rec) =>
        rec.id === receiptId
          ? {
              ...rec,
              status: 'Annulé',
              cancelledAt: nowStr,
              cancelledBy,
              cancellationReason: finalReason,
            }
          : rec
      )
    );

    const linkedInvoice = pharmacyInvoices.find(
      (inv) => inv.id === target.pharmacyInvoiceId
    );
    if (linkedInvoice && linkedInvoice.status === 'Payée & Délivrée') {
      setPharmacyInvoices((prev) =>
        prev.map((inv) =>
          inv.id === target.pharmacyInvoiceId
            ? {
                ...inv,
                status: 'En attente Caisse Pharmacie',
                pharmacyReceiptId: undefined,
              }
            : inv
        )
      );
      setMedications((prev) =>
        prev.map((med) => {
          const matchingLines = linkedInvoice.items.filter(
            (it) => it.medicationId === med.id
          );
          if (matchingLines.length === 0) return med;
          const totalRestored = matchingLines.reduce(
            (sum, it) => sum + it.quantity,
            0
          );
          return {
            ...med,
            stockQuantity: med.stockQuantity + totalRestored,
          };
        })
      );
      setDispensations((prev) =>
        prev.filter((d) => d.pharmacyInvoiceId !== linkedInvoice.id)
      );
      setMonthlyStats((prev) =>
        prev.map((m, idx) =>
          idx === prev.length - 1
            ? {
                ...m,
                cashCollected: Math.max(0, m.cashCollected - target.amountDue),
                pharmacyDispensations: Math.max(0, m.pharmacyDispensations - 1),
              }
            : m
        )
      );
    } else {
      setMonthlyStats((prev) =>
        prev.map((m, idx) =>
          idx === prev.length - 1
            ? {
                ...m,
                cashCollected: Math.max(0, m.cashCollected - target.amountDue),
              }
            : m
        )
      );
    }
  };

  const handleSettlePharmacyInvoice = (
    invoiceId: string,
    receipt: PharmacyReceipt,
    dispensation: DispensationRecord
  ) => {
    setPharmacyInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? {
              ...inv,
              status: 'Payée & Délivrée',
              pharmacyReceiptId: receipt.id,
            }
          : inv
      )
    );
    setPharmacyReceipts((prev) => [receipt, ...prev]);
    setDispensations((prev) => [dispensation, ...prev]);

    // Decrement stock for each medication item from its specific storageLocation / batch
    setMedications((prev) =>
      prev.map((med) => {
        const matchingLines = dispensation.items.filter(
          (it) => it.medicationId === med.id
        );
        if (matchingLines.length === 0) return med;
        const totalTakenFromBatch = matchingLines.reduce(
          (sum, it) => sum + it.quantity,
          0
        );
        return {
          ...med,
          stockQuantity: Math.max(0, med.stockQuantity - totalTakenFromBatch),
        };
      })
    );

    setMonthlyStats((prev) =>
      prev.map((m, idx) =>
        idx === prev.length - 1
          ? {
              ...m,
              cashCollected: m.cashCollected + receipt.amountDue,
              pharmacyDispensations: m.pharmacyDispensations + 1,
            }
          : m
      )
    );
  };

  const handleRestockMedication = (medicationId: string, addedQty: number) => {
    const target = medications.find((m) => m.id === medicationId);
    setMedications((prev) =>
      prev.map((m) =>
        m.id === medicationId
          ? { ...m, stockQuantity: m.stockQuantity + addedQty }
          : m
      )
    );
    if (target && addedQty > 0) {
      const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
      setManualStockMovements((prev) => [
        {
          id: `MAN-RSK-${Date.now()}`,
          timestamp: nowStr,
          movementType: 'Réapprovisionnement direct',
          reference: `RSK-${Date.now().toString().slice(-5)}`,
          medicationId: target.id,
          catalogId: target.catalogId,
          codeCip: target.codeCip,
          medicationName: target.name,
          dci: target.dci,
          batchNumber: target.batchNumber,
          storageLocation: target.storageLocation,
          qtyIn: addedQty,
          qtyOut: 0,
          unitPurchasePrice: target.purchasePrice || 0,
          operatorName: `${activeUser.fullName} (${activeUser.roleLabel})`,
          detail: `Réapprovisionnement rapide (+${addedQty} u.)`,
        },
        ...prev,
      ]);
    }
  };

  const handleAddMedicationBatch = (batch: MedicationBatch) => {
    setMedications((prev) => [batch, ...prev]);
    if (batch.stockQuantity > 0) {
      const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
      setManualStockMovements((prev) => [
        {
          id: `MAN-LOT-${Date.now()}`,
          timestamp: nowStr,
          movementType: 'Approvisionnement lot',
          reference: batch.batchNumber,
          medicationId: batch.id,
          catalogId: batch.catalogId,
          codeCip: batch.codeCip,
          medicationName: batch.name,
          dci: batch.dci,
          batchNumber: batch.batchNumber,
          storageLocation: batch.storageLocation,
          qtyIn: batch.stockQuantity,
          qtyOut: 0,
          unitPurchasePrice: batch.purchasePrice || 0,
          operatorName: `${activeUser.fullName} (${activeUser.roleLabel})`,
          detail: `Entrée nouveau lot dans ${batch.storageLocation}`,
        },
        ...prev,
      ]);
    }
  };

  const handleCreateCatalogMedication = (
    catalogItem: MedicationCatalogItem,
    initialBatches: MedicationBatch[]
  ) => {
    setMedicationCatalog((prev) => [catalogItem, ...prev]);
    if (initialBatches.length > 0) {
      setMedications((prev) => [...initialBatches, ...prev]);
    }
  };

  const handleUpdateCatalogMedication = (
    updatedCatalogItem: MedicationCatalogItem,
    updatedBatches: MedicationBatch[]
  ) => {
    setMedicationCatalog((prev) =>
      prev.map((c) => (c.id === updatedCatalogItem.id ? updatedCatalogItem : c))
    );
    setMedications(updatedBatches);
  };

  const handleAddStorageLocation = (location: StorageLocation) => {
    setStorageLocations((prev) => [...prev, location]);
  };

  const handleAddPharmacySupplier = (supplier: PharmacySupplier) => {
    setPharmacySuppliers((prev) => [...prev, supplier]);
  };

  const handleCreateGoodsReceipt = (receipt: GoodsReceipt) => {
    // Save strictly as pending validation — stock and supplier prices are NOT modified until validated
    setGoodsReceipts((prev) => [receipt, ...prev]);
  };

  const handleValidateGoodsReceipt = (
    receiptId: string,
    validatedBy: string
  ) => {
    const target = goodsReceipts.find((r) => r.id === receiptId);
    if (!target || target.status === 'Validé & Entré en stock') return;

    const now = new Date();
    const validatedAt = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(
      now.getHours()
    ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    setGoodsReceipts((prev) =>
      prev.map((r) =>
        r.id === receiptId
          ? {
              ...r,
              status: 'Validé & Entré en stock',
              validatedAt,
              validatedBy,
            }
          : r
      )
    );

    const createdBatches: MedicationBatch[] = target.items.map((item, idx) => {
      const cat = medicationCatalog.find((c) => c.id === item.catalogId);
      return {
        id: `MED-BR-${Date.now()}-${idx}`,
        catalogId: item.catalogId,
        codeCip: item.codeCip,
        name: item.medicationName,
        dci: item.dci,
        formDosage: cat?.formDosage || 'Conditionnement standard',
        category: cat?.category || 'Antibiotique',
        batchNumber: item.batchNumber,
        expiryDate: item.expiryDate,
        stockQuantity: item.quantityReceived,
        minThreshold: cat?.defaultMinThreshold || 20,
        unitPrice: cat?.defaultUnitPrice || Math.round(item.purchasePrice * 1.35),
        purchasePrice: item.purchasePrice,
        supplierId: target.supplierId,
        supplierName: target.supplierName,
        storageLocation: item.storageLocation,
      };
    });

    // Merge received batches into stock (increment if same catalogId + batchNumber + storageLocation)
    setMedications((prev) => {
      const updated = [...prev];
      const toPrepend: MedicationBatch[] = [];

      for (const incoming of createdBatches) {
        const matchIdx = updated.findIndex(
          (m) =>
            (m.catalogId === incoming.catalogId || m.codeCip === incoming.codeCip) &&
            m.batchNumber.toLowerCase() === incoming.batchNumber.toLowerCase() &&
            m.storageLocation === incoming.storageLocation
        );
        if (matchIdx > -1) {
          updated[matchIdx] = {
            ...updated[matchIdx],
            stockQuantity: updated[matchIdx].stockQuantity + incoming.stockQuantity,
            expiryDate: incoming.expiryDate,
            purchasePrice: incoming.purchasePrice,
            supplierId: incoming.supplierId,
            supplierName: incoming.supplierName,
          };
        } else {
          toPrepend.push(incoming);
        }
      }
      return [...toPrepend, ...updated];
    });

    // Update or add supplier-specific purchase prices on catalog items
    if (target.syncSupplierPrice !== false) {
      setMedicationCatalog((prev) =>
        prev.map((cat) => {
          const matchingItems = target.items.filter(
            (item) => item.catalogId === cat.id
          );
          if (matchingItems.length === 0) return cat;
          let nextSuppliers = [...(cat.suppliers || [])];
          for (const item of matchingItems) {
            const idx = nextSuppliers.findIndex(
              (s) => s.supplierId === target.supplierId
            );
            if (idx > -1) {
              nextSuppliers[idx] = {
                ...nextSuppliers[idx],
                supplierName: target.supplierName,
                purchasePrice: item.purchasePrice,
              };
            } else {
              nextSuppliers.push({
                supplierId: target.supplierId,
                supplierName: target.supplierName,
                purchasePrice: item.purchasePrice,
              });
            }
          }
          return { ...cat, suppliers: nextSuppliers };
        })
      );
    }
  };

  const handleDeleteGoodsReceipt = (receiptId: string) => {
    const target = goodsReceipts.find((r) => r.id === receiptId);
    if (!target || target.status === 'Validé & Entré en stock') return;
    setGoodsReceipts((prev) => prev.filter((r) => r.id !== receiptId));
  };

  const handleCreateStockTransfer = (transfer: StockTransfer) => {
    setStockTransfers((prev) => [transfer, ...prev]);

    setMedications((prev) => {
      const next = [...prev];
      const toPrepend: MedicationBatch[] = [];

      for (const item of transfer.items) {
        // 1. Decrement quantity on source depot batch
        const sourceIdx = next.findIndex(
          (m) => m.id === item.sourceMedicationId
        );
        let sourceMinThreshold = 10;
        if (sourceIdx > -1) {
          sourceMinThreshold = next[sourceIdx].minThreshold;
          next[sourceIdx] = {
            ...next[sourceIdx],
            stockQuantity: Math.max(
              0,
              next[sourceIdx].stockQuantity - item.quantityTransferred
            ),
          };
        }

        // 2. Credit destination depot (merge matching batch or create new lot in destination depot)
        const destIdx = next.findIndex(
          (m) =>
            m.storageLocation === transfer.destinationLocation &&
            ((item.catalogId && m.catalogId === item.catalogId) ||
              m.codeCip === item.codeCip) &&
            m.batchNumber.toLowerCase() === item.batchNumber.toLowerCase()
        );

        if (destIdx > -1) {
          next[destIdx] = {
            ...next[destIdx],
            stockQuantity:
              next[destIdx].stockQuantity + item.quantityTransferred,
            expiryDate: item.expiryDate,
            purchasePrice:
              item.purchasePrice > 0
                ? item.purchasePrice
                : next[destIdx].purchasePrice,
            supplierId: item.supplierId || next[destIdx].supplierId,
            supplierName: item.supplierName || next[destIdx].supplierName,
          };
        } else {
          // Also check if already staged in toPrepend for the same transfer
          const stagedIdx = toPrepend.findIndex(
            (m) =>
              m.storageLocation === transfer.destinationLocation &&
              ((item.catalogId && m.catalogId === item.catalogId) ||
                m.codeCip === item.codeCip) &&
              m.batchNumber.toLowerCase() === item.batchNumber.toLowerCase()
          );
          if (stagedIdx > -1) {
            toPrepend[stagedIdx] = {
              ...toPrepend[stagedIdx],
              stockQuantity:
                toPrepend[stagedIdx].stockQuantity + item.quantityTransferred,
            };
          } else {
            toPrepend.push({
              id: `MED-MVT-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
              catalogId: item.catalogId,
              codeCip: item.codeCip,
              name: item.medicationName,
              dci: item.dci,
              formDosage: item.formDosage,
              category: item.category,
              batchNumber: item.batchNumber,
              expiryDate: item.expiryDate,
              stockQuantity: item.quantityTransferred,
              minThreshold: sourceMinThreshold,
              unitPrice: item.unitPrice,
              purchasePrice: item.purchasePrice,
              supplierId: item.supplierId,
              supplierName: item.supplierName,
              storageLocation: transfer.destinationLocation,
            });
          }
        }
      }

      return [...toPrepend, ...next];
    });
  };

  const handleCreateServiceDotation = (dotation: ServiceDotation) => {
    setServiceDotations((prev) => [dotation, ...prev]);

    setMedications((prev) => {
      const decrements = new Map<string, number>();
      for (const item of dotation.items) {
        decrements.set(
          item.sourceMedicationId,
          (decrements.get(item.sourceMedicationId) || 0) + item.quantity
        );
      }
      return prev.map((m) => {
        const qty = decrements.get(m.id);
        if (!qty) return m;
        return {
          ...m,
          stockQuantity: Math.max(0, m.stockQuantity - qty),
        };
      });
    });
  };

  const handleCancelServiceDotation = (
    dotationId: string,
    cancelledBy: string
  ) => {
    const target = serviceDotations.find((d) => d.id === dotationId);
    if (!target || target.status === 'Annulée') return;

    const now = new Date();
    const cancelledAt = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(
      now.getHours()
    ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    setServiceDotations((prev) =>
      prev.map((d) =>
        d.id === dotationId
          ? {
              ...d,
              status: 'Annulée',
              cancelledAt,
              cancelledBy,
            }
          : d
      )
    );

    setMedications((prev) => {
      const restores = new Map<string, number>();
      for (const item of target.items) {
        restores.set(
          item.sourceMedicationId,
          (restores.get(item.sourceMedicationId) || 0) + item.quantity
        );
      }
      return prev.map((m) => {
        const qty = restores.get(m.id);
        if (!qty) return m;
        return {
          ...m,
          stockQuantity: m.stockQuantity + qty,
        };
      });
    });
  };

  const handleCreateStockInventory = (inventory: StockInventory) => {
    setStockInventories((prev) => [inventory, ...prev]);

    if (inventory.applyStockAdjustment) {
      const physicalMap = new Map<string, number>();
      for (const item of inventory.items) {
        physicalMap.set(item.medicationId, item.physicalQuantity);
      }
      setMedications((prev) =>
        prev.map((m) =>
          physicalMap.has(m.id)
            ? { ...m, stockQuantity: Math.max(0, physicalMap.get(m.id) ?? m.stockQuantity) }
            : m
        )
      );
    }
  };

  const handleCloseMonthlyStock = (closing: MonthlyStockClosing) => {
    setMonthlyStockClosings((prev) => [
      closing,
      ...prev.filter((c) => c.monthKey !== closing.monthKey),
    ]);

    // Deduct declared monthly losses from live batch quantities so next month's Initial Stock === live stock
    const lossUpdatedFinalStock = new Map<string, number>();
    for (const item of closing.items) {
      if ((item.lossQty || 0) > 0) {
        lossUpdatedFinalStock.set(item.medicationId, item.finalStock);
      }
    }
    if (lossUpdatedFinalStock.size > 0) {
      setMedications((prev) =>
        prev.map((m) =>
          lossUpdatedFinalStock.has(m.id)
            ? {
                ...m,
                stockQuantity: Math.max(
                  0,
                  lossUpdatedFinalStock.get(m.id) ?? m.stockQuantity
                ),
              }
            : m
        )
      );
    }
  };

  const handleImportStockExcel = (payload: StockExcelImportPayload) => {
    const validRows = payload.rows.filter((r) => r.valid);
    if (validRows.length === 0) return;

    // 1. Register any brand-new medications into the catalog first
    const newCatalogMap = new Map<string, MedicationCatalogItem>();
    const existingCatalogKeys = new Map<string, string>();
    for (const c of medicationCatalog) {
      if (c.codeCip) existingCatalogKeys.set(`cip:${c.codeCip.toLowerCase()}`, c.id);
      existingCatalogKeys.set(`name:${c.name.toLowerCase()}`, c.id);
    }

    const baseCatalogIndex = medicationCatalog.length;
    const resolvedCatalogIdByRow = new Map<number, string>();

    for (const row of validRows) {
      const cipKey = row.codeCip ? `cip:${row.codeCip.toLowerCase()}` : '';
      const nameKey = `name:${row.name.toLowerCase()}`;
      const existingId =
        row.catalogId ||
        (cipKey ? existingCatalogKeys.get(cipKey) : undefined) ||
        existingCatalogKeys.get(nameKey);

      if (existingId) {
        resolvedCatalogIdByRow.set(row.rowNumber, existingId);
      } else {
        const dedupeKey = cipKey || nameKey;
        let created = newCatalogMap.get(dedupeKey);
        if (!created) {
          const newId = `CAT-MED-IMP-${Date.now().toString().slice(-4)}-${
            baseCatalogIndex + newCatalogMap.size + 1
          }`;
          created = {
            id: newId,
            codeCip: row.codeCip,
            name: row.name,
            dci: row.dci,
            formDosage: row.formDosage,
            category: row.category,
            defaultUnitPrice: row.unitPrice,
            defaultMinThreshold: row.minThreshold,
            suppliers:
              row.supplierId && row.supplierName && row.purchasePrice > 0
                ? [
                    {
                      supplierId: row.supplierId,
                      supplierName: row.supplierName,
                      purchasePrice: row.purchasePrice,
                    },
                  ]
                : [],
          };
          newCatalogMap.set(dedupeKey, created);
          if (cipKey) existingCatalogKeys.set(cipKey, created.id);
          existingCatalogKeys.set(nameKey, created.id);
        }
        resolvedCatalogIdByRow.set(row.rowNumber, created.id);
      }
    }

    if (newCatalogMap.size > 0) {
      setMedicationCatalog((prev) => [
        ...Array.from(newCatalogMap.values()),
        ...prev,
      ]);
    }

    // 2. Apply imported batches strictly to payload.storageLocation
    const nowStamp = Date.now();
    setMedications((prev) => {
      const baseList =
        payload.importMode === 'replace_location'
          ? prev.filter((m) => m.storageLocation !== payload.storageLocation)
          : [...prev];

      const toPrepend: MedicationBatch[] = [];

      validRows.forEach((row, idx) => {
        const resolvedCatId = resolvedCatalogIdByRow.get(row.rowNumber);
        const matchesBatch = (m: MedicationBatch) =>
          m.storageLocation === payload.storageLocation &&
          ((resolvedCatId && m.catalogId === resolvedCatId) ||
            (row.codeCip &&
              m.codeCip.toLowerCase() === row.codeCip.toLowerCase()) ||
            m.name.toLowerCase() === row.name.toLowerCase()) &&
          m.batchNumber.toLowerCase() === row.batchNumber.toLowerCase();

        const existingIdx = baseList.findIndex(matchesBatch);
        if (existingIdx > -1) {
          const existing = baseList[existingIdx];
          baseList[existingIdx] = {
            ...existing,
            catalogId: resolvedCatId || existing.catalogId,
            expiryDate: row.expiryDate || existing.expiryDate,
            stockQuantity:
              payload.importMode === 'merge_add'
                ? existing.stockQuantity + row.stockQuantity
                : row.stockQuantity,
            minThreshold: row.minThreshold,
            unitPrice: row.unitPrice,
            purchasePrice:
              row.purchasePrice > 0
                ? row.purchasePrice
                : existing.purchasePrice,
            supplierId: row.supplierId || existing.supplierId,
            supplierName: row.supplierName || existing.supplierName,
          };
          return;
        }

        const stagedIdx = toPrepend.findIndex(matchesBatch);
        if (stagedIdx > -1) {
          toPrepend[stagedIdx] = {
            ...toPrepend[stagedIdx],
            stockQuantity:
              payload.importMode === 'merge_replace'
                ? row.stockQuantity
                : toPrepend[stagedIdx].stockQuantity + row.stockQuantity,
          };
          return;
        }

        toPrepend.push({
          id: `MED-XLS-${nowStamp}-${idx + 1}`,
          catalogId: resolvedCatId,
          codeCip: row.codeCip,
          name: row.name,
          dci: row.dci,
          formDosage: row.formDosage,
          category: row.category,
          batchNumber: row.batchNumber,
          expiryDate: row.expiryDate,
          stockQuantity: row.stockQuantity,
          minThreshold: row.minThreshold,
          unitPrice: row.unitPrice,
          purchasePrice: row.purchasePrice,
          supplierId: row.supplierId,
          supplierName: row.supplierName,
          storageLocation: payload.storageLocation,
        });
      });

      return [...toPrepend, ...baseList];
    });

    // 3. Log Excel import entries into manualStockMovements for Journal des mouvements traceability
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const importRef = `XLS-${nowStamp.toString().slice(-6)}`;
    const loggedMovements: ManualStockMovement[] = validRows
      .filter((row) => row.stockQuantity > 0)
      .map((row, idx) => ({
        id: `MAN-XLS-${nowStamp}-${idx + 1}`,
        timestamp: nowStr,
        movementType: 'Import Excel',
        reference: importRef,
        catalogId: resolvedCatalogIdByRow.get(row.rowNumber),
        codeCip: row.codeCip,
        medicationName: row.name,
        dci: row.dci,
        batchNumber: row.batchNumber,
        storageLocation: payload.storageLocation,
        qtyIn: row.stockQuantity,
        qtyOut: 0,
        unitPurchasePrice: row.purchasePrice,
        operatorName: `${activeUser.fullName} (${activeUser.roleLabel})`,
        detail: `Import Excel (${payload.fileName})`,
      }));
    if (loggedMovements.length > 0) {
      setManualStockMovements((prev) => [...loggedMovements, ...prev]);
    }
  };

  const handleUpdateUserStorageLocations = async (
    userId: string,
    locationIds: string[]
  ) => {
    if (!authSession || authSession.user.role !== 'admin') return;
    if (locationIds.length === 0) return;

    try {
      const res = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authSession.token}`,
        },
        body: JSON.stringify({ allowedStorageLocationIds: locationIds }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.user) {
        setManagedUsers((prev) =>
          prev.map((u) => (u.id === data.user.id ? data.user : u))
        );
      }
    } catch {
      // ignore transient network errors
    }
  };

  // Secure Messaging Handlers
  const handleSendMessage = (threadId: string, message: SecureMessage) => {
    setThreads((prev) =>
      prev.map((thr) =>
        thr.id === threadId
          ? { ...thr, messages: [...thr.messages, message] }
          : thr
      )
    );
  };

  const handleCreateThread = (newThread: PractitionerThread) => {
    setThreads((prev) => [newThread, ...prev]);
  };

  const handleResetDemo = async () => {
    if (!isAdmin || wipeInProgress) return;
    setWipeInProgress(true);
    setWipeFeedback(null);
    try {
      if (authSession?.token && !isOfflineSession && navigator.onLine) {
        const res = await fetch('/api/data', {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${authSession.token}`,
            'x-gcsante-client-id': clientIdRef.current,
          },
        });
        if (!res.ok) {
          const errMsg = await extractApiError(
            res,
            'Impossible de vider la base de données distante.'
          );
          setWipeFeedback(errMsg);
          return;
        }
      }
      localStorage.removeItem(STORAGE_KEY);
      setPatients([]);
      setInsuranceProviders([]);
      setAdmissions([]);
      setAppointments([]);
      setInvoices([]);
      setReceipts([]);
      setStorageLocations([]);
      setMedicationCatalog([]);
      setPharmacySuppliers([]);
      setGoodsReceipts([]);
      setStockTransfers([]);
      setServiceDotations([]);
      setStockInventories([]);
      setMonthlyStockClosings([]);
      setManualStockMovements([]);
      setMedications([]);
      setPharmacyInvoices([]);
      setPharmacyReceipts([]);
      setCashierSessions([]);
      setPharmacyInsuranceBordereaux([]);
      setDispensations([]);
      setThreads([]);
      setMonthlyStats([]);
      setPractitioners([]);
      setHospitalServices([]);
      setMedicalCatalogActs([]);
      setMedicalActCategories([]);
      clearOfflineDirtyKeys();
      setOfflinePendingCount(0);
      setShowWipeConfirm(false);
    } catch {
      setWipeFeedback('Erreur réseau lors du vidage de la base de données.');
    } finally {
      setWipeInProgress(false);
    }
  };

  const currentNav =
    NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const currentBureauEntreeSub =
    BUREAU_ENTREE_SUB_ITEMS.find((s) => s.id === bureauEntreeSubTab) ||
    BUREAU_ENTREE_SUB_ITEMS[0];
  const currentPharmacySub =
    PHARMACY_SUB_ITEMS.find((s) => s.id === pharmacySubTab) ||
    PHARMACY_SUB_ITEMS[0];
  const pendingCashierCount = invoices.filter(
    (i) => i.status === 'En attente caisse'
  ).length;
  const pendingPharmacyCashierCount = pharmacyInvoices.filter(
    (i) => i.status === 'En attente Caisse Pharmacie'
  ).length;

  const pharmacyBillingUsers: ActiveUserProfile[] = managedUsers
    .filter((u) => u.userRole === 'pharmacie')
    .map(managedUserToProfile);

  // Opening Gate: Require authentication online, or allow continuing with cached profile when offline
  if (!authSession) {
    return (
      <>
        <OfflineIndicator pendingCount={offlinePendingCount} />
        <LoginPage
          onAuthenticated={handleAuthenticated}
          onContinueOffline={handleContinueOffline}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-slate-900 text-slate-100 border-r border-slate-800 no-print">
        {/* Brand Wordmark */}
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white">
              <Activity className="w-4 h-4" />
            </div>
            <span className="text-lg font-bold tracking-tight text-white font-display whitespace-nowrap">
              GCsanté
            </span>
          </button>
        </div>

        {/* Navigation Links (strictly filtered by active user pole + service) */}
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            if (item.id === 'billing_cashier') {
              return (
                <div key={item.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeTab !== 'billing_cashier') {
                        handleNavigate('billing_cashier');
                      } else {
                        setBureauEntreeMenuOpen((prev) => !prev);
                      }
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-slate-800 text-white font-semibold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      {activeUser.service === 'caisse' &&
                        pendingCashierCount > 0 && (
                          <span className="font-mono text-[11px] tabular-nums text-teal-400">
                            ({pendingCashierCount})
                          </span>
                        )}
                      {bureauEntreeMenuOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </span>
                  </button>

                  {bureauEntreeMenuOpen && (
                    <div className="ml-5 pl-3 border-l border-slate-800 space-y-0.5 py-1">
                      {allowedBureauEntreeSubItems.map((sub) => {
                        const isSubActive =
                          activeTab === 'billing_cashier' &&
                          bureauEntreeSubTab === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              setActiveTab('billing_cashier');
                              setBureauEntreeSubTab(sub.id);
                              if (sub.id === 'facturation') {
                                setPreselectedPatientId(null);
                                setBillingResetNonce((n) => n + 1);
                              }
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isSubActive
                                ? 'bg-teal-600 text-white font-semibold'
                                : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200 font-medium'
                            }`}
                          >
                            <span>{sub.label}</span>
                            {sub.id === 'caisse' && pendingCashierCount > 0 && (
                              <span
                                className={`font-mono text-[11px] tabular-nums ${
                                  isSubActive
                                    ? 'text-white opacity-95'
                                    : 'text-teal-400'
                                }`}
                              >
                                ({pendingCashierCount})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            if (item.id === 'pharmacy') {
              return (
                <div key={item.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeTab !== 'pharmacy') {
                        handleNavigate('pharmacy');
                      } else {
                        setPharmacyMenuOpen((prev) => !prev);
                      }
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-slate-800 text-white font-semibold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      {activeUser.service === 'caisse' &&
                        pendingPharmacyCashierCount > 0 && (
                          <span className="font-mono text-[11px] tabular-nums text-teal-400">
                            ({pendingPharmacyCashierCount})
                          </span>
                        )}
                      {pharmacyMenuOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </span>
                  </button>

                  {pharmacyMenuOpen && (
                    <div className="ml-5 pl-3 border-l border-slate-800 space-y-0.5 py-1">
                      {allowedPharmacySubItems.map((sub) => {
                        const isSubActive =
                          activeTab === 'pharmacy' && pharmacySubTab === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              setActiveTab('pharmacy');
                              setPharmacySubTab(sub.id);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isSubActive
                                ? 'bg-teal-600 text-white font-semibold'
                                : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200 font-medium'
                            }`}
                          >
                            <span>{sub.label}</span>
                            {sub.id === 'caisse' &&
                              pendingPharmacyCashierCount > 0 && (
                                <span
                                  className={`font-mono text-[11px] tabular-nums ${
                                    isSubActive
                                      ? 'text-white opacity-95'
                                      : 'text-teal-400'
                                  }`}
                                >
                                  ({pendingPharmacyCashierCount})
                                </span>
                              )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-teal-600 text-white font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Authenticated User & Logout */}
        <div className="p-4 border-t border-slate-800 space-y-2.5">
          <div className="text-xs space-y-0.5">
            <p className="text-[10px] uppercase tracking-wider font-semibold text-teal-400">
              {activeUser.roleLabel} · {activeUser.serviceLabel}
            </p>
            <p className="font-semibold text-white truncate">
              {activeUser.fullName}
            </p>
            <p className="text-slate-400 text-[11px] truncate">
              {authSession.user.email}
            </p>
          </div>

          <PWAInstallButton variant="sidebar" />

          {isAdmin ? (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setWipeFeedback(null);
                  setShowWipeConfirm(true);
                }}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-rose-300 bg-slate-800 hover:bg-rose-900/70 hover:text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
                title="Vider toutes les données opérationnelles et la base de données"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                Vider BD
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-slate-200 bg-slate-800 hover:bg-red-900/70 hover:text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-3 h-3 shrink-0" />
                Déconnexion
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-medium text-slate-200 bg-slate-800 hover:bg-red-900/70 hover:text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              Se déconnecter
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 max-w-xs bg-slate-900 text-white flex flex-col justify-between p-4 z-10 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <span className="text-lg font-bold font-display">GCsanté</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="mt-4 space-y-1">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;

                  if (item.id === 'billing_cashier') {
                    return (
                      <div key={item.id} className="space-y-1">
                        <button
                          type="button"
                          onClick={() =>
                            setBureauEntreeMenuOpen((prev) => !prev)
                          }
                          className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                            isActive
                              ? 'bg-slate-800 text-white font-semibold'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{item.label}</span>
                          </span>
                          {bureauEntreeMenuOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          )}
                        </button>
                        {bureauEntreeMenuOpen && (
                          <div className="ml-5 pl-3 border-l border-slate-800 space-y-0.5 py-1">
                            {allowedBureauEntreeSubItems.map((sub) => {
                              const isSubActive =
                                activeTab === 'billing_cashier' &&
                                bureauEntreeSubTab === sub.id;
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveTab('billing_cashier');
                                    setBureauEntreeSubTab(sub.id);
                                    if (sub.id === 'facturation') {
                                      setPreselectedPatientId(null);
                                      setBillingResetNonce((n) => n + 1);
                                    }
                                    setMobileMenuOpen(false);
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-md whitespace-nowrap ${
                                    isSubActive
                                      ? 'bg-teal-600 text-white font-semibold'
                                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                                  }`}
                                >
                                  <span>{sub.label}</span>
                                  {sub.id === 'caisse' &&
                                    pendingCashierCount > 0 && (
                                      <span className="font-mono text-[11px] tabular-nums">
                                        ({pendingCashierCount})
                                      </span>
                                    )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  if (item.id === 'pharmacy') {
                    return (
                      <div key={item.id} className="space-y-1">
                        <button
                          type="button"
                          onClick={() => setPharmacyMenuOpen((prev) => !prev)}
                          className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                            isActive
                              ? 'bg-slate-800 text-white font-semibold'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{item.label}</span>
                          </span>
                          {pharmacyMenuOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          )}
                        </button>
                        {pharmacyMenuOpen && (
                          <div className="ml-5 pl-3 border-l border-slate-800 space-y-0.5 py-1">
                            {allowedPharmacySubItems.map((sub) => {
                              const isSubActive =
                                activeTab === 'pharmacy' &&
                                pharmacySubTab === sub.id;
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveTab('pharmacy');
                                    setPharmacySubTab(sub.id);
                                    setMobileMenuOpen(false);
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-md whitespace-nowrap ${
                                    isSubActive
                                      ? 'bg-teal-600 text-white font-semibold'
                                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                                  }`}
                                >
                                  <span>{sub.label}</span>
                                  {sub.id === 'caisse' &&
                                    pendingPharmacyCashierCount > 0 && (
                                      <span className="font-mono text-[11px] tabular-nums">
                                        ({pendingPharmacyCashierCount})
                                      </span>
                                    )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        handleNavigate(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                        isActive
                          ? 'bg-teal-600 text-white'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-800 space-y-2">
              <div className="text-xs">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-teal-400">
                  {activeUser.roleLabel} · {activeUser.serviceLabel}
                </p>
                <p className="font-semibold text-white">{activeUser.fullName}</p>
                <p className="text-slate-400 text-[11px] truncate">
                  {authSession.user.email}
                </p>
              </div>
              <PWAInstallButton variant="sidebar" />
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-medium text-slate-200 bg-slate-800 hover:bg-red-900/70 rounded-md"
              >
                <LogOut className="w-3.5 h-3.5" />
                Se déconnecter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract (SaaS Breadcrumb on Left + Contextual Queue & Active Profile Switcher on Right) */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-6 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500 truncate">
              <span className="font-medium text-slate-700">GCsanté</span>
              <span className="mx-2">/</span>
              {activeTab === 'billing_cashier' ? (
                <>
                  <span className="font-medium text-slate-700">
                    Bureau d’entrée
                  </span>
                  <span className="mx-2">/</span>
                  <span className="font-semibold text-slate-900">
                    {currentBureauEntreeSub.label} —{' '}
                    {currentBureauEntreeSub.breadcrumb}
                  </span>
                </>
              ) : activeTab === 'pharmacy' ? (
                <>
                  <span className="font-medium text-slate-700">Pharmacie</span>
                  <span className="mx-2">/</span>
                  <span className="font-semibold text-slate-900">
                    {currentPharmacySub.label} — {currentPharmacySub.breadcrumb}
                  </span>
                </>
              ) : (
                <span className="font-semibold text-slate-900">
                  {currentNav.breadcrumb}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeUser.pole === 'bureau_entree' &&
              activeUser.service === 'caisse' && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('billing_cashier');
                    setBureauEntreeSubTab('caisse');
                    setBureauEntreeMenuOpen(true);
                  }}
                  className="hidden sm:inline-flex items-center px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                >
                  Caisse Bureau d’entrée ({pendingCashierCount} en attente)
                </button>
              )}

            {activeUser.pole === 'pharmacie' &&
              activeUser.service === 'caisse' && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('pharmacy');
                    setPharmacySubTab('caisse');
                    setPharmacyMenuOpen(true);
                  }}
                  className="hidden sm:inline-flex items-center px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                >
                  Caisse Pharmacie ({pendingPharmacyCashierCount} en attente)
                </button>
              )}

            <div className="hidden md:flex items-center gap-2 text-xs text-slate-700 px-3 py-1.5 border border-slate-200 bg-slate-50 rounded-lg whitespace-nowrap shrink-0">
              <UserCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
              <span className="font-semibold text-slate-900">
                {activeUser.fullName}
              </span>
              <span className="text-slate-400">·</span>
              <span className="font-medium text-teal-800">
                {activeUser.roleLabel}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-600">
                {activeUser.poleLabel} — {activeUser.serviceLabel}
              </span>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavigate('users')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserCog className="w-3.5 h-3.5 shrink-0" />
                <span>Utilisateurs</span>
              </button>
            )}

            <SyncStatusBadge
              syncState={syncState}
              isRealtimeConnected={isRealtimeConnected}
              onClick={handleSyncBadgeClick}
            />

            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </header>

        <SyncStatusBanner
          syncState={syncState}
          showDetails={showSyncDetails}
          isOfflineSession={isOfflineSession}
          isOnline={isOnline}
          onRetry={handleRetrySync}
          onReconnectLogin={handleLogout}
          onDismiss={() => setShowSyncDetails(false)}
        />

        {/* Active Module Viewport */}
        <main className="flex-1 p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardModule
              monthlyStats={monthlyStats}
              admissions={admissions}
              appointments={appointments}
              invoices={invoices}
              receipts={receipts}
              pharmacyInvoices={pharmacyInvoices}
              pharmacyReceipts={pharmacyReceipts}
              medications={medications}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'patients' && allowedNavIds.includes('patients') && (
            <PatientsModule
              patients={patients}
              admissions={admissions}
              insuranceProviders={insuranceProviders}
              practitioners={practitioners}
              documentHeaderConfig={documentHeaderConfig}
              patientCounterConfig={patientCounterConfig}
              onUpdatePatientCounterConfig={(config) =>
                setPatientCounterConfig(sanitizePatientCounterConfig(config))
              }
              activeUserName={activeUser.fullName}
              onAddPatient={handleAddPatient}
              onUpdatePatient={handleUpdatePatient}
              onAddInsuranceProvider={handleAddInsuranceProvider}
              onUpdateInsuranceProvider={handleUpdateInsuranceProvider}
              onNavigateWithPatient={handleNavigateWithPatient}
            />
          )}

          {activeTab === 'admissions' &&
            allowedNavIds.includes('admissions') && (
              <AdmissionsModule
                admissions={admissions}
                patients={patients}
                practitioners={practitioners}
                invoices={invoices}
                pharmacyInvoices={pharmacyInvoices}
                documentHeaderConfig={documentHeaderConfig}
                hospitalServices={hospitalServices}
                onAddHospitalService={handleAddHospitalService}
                onUpdateHospitalService={handleUpdateHospitalService}
                onDeleteHospitalService={handleDeleteHospitalService}
                preselectedPatientId={preselectedPatientId}
                onClearPreselectedPatient={() => setPreselectedPatientId(null)}
                onAddAdmission={handleAddAdmission}
                onUpdateAdmission={handleUpdateAdmission}
                onUpdateAdmissionStatus={handleUpdateAdmissionStatus}
                onOpenCashier={handleOpenCashierForPatient}
              />
            )}

          {activeTab === 'appointments' &&
            allowedNavIds.includes('appointments') && (
              <AppointmentsModule
                appointments={appointments}
                patients={patients}
                practitioners={practitioners}
                preselectedPatientId={preselectedPatientId}
                onClearPreselectedPatient={() => setPreselectedPatientId(null)}
                onAddAppointment={handleAddAppointment}
                onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
                onNavigateWithPatient={handleNavigateWithPatient}
              />
            )}

          {activeTab === 'billing_cashier' &&
            allowedNavIds.includes('billing_cashier') && (
              <BillingCashierModule
                activeSubTab={bureauEntreeSubTab}
                activeUser={activeUser}
                invoices={invoices}
                receipts={receipts}
                patients={patients}
                practitioners={practitioners}
                documentHeaderConfig={documentHeaderConfig}
                medicalCatalogActs={medicalCatalogActs}
                medicalActCategories={medicalActCategories}
                onAddMedicalCatalogAct={handleAddMedicalCatalogAct}
                onUpdateMedicalCatalogAct={handleUpdateMedicalCatalogAct}
                onAddMedicalActCategory={handleAddMedicalActCategory}
                onRenameMedicalActCategory={handleRenameMedicalActCategory}
                onDeleteMedicalActCategory={handleDeleteMedicalActCategory}
                preselectedPatientId={preselectedPatientId}
                billingResetNonce={billingResetNonce}
                onClearPreselectedPatient={() => setPreselectedPatientId(null)}
                onCreateInvoice={handleCreateInvoice}
                onProcessPayment={handleProcessPayment}
                onCancelInvoice={handleCancelInvoice}
                onCancelReceipt={handleCancelReceipt}
                cashierSessions={cashierSessions}
                onOpenCashierSession={handleOpenCashierSession}
                onCloseCashierSession={handleCloseCashierSession}
              />
            )}

          {activeTab === 'pharmacy' && allowedNavIds.includes('pharmacy') && (
            <PharmacyModule
              activeSubTab={pharmacySubTab}
              activeUser={activeUser}
              isAdmin={isAdmin}
              pharmacyBillingUsers={pharmacyBillingUsers}
              onUpdateUserStorageLocations={handleUpdateUserStorageLocations}
              onChangeSubTab={setPharmacySubTab}
              documentHeaderConfig={documentHeaderConfig}
              medications={medications}
              medicationCatalog={medicationCatalog}
              storageLocations={storageLocations}
              pharmacySuppliers={pharmacySuppliers}
              goodsReceipts={goodsReceipts}
              stockTransfers={stockTransfers}
              serviceDotations={serviceDotations}
              stockInventories={stockInventories}
              monthlyStockClosings={monthlyStockClosings}
              manualStockMovements={manualStockMovements}
              pharmacyInvoices={pharmacyInvoices}
              pharmacyReceipts={pharmacyReceipts}
              cashierSessions={cashierSessions}
              onOpenCashierSession={handleOpenCashierSession}
              onCloseCashierSession={handleCloseCashierSession}
              insuranceProviders={insuranceProviders}
              insuranceBordereaux={pharmacyInsuranceBordereaux}
              dispensations={dispensations}
              patients={patients}
              practitioners={practitioners}
              hospitalServices={hospitalServices}
              onSaveDraftPharmacyInvoice={handleSaveDraftPharmacyInvoice}
              onEmitPharmacyInvoice={handleEmitPharmacyInvoice}
              onValidatePharmacyInvoice={handleValidatePharmacyInvoice}
              onDeletePharmacyInvoice={handleDeletePharmacyInvoice}
              onCancelPharmacyInvoice={handleCancelPharmacyInvoice}
              onCancelPharmacyReceipt={handleCancelPharmacyReceipt}
              onSettlePharmacyInvoice={handleSettlePharmacyInvoice}
              onCreateInsuranceBordereau={handleCreateInsuranceBordereau}
              onRecordInsuranceBordereauPayment={
                handleRecordInsuranceBordereauPayment
              }
              onDeleteInsuranceBordereau={handleDeleteInsuranceBordereau}
              onRestockMedication={handleRestockMedication}
              onAddMedicationBatch={handleAddMedicationBatch}
              onCreateCatalogMedication={handleCreateCatalogMedication}
              onUpdateCatalogMedication={handleUpdateCatalogMedication}
              onAddStorageLocation={handleAddStorageLocation}
              onAddPharmacySupplier={handleAddPharmacySupplier}
              onCreateGoodsReceipt={handleCreateGoodsReceipt}
              onValidateGoodsReceipt={handleValidateGoodsReceipt}
              onDeleteGoodsReceipt={handleDeleteGoodsReceipt}
              onCreateStockTransfer={handleCreateStockTransfer}
              onCreateServiceDotation={handleCreateServiceDotation}
              onCancelServiceDotation={handleCancelServiceDotation}
              onCreateStockInventory={handleCreateStockInventory}
              onCloseMonthlyStock={handleCloseMonthlyStock}
              onImportStockExcel={handleImportStockExcel}
            />
          )}

          {activeTab === 'messaging' && allowedNavIds.includes('messaging') && (
            <MessagingModule
              threads={threads}
              patients={patients}
              practitioners={practitioners}
              onSendMessage={handleSendMessage}
              onCreateThread={handleCreateThread}
            />
          )}

          {activeTab === 'doctors' && allowedNavIds.includes('doctors') && (
            <DoctorsManagementModule
              practitioners={practitioners}
              hospitalServices={hospitalServices}
              onAddHospitalService={handleAddHospitalService}
              onUpdateHospitalService={handleUpdateHospitalService}
              onAddPractitioner={handleAddPractitioner}
              onUpdatePractitioner={handleUpdatePractitioner}
            />
          )}

          {activeTab === 'services' && allowedNavIds.includes('services') && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                    Organisation clinique · Services Médicaux
                  </span>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                    Gestion des Services
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Créez, modifiez, désactivez ou supprimez les services du
                    centre. Les changements sont synchronisés en temps réel dans
                    les admissions et les fiches praticiens.
                  </p>
                </div>
                <div className="px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-700 font-medium whitespace-nowrap shrink-0">
                  {hospitalServices.length} service(s) enregistré(s)
                </div>
              </div>

              <HospitalServicesModal
                open
                variant="inline"
                onClose={() => undefined}
                services={hospitalServices}
                practitioners={practitioners}
                admissions={admissions}
                onAddService={handleAddHospitalService}
                onUpdateService={handleUpdateHospitalService}
                onDeleteService={handleDeleteHospitalService}
              />
            </div>
          )}

          {activeTab === 'users' && isAdmin && (
            <UsersManagementModule
              authToken={authSession.token}
              users={managedUsers}
              loading={usersLoading}
              storageLocations={storageLocations}
              onUsersChanged={setManagedUsers}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsModule
              headerConfig={documentHeaderConfig}
              onUpdateHeaderConfig={setDocumentHeaderConfig}
            />
          )}
        </main>
      </div>
      <OfflineIndicator pendingCount={offlinePendingCount} />
      {showWipeConfirm && isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirmer le vidage de la base de données"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Vider toutes les données ?
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Cette action supprime définitivement tous les patients, admissions, factures, reçus, services, actes, médicaments, stocks, bons de réception, mouvements, dotations et clôtures — en local et dans la base de données Supabase.
                </p>
              </div>
              <button
                type="button"
                disabled={wipeInProgress}
                onClick={() => setShowWipeConfirm(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              Les comptes utilisateurs, l’identifiant administrateur, l’en-tête officiel des documents et le compteur dossier sont conservés.
            </p>
            {wipeFeedback && (
              <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {wipeFeedback}
              </p>
            )}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={wipeInProgress}
                onClick={() => setShowWipeConfirm(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={wipeInProgress}
                onClick={() => void handleResetDemo()}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {wipeInProgress ? 'Suppression...' : 'Confirmer et vider la BD'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
