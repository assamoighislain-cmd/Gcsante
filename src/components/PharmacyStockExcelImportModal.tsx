import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
  Warehouse,
  X,
} from 'lucide-react';
import {
  MedicationBatch,
  MedicationCatalogItem,
  PharmacySupplier,
  StorageLocation,
} from '../types/gcsante';
import { formatCFA } from '../data/initialData';
import {
  downloadStockExcelTemplate,
  ParsedStockExcelRow,
  parseStockExcelFile,
  StockExcelImportMode,
  StockExcelImportPayload,
  StockExcelParseResult,
} from '../utils/pharmacyExcelImport';

interface PharmacyStockExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultStorageLocation?: string;
  visibleStorageLocations: StorageLocation[];
  medicationCatalog: MedicationCatalogItem[];
  medications: MedicationBatch[];
  suppliers: PharmacySupplier[];
  onConfirmImport: (payload: StockExcelImportPayload) => void;
}

export const PharmacyStockExcelImportModal: React.FC<
  PharmacyStockExcelImportModalProps
> = ({
  isOpen,
  onClose,
  defaultStorageLocation,
  visibleStorageLocations,
  medicationCatalog,
  medications,
  suppliers,
  onConfirmImport,
}) => {
  const firstLocationName = visibleStorageLocations[0]?.name || '';
  const [targetLocation, setTargetLocation] = useState<string>(
    defaultStorageLocation &&
      visibleStorageLocations.some((l) => l.name === defaultStorageLocation)
      ? defaultStorageLocation
      : firstLocationName
  );
  const [importMode, setImportMode] =
    useState<StockExcelImportMode>('merge_add');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parseResult, setParseResult] = useState<StockExcelParseResult | null>(
    null
  );
  const [parseError, setParseError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [rowFilter, setRowFilter] = useState<'ALL' | 'VALID' | 'ERROR'>('ALL');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync default storage location when modal opens
  useEffect(() => {
    if (!isOpen) return;
    const nextLoc =
      defaultStorageLocation &&
      visibleStorageLocations.some((l) => l.name === defaultStorageLocation)
        ? defaultStorageLocation
        : visibleStorageLocations[0]?.name || '';
    setTargetLocation(nextLoc);
    setSelectedFile(null);
    setParseResult(null);
    setParseError(null);
    setRowFilter('ALL');
  }, [isOpen, defaultStorageLocation, visibleStorageLocations]);

  // Re-evaluate matched lots & actions whenever targetLocation or importMode changes with a file loaded
  useEffect(() => {
    if (!selectedFile || !targetLocation) return;
    let cancelled = false;
    setIsParsing(true);
    setParseError(null);

    parseStockExcelFile(
      selectedFile,
      targetLocation,
      medicationCatalog,
      medications,
      suppliers,
      importMode
    )
      .then((res) => {
        if (!cancelled) {
          setParseResult(res);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setParseResult(null);
          setParseError(
            err instanceof Error
              ? err.message
              : 'Impossible de lire le fichier Excel.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsParsing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    selectedFile,
    targetLocation,
    importMode,
    medicationCatalog,
    medications,
    suppliers,
  ]);

  const batchesInTargetLocation = useMemo(
    () => medications.filter((m) => m.storageLocation === targetLocation),
    [medications, targetLocation]
  );

  const summary = useMemo(() => {
    const rows = parseResult?.rows || [];
    const validRows = rows.filter((r) => r.valid);
    const errorRows = rows.filter((r) => !r.valid);
    const totalUnits = validRows.reduce((s, r) => s + r.stockQuantity, 0);
    const totalValue = validRows.reduce(
      (s, r) => s + r.stockQuantity * r.purchasePrice,
      0
    );
    const newCatalogCount = new Set(
      validRows
        .filter((r) => r.isNewCatalogItem)
        .map((r) => r.name.toLowerCase())
    ).size;

    return {
      totalRows: rows.length,
      validCount: validRows.length,
      errorCount: errorRows.length,
      totalUnits,
      totalValue,
      newCatalogCount,
      validRows,
    };
  }, [parseResult]);

  const filteredRows: ParsedStockExcelRow[] = useMemo(() => {
    const rows = parseResult?.rows || [];
    if (rowFilter === 'VALID') return rows.filter((r) => r.valid);
    if (rowFilter === 'ERROR') return rows.filter((r) => !r.valid);
    return rows;
  }, [parseResult, rowFilter]);

  if (!isOpen) return null;

  const handleFilePicked = (file: File | null | undefined) => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      setParseError(
        'Format non pris en charge. Veuillez importer un fichier Excel (.xlsx, .xls) ou CSV (.csv).'
      );
      setSelectedFile(null);
      setParseResult(null);
      return;
    }
    setParseError(null);
    setRowFilter('ALL');
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    handleFilePicked(file);
  };

  const handleImportSubmit = () => {
    if (!parseResult || summary.validRows.length === 0 || !targetLocation) {
      return;
    }
    onConfirmImport({
      storageLocation: targetLocation,
      importMode,
      fileName: parseResult.fileName,
      rows: summary.validRows,
    });
    onClose();
  };

  const renderActionLabel = (row: ParsedStockExcelRow) => {
    if (!row.valid) {
      return <span className="font-semibold text-red-700">Ignorée</span>;
    }
    if (row.action === 'replace_all') {
      return (
        <span className="font-medium text-amber-800">
          Rempl. dépôt ({row.stockQuantity} u.)
        </span>
      );
    }
    if (row.action === 'add_qty') {
      const nextTotal = (row.existingQuantity || 0) + row.stockQuantity;
      return (
        <span className="font-medium text-emerald-700">
          Cumul +{row.stockQuantity} → {nextTotal} u.
        </span>
      );
    }
    if (row.action === 'replace_qty') {
      return (
        <span className="font-medium text-teal-800">
          MàJ {row.existingQuantity ?? 0} → {row.stockQuantity} u.
        </span>
      );
    }
    return <span className="font-medium text-slate-700">Nouveau lot</span>;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4 text-teal-700" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                Importer le stock via Excel par lieu de stockage
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                Chargez un fichier .xlsx, .xls ou .csv pour alimenter ou mettre
                à jour les lots d’un dépôt précis.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre d'import Excel"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Step 1: Target Storage Location + Template / Export Downloads */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-6 space-y-1.5">
              <label
                htmlFor="excel-target-location"
                className="block text-xs font-semibold text-slate-800"
              >
                1. Lieu de stockage cible *
              </label>
              <div className="relative">
                <Warehouse className="w-4 h-4 text-teal-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="excel-target-location"
                  value={targetLocation}
                  onChange={(e) => setTargetLocation(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {visibleStorageLocations.map((loc) => {
                    const count = medications.filter(
                      (m) => m.storageLocation === loc.name
                    ).length;
                    return (
                      <option key={loc.id} value={loc.name}>
                        {loc.name} ({loc.type} · {count} lot(s) actuel(s))
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-wrap items-center lg:justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadStockExcelTemplate(
                    targetLocation,
                    medicationCatalog,
                    batchesInTargetLocation,
                    'template'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-teal-700" />
                Télécharger modèle (.xlsx)
              </button>

              {batchesInTargetLocation.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    downloadStockExcelTemplate(
                      targetLocation,
                      medicationCatalog,
                      batchesInTargetLocation,
                      'export_current'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-teal-700" />
                  Exporter ce dépôt ({batchesInTargetLocation.length} lots)
                </button>
              )}
            </div>
          </div>

          {/* Step 2: Import Mode Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-800">
              2. Mode d’intégration dans « {targetLocation} »
            </span>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setImportMode('merge_add')}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  importMode === 'merge_add'
                    ? 'border-teal-600 bg-teal-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900">
                  Ajouter / Cumuler les lots
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  Additionne les quantités si le même lot existe déjà dans ce
                  dépôt, sinon crée le lot.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setImportMode('merge_replace')}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  importMode === 'merge_replace'
                    ? 'border-teal-600 bg-teal-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900">
                  Mettre à jour les quantités
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  Remplace la quantité des lots correspondants et ajoute les
                  nouveaux lots du fichier.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setImportMode('replace_location')}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  importMode === 'replace_location'
                    ? 'border-amber-600 bg-amber-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900">
                  Remplacer tout ce dépôt
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  Remplace l’intégralité des {batchesInTargetLocation.length}{' '}
                  lot(s) de ce lieu uniquement (autres dépôts inchangés).
                </p>
              </button>
            </div>
          </div>

          {/* Step 3: File Upload Dropzone */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                3. Fichier Excel source (.xlsx, .xls, .csv)
              </span>
              <span className="text-[11px] text-slate-500">
                Colonnes reconnues : Code CIP · Médicament · DCI · N° Lot · Date
                Péremption · Quantité · Seuil Min · Prix Achat · Prix Vente ·
                Fournisseur
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-5 text-center transition-colors cursor-pointer ${
                isDragOver
                  ? 'border-teal-600 bg-teal-50/60'
                  : selectedFile
                  ? 'border-teal-300 bg-slate-50/80'
                  : 'border-slate-300 bg-slate-50/50 hover:border-teal-500 hover:bg-teal-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  handleFilePicked(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <div className="flex flex-col items-center gap-1.5">
                <Upload className="w-5 h-5 text-teal-700" />
                {selectedFile ? (
                  <>
                    <div className="text-xs font-semibold text-slate-900">
                      {selectedFile.name}{' '}
                      <span className="font-mono text-slate-500 font-normal">
                        ({(selectedFile.size / 1024).toFixed(1)} Ko)
                      </span>
                    </div>
                    <span className="text-[11px] text-teal-700 font-medium">
                      Cliquez ou déposez un autre fichier pour remplacer
                    </span>
                  </>
                ) : (
                  <>
                    <div className="text-xs font-semibold text-slate-800">
                      Glissez-déposez votre fichier Excel ici ou cliquez pour
                      parcourir
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Formats acceptés : Excel (.xlsx, .xls) et CSV ·
                      Enrichissement automatique depuis le catalogue GCsanté
                    </span>
                  </>
                )}
              </div>
            </div>

            {isParsing && (
              <div className="flex items-center gap-2 text-xs text-teal-800 py-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Analyse du classeur Excel en cours...</span>
              </div>
            )}

            {parseError && (
              <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{parseError}</span>
              </div>
            )}
          </div>

          {/* Step 4: Parsed Preview & Validation */}
          {parseResult && (
            <div className="space-y-3">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 bg-slate-50 border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 text-xs">
                <div className="p-3">
                  <span className="text-[11px] text-slate-500 block">
                    Lignes valides
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-emerald-700">
                    {summary.validCount} / {summary.totalRows}
                  </span>
                </div>
                <div className="p-3">
                  <span className="text-[11px] text-slate-500 block">
                    Lignes en erreur
                  </span>
                  <span
                    className={`text-base font-bold font-mono tabular-nums ${
                      summary.errorCount > 0
                        ? 'text-red-700'
                        : 'text-slate-700'
                    }`}
                  >
                    {summary.errorCount}
                  </span>
                </div>
                <div className="p-3">
                  <span className="text-[11px] text-slate-500 block">
                    Unités à importer
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-teal-800">
                    {summary.totalUnits} u.
                  </span>
                </div>
                <div className="p-3">
                  <span className="text-[11px] text-slate-500 block">
                    Valorisation achat
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                    {formatCFA(summary.totalValue)}
                  </span>
                </div>
              </div>

              {/* Filter & Sheet Info */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-slate-600">
                  Feuille :{' '}
                  <strong className="text-slate-900">
                    {parseResult.sheetName}
                  </strong>
                  {summary.newCatalogCount > 0 && (
                    <>
                      {' '}
                      ·{' '}
                      <span className="text-teal-800 font-medium">
                        {summary.newCatalogCount} nouveau(x) médicament(s)
                        ajouté(s) au catalogue
                      </span>
                    </>
                  )}
                </div>

                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setRowFilter('ALL')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                      rowFilter === 'ALL'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Toutes ({summary.totalRows})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRowFilter('VALID')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                      rowFilter === 'VALID'
                        ? 'bg-white text-emerald-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Valides ({summary.validCount})
                  </button>
                  {summary.errorCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setRowFilter('ERROR')}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                        rowFilter === 'ERROR'
                          ? 'bg-white text-red-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Erreurs ({summary.errorCount})
                    </button>
                  )}
                </div>
              </div>

              {/* Preview Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto max-h-72 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 z-10">
                      <tr>
                        <th className="py-2.5 px-3">Ligne</th>
                        <th className="py-2.5 px-3">Médicament & CIP</th>
                        <th className="py-2.5 px-3">N° Lot & Péremption</th>
                        <th className="py-2.5 px-3 text-right">Quantité</th>
                        <th className="py-2.5 px-3 text-right">PA / PV</th>
                        <th className="py-2.5 px-3">Intégration</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredRows.map((row) => (
                        <tr
                          key={row.rowNumber}
                          className={
                            !row.valid
                              ? 'bg-red-50/45'
                              : row.warnings.length > 0
                              ? 'bg-amber-50/30'
                              : 'hover:bg-slate-50/60'
                          }
                        >
                          <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">
                            #{row.rowNumber}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">
                              {row.name || '—'}
                              {row.valid && row.isNewCatalogItem && (
                                <span className="ml-1.5 text-[10px] font-medium text-teal-700">
                                  · Nouveau catalogue
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {row.dci || '—'} ·{' '}
                              <span className="font-mono">
                                {row.codeCip || '—'}
                              </span>
                            </div>
                            {row.errors.length > 0 && (
                              <div className="text-[11px] text-red-700 font-medium mt-0.5">
                                {row.errors.join(' · ')}
                              </div>
                            )}
                            {row.valid && row.warnings.length > 0 && (
                              <div className="text-[11px] text-amber-700 mt-0.5">
                                {row.warnings.join(' · ')}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums">
                            <div className="font-medium text-slate-800">
                              {row.batchNumber}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Exp. {row.expiryDate}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                            {row.stockQuantity} u.
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            <div className="text-slate-700">
                              {formatCFA(row.purchasePrice)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              PV {formatCFA(row.unitPrice)}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-[11px] whitespace-nowrap">
                            {renderActionLabel(row)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-600 flex items-center gap-2">
            {parseResult && summary.validCount > 0 ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                <span>
                  Prêt à importer{' '}
                  <strong className="text-slate-900">
                    {summary.validCount} lot(s) ({summary.totalUnits} u.)
                  </strong>{' '}
                  dans <strong className="text-teal-800">{targetLocation}</strong>
                </span>
              </>
            ) : (
              <span>
                Sélectionnez un lieu de stockage et chargez un fichier Excel
                pour prévisualiser l’import.
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={!parseResult || summary.validCount === 0}
              onClick={handleImportSubmit}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Importer dans ce dépôt
              {summary.validCount > 0 ? ` (${summary.validCount})` : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
