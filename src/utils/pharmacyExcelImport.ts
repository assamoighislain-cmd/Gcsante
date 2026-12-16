import * as XLSX from 'xlsx';
import {
  MedicationBatch,
  MedicationCatalogItem,
  MedicationCategory,
  PharmacySupplier,
} from '../types/gcsante';

export type StockExcelImportMode =
  | 'merge_add'
  | 'merge_replace'
  | 'replace_location';

export interface ParsedStockExcelRow {
  rowNumber: number;
  valid: boolean;
  errors: string[];
  warnings: string[];
  action: 'create' | 'add_qty' | 'replace_qty' | 'replace_all';
  matchedBatchId?: string;
  existingQuantity?: number;
  isNewCatalogItem: boolean;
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
  purchasePrice: number;
  unitPrice: number;
  supplierId?: string;
  supplierName?: string;
  storageLocation: string;
}

export interface StockExcelParseResult {
  fileName: string;
  sheetName: string;
  rows: ParsedStockExcelRow[];
  detectedHeaders: string[];
}

export interface StockExcelImportPayload {
  storageLocation: string;
  importMode: StockExcelImportMode;
  fileName: string;
  rows: ParsedStockExcelRow[];
}

const VALID_CATEGORIES: MedicationCategory[] = [
  'Antibiotique',
  'Antalgique',
  'Antipaludique',
  'Cardiovasculaire',
  'Soluté / Perfusion',
  'Pédiatrie',
  'Antidiabétique',
];

function normalizeHeaderKey(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeTextMatch(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

type FieldKey =
  | 'codeCip'
  | 'name'
  | 'dci'
  | 'formDosage'
  | 'category'
  | 'batchNumber'
  | 'expiryDate'
  | 'stockQuantity'
  | 'minThreshold'
  | 'purchasePrice'
  | 'unitPrice'
  | 'supplierName';

const HEADER_ALIASES: Record<FieldKey, string[]> = {
  codeCip: [
    'code cip',
    'cip',
    'code',
    'code produit',
    'code medicament',
    'ref',
    'reference',
  ],
  name: [
    'medicament',
    'nom',
    'nom medicament',
    'designation',
    'produit',
    'libelle',
    'specialite',
    'article',
    'name',
  ],
  dci: ['dci', 'principe actif', 'molecule', 'generique'],
  formDosage: [
    'forme dosage',
    'forme',
    'dosage',
    'presentation',
    'conditionnement',
    'forme galenique',
  ],
  category: ['categorie', 'famille', 'classe', 'classe therapeutique', 'type'],
  batchNumber: [
    'n lot',
    'no lot',
    'numero lot',
    'numero de lot',
    'lot',
    'batch',
    'batch number',
    'num lot',
  ],
  expiryDate: [
    'date peremption',
    'peremption',
    'date exp',
    'date expiration',
    'expiration',
    'expiry',
    'expiry date',
    'dlc',
    'date limite',
  ],
  stockQuantity: [
    'quantite',
    'qte',
    'stock',
    'quantite stock',
    'quantite en stock',
    'stock physique',
    'stock initial',
    'quantity',
    'qty',
  ],
  minThreshold: [
    'seuil min',
    'seuil',
    'seuil alerte',
    'stock min',
    'stock minimum',
    'min threshold',
  ],
  purchasePrice: [
    'prix achat',
    'prix d achat',
    'pu achat',
    'pa',
    'cout achat',
    'purchase price',
  ],
  unitPrice: [
    'prix vente',
    'prix de vente',
    'prix unit',
    'prix unitaire',
    'pu vente',
    'pv',
    'prix',
    'tarif',
    'unit price',
  ],
  supplierName: ['fournisseur', 'grossiste', 'supplier', 'laboratoire'],
};

function mapColumns(headers: string[]): Partial<Record<FieldKey, string>> {
  const mapping: Partial<Record<FieldKey, string>> = {};
  const normalizedPairs = headers.map((h) => ({
    original: h,
    normalized: normalizeHeaderKey(h),
  }));

  (Object.keys(HEADER_ALIASES) as FieldKey[]).forEach((field) => {
    const aliases = HEADER_ALIASES[field];
    // Exact alias match first
    const exact = normalizedPairs.find((p) => aliases.includes(p.normalized));
    if (exact) {
      mapping[field] = exact.original;
      return;
    }
    // Partial contains match second
    const partial = normalizedPairs.find((p) =>
      aliases.some((alias) => alias.length >= 4 && p.normalized.includes(alias))
    );
    if (partial) {
      mapping[field] = partial.original;
    }
  });

  return mapping;
}

function parseNumericValue(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const cleaned = String(raw)
    .replace(/\u00a0/g, ' ')
    .replace(/fcfa|xof|f\s*cfa/gi, '')
    .replace(/\s+/g, '')
    .replace(',', '.')
    .trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseExpiryDateValue(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null;

  // Excel numeric serial date
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`;
    }
  }

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return `${raw.getFullYear()}-${pad2(raw.getMonth() + 1)}-${pad2(
      raw.getDate()
    )}`;
  }

  const str = String(raw).trim();
  if (!str) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const month = Number(m);
    const day = Number(d);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${y}-${pad2(month)}-${pad2(day)}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const frMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (frMatch) {
    const [, d, m, y] = frMatch;
    const month = Number(m);
    const day = Number(d);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${y}-${pad2(month)}-${pad2(day)}`;
    }
  }

  // MM/YYYY or MM-YYYY -> last day of month
  const mmYyyyMatch = str.match(/^(\d{1,2})[-/.](\d{4})$/);
  if (mmYyyyMatch) {
    const [, m, y] = mmYyyyMatch;
    const month = Number(m);
    const year = Number(y);
    if (month >= 1 && month <= 12) {
      const lastDay = new Date(year, month, 0).getDate();
      return `${year}-${pad2(month)}-${pad2(lastDay)}`;
    }
  }

  // YYYY-MM -> last day of month
  const yyyyMmMatch = str.match(/^(\d{4})[-/.](\d{1,2})$/);
  if (yyyyMmMatch) {
    const [, y, m] = yyyyMmMatch;
    const month = Number(m);
    const year = Number(y);
    if (month >= 1 && month <= 12) {
      const lastDay = new Date(year, month, 0).getDate();
      return `${year}-${pad2(month)}-${pad2(lastDay)}`;
    }
  }

  return null;
}

function resolveCategory(
  raw: string,
  fallback?: MedicationCategory
): MedicationCategory {
  if (!raw.trim()) return fallback || 'Antibiotique';
  const norm = normalizeTextMatch(raw);
  const found = VALID_CATEGORIES.find(
    (c) =>
      normalizeTextMatch(c) === norm ||
      normalizeTextMatch(c).includes(norm) ||
      norm.includes(normalizeTextMatch(c).slice(0, 5))
  );
  return found || fallback || 'Antibiotique';
}

export async function parseStockExcelFile(
  file: File,
  targetStorageLocation: string,
  medicationCatalog: MedicationCatalogItem[],
  existingMedications: MedicationBatch[],
  suppliers: PharmacySupplier[],
  importMode: StockExcelImportMode
): Promise<StockExcelParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('Le fichier Excel ne contient aucune feuille exploitable.');
  }

  const sheet = workbook.Sheets[sheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: true,
  });

  if (rawObjects.length === 0) {
    throw new Error(
      'Aucune ligne de données détectée dans la première feuille du fichier.'
    );
  }

  const detectedHeaders = Object.keys(rawObjects[0] || {});
  const colMap = mapColumns(detectedHeaders);

  const locationBatches = existingMedications.filter(
    (m) => m.storageLocation === targetStorageLocation
  );

  const parsedRows: ParsedStockExcelRow[] = [];

  rawObjects.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // Row 1 = headers

    // Skip completely empty rows
    const hasAnyContent = Object.values(rawRow).some(
      (v) => v !== null && v !== undefined && String(v).trim() !== ''
    );
    if (!hasAnyContent) return;

    const getCell = (field: FieldKey): unknown => {
      const key = colMap[field];
      return key ? rawRow[key] : '';
    };

    const rawCodeCip = String(getCell('codeCip') ?? '').trim();
    const rawName = String(getCell('name') ?? '').trim();
    const rawDci = String(getCell('dci') ?? '').trim();
    const rawForm = String(getCell('formDosage') ?? '').trim();
    const rawCategory = String(getCell('category') ?? '').trim();
    const rawBatchNumber = String(getCell('batchNumber') ?? '').trim();
    const rawExpiry = getCell('expiryDate');
    const rawQty = parseNumericValue(getCell('stockQuantity'));
    const rawMinThreshold = parseNumericValue(getCell('minThreshold'));
    const rawPurchasePrice = parseNumericValue(getCell('purchasePrice'));
    const rawUnitPrice = parseNumericValue(getCell('unitPrice'));
    const rawSupplierName = String(getCell('supplierName') ?? '').trim();

    // Match against existing catalog by Code CIP or Medication Name
    const catalogMatch = medicationCatalog.find(
      (c) =>
        (rawCodeCip &&
          normalizeTextMatch(c.codeCip) === normalizeTextMatch(rawCodeCip)) ||
        (rawName && normalizeTextMatch(c.name) === normalizeTextMatch(rawName))
    );

    const resolvedName = rawName || catalogMatch?.name || '';
    const resolvedCodeCip =
      rawCodeCip ||
      catalogMatch?.codeCip ||
      (resolvedName ? `IMP-${Date.now().toString().slice(-5)}-${idx + 1}` : '');
    const resolvedDci = rawDci || catalogMatch?.dci || resolvedName;
    const resolvedForm =
      rawForm || catalogMatch?.formDosage || 'Boîte standard';
    const resolvedCategory = resolveCategory(
      rawCategory,
      catalogMatch?.category
    );
    const resolvedBatchNumber =
      rawBatchNumber || `LOT-IMP-${new Date().getFullYear()}-${pad2(idx + 1)}`;

    const parsedExpiry = parseExpiryDateValue(rawExpiry);
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!resolvedName) {
      errors.push('Médicament (ou Code CIP reconnu) manquant');
    }

    if (rawQty === null || !Number.isFinite(rawQty) || rawQty < 0) {
      errors.push('Quantité manquante ou invalide');
    }

    let finalExpiry = parsedExpiry || '2028-12-31';
    if (!parsedExpiry) {
      if (String(rawExpiry ?? '').trim() !== '') {
        errors.push('Date de péremption invalide (attendu AAAA-MM-JJ ou JJ/MM/AAAA)');
      } else {
        warnings.push('Date de péremption non précisée (2028-12-31 par défaut)');
      }
    }

    // Supplier matching
    const matchedSupplier = rawSupplierName
      ? suppliers.find(
          (s) =>
            normalizeTextMatch(s.name) === normalizeTextMatch(rawSupplierName) ||
            normalizeTextMatch(s.name).includes(
              normalizeTextMatch(rawSupplierName)
            )
        )
      : undefined;

    const catalogFirstSupplier = catalogMatch?.suppliers?.[0];
    const resolvedSupplierId =
      matchedSupplier?.id || catalogFirstSupplier?.supplierId;
    const resolvedSupplierName =
      matchedSupplier?.name ||
      rawSupplierName ||
      catalogFirstSupplier?.supplierName;

    const resolvedUnitPrice =
      rawUnitPrice !== null && rawUnitPrice > 0
        ? Math.round(rawUnitPrice)
        : catalogMatch?.defaultUnitPrice ||
          (rawPurchasePrice && rawPurchasePrice > 0
            ? Math.round(rawPurchasePrice * 1.35)
            : 1000);

    const resolvedPurchasePrice =
      rawPurchasePrice !== null && rawPurchasePrice >= 0
        ? Math.round(rawPurchasePrice)
        : catalogFirstSupplier?.purchasePrice ||
          Math.round(resolvedUnitPrice * 0.7);

    const resolvedMinThreshold =
      rawMinThreshold !== null && rawMinThreshold >= 0
        ? Math.round(rawMinThreshold)
        : catalogMatch?.defaultMinThreshold || 15;

    const quantityInt = rawQty !== null && rawQty >= 0 ? Math.round(rawQty) : 0;

    // Match existing batch in target storage location
    const matchedBatch = locationBatches.find(
      (b) =>
        ((catalogMatch && b.catalogId === catalogMatch.id) ||
          (resolvedCodeCip &&
            normalizeTextMatch(b.codeCip) ===
              normalizeTextMatch(resolvedCodeCip)) ||
          (resolvedName &&
            normalizeTextMatch(b.name) === normalizeTextMatch(resolvedName))) &&
        normalizeTextMatch(b.batchNumber) ===
          normalizeTextMatch(resolvedBatchNumber)
    );

    let action: ParsedStockExcelRow['action'] = 'create';
    if (importMode === 'replace_location') {
      action = 'replace_all';
    } else if (matchedBatch) {
      action = importMode === 'merge_add' ? 'add_qty' : 'replace_qty';
    }

    parsedRows.push({
      rowNumber,
      valid: errors.length === 0,
      errors,
      warnings,
      action,
      matchedBatchId: matchedBatch?.id,
      existingQuantity: matchedBatch?.stockQuantity,
      isNewCatalogItem: !catalogMatch,
      catalogId: catalogMatch?.id,
      codeCip: resolvedCodeCip,
      name: resolvedName,
      dci: resolvedDci,
      formDosage: resolvedForm,
      category: resolvedCategory,
      batchNumber: resolvedBatchNumber,
      expiryDate: finalExpiry,
      stockQuantity: quantityInt,
      minThreshold: resolvedMinThreshold,
      purchasePrice: resolvedPurchasePrice,
      unitPrice: resolvedUnitPrice,
      supplierId: resolvedSupplierId,
      supplierName: resolvedSupplierName,
      storageLocation: targetStorageLocation,
    });
  });

  return {
    fileName: file.name,
    sheetName,
    rows: parsedRows,
    detectedHeaders,
  };
}

export function downloadStockExcelTemplate(
  storageLocationName: string,
  medicationCatalog: MedicationCatalogItem[],
  existingBatchesInLocation: MedicationBatch[],
  mode: 'template' | 'export_current'
) {
  const rows =
    mode === 'export_current' && existingBatchesInLocation.length > 0
      ? existingBatchesInLocation.map((b) => ({
          'Code CIP': b.codeCip,
          Médicament: b.name,
          DCI: b.dci,
          'Forme / Dosage': b.formDosage,
          Catégorie: b.category,
          'N° Lot': b.batchNumber,
          'Date Péremption': b.expiryDate,
          Quantité: b.stockQuantity,
          'Seuil Min': b.minThreshold,
          'Prix Achat': b.purchasePrice ?? Math.round(b.unitPrice * 0.7),
          'Prix Vente': b.unitPrice,
          Fournisseur: b.supplierName || '',
        }))
      : medicationCatalog.slice(0, 4).map((cat, idx) => ({
          'Code CIP': cat.codeCip,
          Médicament: cat.name,
          DCI: cat.dci,
          'Forme / Dosage': cat.formDosage,
          Catégorie: cat.category,
          'N° Lot': `LOT-2026-XLS0${idx + 1}`,
          'Date Péremption': '2028-06-30',
          Quantité: 50 + idx * 25,
          'Seuil Min': cat.defaultMinThreshold,
          'Prix Achat':
            cat.suppliers?.[0]?.purchasePrice ??
            Math.round(cat.defaultUnitPrice * 0.7),
          'Prix Vente': cat.defaultUnitPrice,
          Fournisseur: cat.suppliers?.[0]?.supplierName || 'CENAME / Grossiste',
        }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 15 },
    { wch: 28 },
    { wch: 24 },
    { wch: 24 },
    { wch: 18 },
    { wch: 16 },
    { wch: 16 },
    { wch: 11 },
    { wch: 11 },
    { wch: 12 },
    { wch: 12 },
    { wch: 22 },
  ];

  const workbook = XLSX.utils.book_new();
  const safeSheetName = storageLocationName
    .replace(/[\\/?*[\]:]/g, ' ')
    .trim()
    .slice(0, 31) || 'Stock Pharmacie';
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);

  const safeSlug = storageLocationName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32);

  const prefix = mode === 'export_current' ? 'stock_actuel' : 'modele_import_stock';
  XLSX.writeFile(workbook, `${prefix}_${safeSlug || 'depot'}.xlsx`);
}
