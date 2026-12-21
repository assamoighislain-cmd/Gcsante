import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  FileText,
  LayoutTemplate,
  Phone,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import {
  DocumentAccentTheme,
  DocumentHeaderConfig,
  DocumentLayoutConfig,
  DocumentPaperFormat,
} from '../types/gcsante';
import { INITIAL_DOCUMENT_HEADER_CONFIG } from '../data/initialData';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';
import {
  ACCENT_PALETTES,
  applyPrintLayoutRules,
  DEFAULT_DOCUMENT_LAYOUT,
  getLayoutSummaryLabel,
  getPreviewSurfaceClass,
  printDocumentWithLayout,
  resolveDocumentLayout,
} from '../utils/documentLayoutEngine';

interface SettingsModuleProps {
  headerConfig: DocumentHeaderConfig;
  onUpdateHeaderConfig: (newConfig: DocumentHeaderConfig) => void;
}

const MARGIN_PRESETS = [
  { id: 'compact', label: 'Compactes (6 mm)', value: 6 },
  { id: 'normal', label: 'Normales (12 mm)', value: 12 },
  { id: 'wide', label: 'Larges (20 mm)', value: 20 },
] as const;

export const SettingsModule: React.FC<SettingsModuleProps> = ({
  headerConfig,
  onUpdateHeaderConfig,
}) => {
  const [draft, setDraft] = useState<DocumentHeaderConfig>(() => ({
    ...headerConfig,
    layout: resolveDocumentLayout(headerConfig),
  }));
  const [previewDocType, setPreviewDocType] = useState<
    'admission' | 'central_receipt' | 'pharmacy_receipt'
  >('admission');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const layout = resolveDocumentLayout(draft);

  // Live-sync print rules while previewing draft in Settings; restore persisted config on unmount
  useEffect(() => {
    applyPrintLayoutRules(layout);
    return () => {
      applyPrintLayoutRules(resolveDocumentLayout(headerConfig));
    };
  }, [layout, headerConfig]);

  const updateLayout = (patch: Partial<DocumentLayoutConfig>) => {
    const nextRaw: DocumentLayoutConfig = {
      ...resolveDocumentLayout(draft),
      ...patch,
    };
    const next = resolveDocumentLayout({ ...draft, layout: nextRaw });
    setDraft((prev) => ({ ...prev, layout: next }));
  };

  const handleSelectPaperFormat = (paperFormat: DocumentPaperFormat) => {
    if (paperFormat === '80mm') {
      updateLayout({
        paperFormat,
        orientation: 'portrait',
        marginTopMm: 4,
        marginRightMm: 3,
        marginBottomMm: 4,
        marginLeftMm: 3,
        headerAlignment: 'centered',
        showPageNumber: false,
      });
    } else {
      updateLayout({
        paperFormat,
        marginTopMm: DEFAULT_DOCUMENT_LAYOUT.marginTopMm,
        marginRightMm: DEFAULT_DOCUMENT_LAYOUT.marginRightMm,
        marginBottomMm: DEFAULT_DOCUMENT_LAYOUT.marginBottomMm,
        marginLeftMm: DEFAULT_DOCUMENT_LAYOUT.marginLeftMm,
        headerAlignment: 'split',
        showPageNumber: true,
      });
    }
  };

  const handleApplyMarginPreset = (mm: number) => {
    updateLayout({
      marginTopMm: mm,
      marginRightMm: mm,
      marginBottomMm: mm,
      marginLeftMm: mm,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized: DocumentHeaderConfig = {
      ...draft,
      layout: resolveDocumentLayout(draft),
    };
    onUpdateHeaderConfig(normalized);
    applyPrintLayoutRules(resolveDocumentLayout(normalized));
    setSavedNotice(
      'L’en-tête et le moteur de mise en page ont été enregistrés et appliqués à tous les documents à imprimer.'
    );
  };

  const handleRestoreDefaults = () => {
    const defaults: DocumentHeaderConfig = {
      ...INITIAL_DOCUMENT_HEADER_CONFIG,
      layout: { ...DEFAULT_DOCUMENT_LAYOUT },
    };
    setDraft(defaults);
    onUpdateHeaderConfig(defaults);
    applyPrintLayoutRules(DEFAULT_DOCUMENT_LAYOUT);
    setSavedNotice(
      'L’en-tête et la mise en page par défaut (A4 Portrait · 12 mm) ont été restaurés.'
    );
  };

  const previewSubtitle =
    previewDocType === 'admission'
      ? draft.admissionHeaderNote
      : previewDocType === 'central_receipt'
      ? draft.centralCashierHeaderNote
      : draft.pharmacyCashierHeaderNote;

  const previewDocTitle =
    previewDocType === 'admission'
      ? 'FICHE D’ADMISSION N° ADM-2026-881'
      : previewDocType === 'central_receipt'
      ? 'REÇU N° REC-2026-9901'
      : 'REÇU N° RPH-2026-8801';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200 print:hidden">
        <div>
          <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
            Paramétrage Général · Éditions, Mise en Page & Impressions
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
            En-tête & Moteur de Mise en Page des Documents
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Configurez l’identité officielle, le format de papier (A4, A5 ou ticket thermique 80 mm), l’orientation, les marges et la densité de texte appliqués à toutes les impressions.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Valeurs par défaut
          </button>
          <button
            type="button"
            onClick={() => printDocumentWithLayout(draft)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Tester l’impression
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="px-4 py-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-4 text-xs text-teal-950 print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="font-medium">{savedNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSavedNotice(null)}
            className="text-teal-800 hover:text-teal-950 font-semibold cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Configuration Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-6 print:hidden"
        >
          {/* Section 1: Identity */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-teal-700" />
                <h2 className="text-sm font-bold text-slate-900">
                  1. Identité de l’Établissement & Tutelle
                </h2>
              </div>
              <span className="text-[11px] text-slate-500">
                Synchronisé partout
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700">
                  Mention de tutelle / Ministère (Ligne supérieure)
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showMinistryLine}
                    onChange={(e) =>
                      setDraft({ ...draft, showMinistryLine: e.target.checked })
                    }
                    className="rounded border-slate-300 text-teal-700"
                  />
                  Afficher
                </label>
              </div>
              <input
                type="text"
                value={draft.ministryHeader}
                onChange={(e) =>
                  setDraft({ ...draft, ministryHeader: e.target.value })
                }
                placeholder="Ex: RÉPUBLIQUE DE CÔTE D’IVOIRE — MINISTÈRE DE LA SANTÉ..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-9">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nom officiel du Centre de Santé / Clinique *
                </label>
                <input
                  type="text"
                  required
                  value={draft.facilityName}
                  onChange={(e) =>
                    setDraft({ ...draft, facilityName: e.target.value })
                  }
                  placeholder="Ex: CENTRE MÉDICAL & HOSPITALIER GCsanté"
                  className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div className="sm:col-span-3">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">
                    Sigle Logo
                  </label>
                  <input
                    type="checkbox"
                    checked={draft.showLogoBadge}
                    onChange={(e) =>
                      setDraft({ ...draft, showLogoBadge: e.target.checked })
                    }
                    title="Afficher le badge sigle"
                    className="rounded border-slate-300 text-teal-700"
                  />
                </div>
                <input
                  type="text"
                  maxLength={4}
                  value={draft.logoAcronym}
                  onChange={(e) =>
                    setDraft({ ...draft, logoAcronym: e.target.value })
                  }
                  placeholder="GC"
                  className="w-full px-3 py-2 text-xs font-mono font-bold text-center bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sous-titre général / Pôles médicaux
              </label>
              <input
                type="text"
                value={draft.facilitySubtitle}
                onChange={(e) =>
                  setDraft({ ...draft, facilitySubtitle: e.target.value })
                }
                placeholder="Ex: Direction Médicale, Hospitalisation, Imagerie & Services Cliniques"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Section 2: Page Layout Engine */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LayoutTemplate className="w-4 h-4 text-teal-700" />
                <h2 className="text-sm font-bold text-slate-900">
                  2. Moteur de Mise en Page & Impression
                </h2>
              </div>
              <span className="text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">
                Actif
              </span>
            </div>

            {/* Paper format */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Format de papier
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'A4', title: 'A4', sub: '210 × 297 mm' },
                    { id: 'A5', title: 'A5', sub: '148 × 210 mm' },
                    { id: '80mm', title: 'Ticket 80 mm', sub: 'Thermique' },
                  ] as const
                ).map((fmt) => {
                  const selected = layout.paperFormat === fmt.id;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => handleSelectPaperFormat(fmt.id)}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-teal-50 border-teal-700 text-teal-950'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold">{fmt.title}</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {fmt.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Orientation & Header alignment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Orientation
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'portrait', label: 'Portrait' },
                      { id: 'landscape', label: 'Paysage' },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      disabled={layout.paperFormat === '80mm' && o.id === 'landscape'}
                      onClick={() => updateLayout({ orientation: o.id })}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        layout.orientation === o.id
                          ? 'bg-white text-slate-900 shadow-xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Alignement d’en-tête
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'split', label: 'Gauche / Droite' },
                      { id: 'centered', label: 'Centré' },
                    ] as const
                  ).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      disabled={layout.paperFormat === '80mm' && a.id === 'split'}
                      onClick={() => updateLayout({ headerAlignment: a.id })}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        layout.headerAlignment === a.id
                          ? 'bg-white text-slate-900 shadow-xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Margins */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-700">
                  Marges de page (mm)
                </label>
                <div className="flex items-center gap-1.5">
                  {MARGIN_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyMarginPreset(preset.value)}
                      className="px-2 py-0.5 text-[10px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                    >
                      {preset.value} mm
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { key: 'marginTopMm', label: 'Haut' },
                    { key: 'marginRightMm', label: 'Droite' },
                    { key: 'marginBottomMm', label: 'Bas' },
                    { key: 'marginLeftMm', label: 'Gauche' },
                  ] as const
                ).map((m) => (
                  <div key={m.key}>
                    <span className="block text-[10px] text-slate-500 mb-0.5">
                      {m.label}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={35}
                      value={layout[m.key]}
                      onChange={(e) =>
                        updateLayout({ [m.key]: Number(e.target.value) })
                      }
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Density & Accent theme */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Densité du texte
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {([90, 100, 110] as const).map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      onClick={() => updateLayout({ fontScale: scale })}
                      className={`px-2 py-1.5 text-xs font-mono rounded-md transition-colors cursor-pointer ${
                        layout.fontScale === scale
                          ? 'bg-white text-slate-900 shadow-xs font-bold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {scale}%
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Couleur d’accentuation
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(Object.keys(ACCENT_PALETTES) as DocumentAccentTheme[]).map(
                    (themeKey) => {
                      const pal = ACCENT_PALETTES[themeKey];
                      const active = layout.accentTheme === themeKey;
                      return (
                        <button
                          key={themeKey}
                          type="button"
                          title={pal.label}
                          onClick={() => updateLayout({ accentTheme: themeKey })}
                          className={`h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-all ${
                            active
                              ? 'border-slate-900 ring-2 ring-slate-300'
                              : 'border-slate-200 hover:border-slate-400'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full ${pal.swatchClass}`}
                          />
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            </div>

            {/* Frame & Page numbers */}
            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={layout.showBorderFrame}
                  onChange={(e) =>
                    updateLayout({ showBorderFrame: e.target.checked })
                  }
                  className="rounded border-slate-300 text-teal-700"
                />
                Encadrer la page imprimée
              </label>

              <label
                className={`inline-flex items-center gap-2 ${
                  layout.paperFormat === '80mm'
                    ? 'opacity-40 cursor-not-allowed'
                    : 'cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={layout.paperFormat === '80mm'}
                  checked={layout.showPageNumber}
                  onChange={(e) =>
                    updateLayout({ showPageNumber: e.target.checked })
                  }
                  className="rounded border-slate-300 text-teal-700"
                />
                Numérotation automatique (Page X / Y)
              </label>
            </div>
          </div>

          {/* Section 3: Contact */}
          <div className="pt-4 border-t border-slate-200 space-y-3.5">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-bold text-slate-900">
                3. Coordonnées, Adresse & Références Légales
              </h2>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Adresse géographique et postale
              </label>
              <input
                type="text"
                value={draft.address}
                onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                placeholder="Ex: Boulevard Latrille, Cocody II Plateaux · 01 BP 4582 Abidjan 01"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Téléphone Standard / Accueil
                </label>
                <input
                  type="text"
                  value={draft.phoneStandard}
                  onChange={(e) =>
                    setDraft({ ...draft, phoneStandard: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Téléphone Garde / Urgences
                </label>
                <input
                  type="text"
                  value={draft.phoneEmergency}
                  onChange={(e) =>
                    setDraft({ ...draft, phoneEmergency: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email & Site internet
                </label>
                <input
                  type="text"
                  value={draft.email}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  N° Agrément Santé / RCCM / CC
                </label>
                <input
                  type="text"
                  value={draft.licenseNumber}
                  onChange={(e) =>
                    setDraft({ ...draft, licenseNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Service notes */}
          <div className="pt-4 border-t border-slate-200 space-y-3.5">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-bold text-slate-900">
                4. Intitulés par Service & Pied de Page d’Impression
              </h2>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Intitulé d’en-tête pour les Fiches d’Admission
              </label>
              <input
                type="text"
                value={draft.admissionHeaderNote}
                onChange={(e) =>
                  setDraft({ ...draft, admissionHeaderNote: e.target.value })
                }
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Intitulé d’en-tête pour les Reçus de la Caisse Centrale (Actes)
              </label>
              <input
                type="text"
                value={draft.centralCashierHeaderNote}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    centralCashierHeaderNote: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Intitulé d’en-tête pour les Reçus de la Caisse Pharmacie
              </label>
              <input
                type="text"
                value={draft.pharmacyCashierHeaderNote}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    pharmacyCashierHeaderNote: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mention légale de pied de page (Tous documents imprimés)
              </label>
              <textarea
                rows={2}
                value={draft.footerLegalNote}
                onChange={(e) =>
                  setDraft({ ...draft, footerLegalNote: e.target.value })
                }
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Enregistrer l’en-tête et la mise en page
            </button>
          </div>
        </form>

        {/* Right Column: Live Printable Document Header Preview */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div>
              <span className="text-xs font-bold text-slate-900 block">
                Aperçu en Temps Réel de la Mise en Page
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                {getLayoutSummaryLabel(layout)}
              </span>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'admission', label: 'Admission' },
                  { id: 'central_receipt', label: 'Reçu Actes' },
                  { id: 'pharmacy_receipt', label: 'Reçu Pharma' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPreviewDocType(t.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                    previewDocType === t.id
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Printable Preview Sheet */}
          <div
            id="printable-document"
            className={`bg-white space-y-5 text-slate-900 transition-all ${getPreviewSurfaceClass(
              layout
            )}`}
          >
            <PrintableDocumentHeader
              config={draft}
              serviceSubtitle={previewSubtitle}
              documentTitle={previewDocTitle}
              documentDateLabel="Date d’édition : 2026-11-04 08:30"
              documentExtraLine={
                <span>
                  Statut : <strong>Document Officiel GCsanté</strong>
                </span>
              }
            />

            {/* Sample Document Body for Preview Context */}
            <div className="py-5 border-b border-dashed border-slate-300 space-y-2.5 text-slate-600">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Patient :{' '}
                  <strong className="text-slate-900">
                    Koffi Adjoua Clarisse (PAT-2026-001)
                  </strong>
                </span>
                <span className="font-mono text-[11px]">
                  Praticien :{' '}
                  <strong className="text-slate-900">
                    Dr. Kouassi Marc-Antoine
                  </strong>
                </span>
              </div>
              <div className="border border-slate-200 rounded-md overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr className="text-[10px] uppercase tracking-wider text-slate-500">
                      <th className="py-1.5 px-2.5">Libellé</th>
                      <th className="py-1.5 px-2.5 text-right">Qté</th>
                      <th className="py-1.5 px-2.5 text-right">Montant</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-1.5 px-2.5 text-slate-800">
                        Consultation Médecine Générale
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono">1</td>
                      <td className="py-1.5 px-2.5 text-right font-mono">
                        10 000 FCFA
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-[10px] text-slate-400">
                [Aperçu du rendu selon le format {layout.paperFormat}, marges{' '}
                {layout.marginTopMm} mm et densité {layout.fontScale}%]
              </p>
            </div>

            {/* Footer Legal Preview */}
            <div className="pt-1 flex items-center justify-between gap-4 text-[10px] text-slate-500">
              <p className="leading-relaxed">{draft.footerLegalNote}</p>
              <span className="font-mono text-[10px] text-slate-400 shrink-0">
                {layout.showPageNumber && layout.paperFormat !== '80mm'
                  ? 'Page 1 / 1'
                  : 'Visa GCsanté'}
              </span>
            </div>
          </div>

          <div className="p-4 bg-slate-100 border border-slate-200 rounded-xl flex items-start gap-3 text-xs text-slate-700 print:hidden">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-900 block">
                Application immédiate sur tous les documents du centre
              </span>
              <p className="text-slate-600 mt-0.5">
                Dès l’enregistrement, ce moteur de mise en page pilote automatiquement les <strong>Fiches d’Admission</strong>, les <strong>Reçus Caisse Centrale</strong> et les <strong>Reçus Caisse Pharmacie</strong> (avec règles <code>@page</code>, sauts de page propres et répétition des en-têtes de tableaux).
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
