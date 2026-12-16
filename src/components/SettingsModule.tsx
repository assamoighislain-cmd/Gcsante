import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  FileText,
  Phone,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { DocumentHeaderConfig } from '../types/gcsante';
import { INITIAL_DOCUMENT_HEADER_CONFIG } from '../data/initialData';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';

interface SettingsModuleProps {
  headerConfig: DocumentHeaderConfig;
  onUpdateHeaderConfig: (newConfig: DocumentHeaderConfig) => void;
}

export const SettingsModule: React.FC<SettingsModuleProps> = ({
  headerConfig,
  onUpdateHeaderConfig,
}) => {
  const [draft, setDraft] = useState<DocumentHeaderConfig>(headerConfig);
  const [previewDocType, setPreviewDocType] = useState<
    'admission' | 'central_receipt' | 'pharmacy_receipt'
  >('admission');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateHeaderConfig(draft);
    setSavedNotice(
      'Les informations d’en-tête et de pied de page ont été enregistrées et appliquées à tous les documents à imprimer.'
    );
  };

  const handleRestoreDefaults = () => {
    setDraft(INITIAL_DOCUMENT_HEADER_CONFIG);
    onUpdateHeaderConfig(INITIAL_DOCUMENT_HEADER_CONFIG);
    setSavedNotice(
      'L’en-tête par défaut du Centre GCsanté a été restauré sur tous les documents imprimables.'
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
            Paramétrage Général · Éditions & Impressions
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
            Configuration de l’En-tête des Documents à Imprimer
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Personnalisez les informations officielles du centre de santé qui apparaissent en en-tête et pied de page des fiches d’admission et des reçus de caisse.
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
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Tester l’impression
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="px-4 py-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-4 text-xs text-teal-950">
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
          className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-bold text-slate-900">
                1. Identité de l’Établissement & Tutelle
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">
              Synchronisé sur toutes les impressions
            </span>
          </div>

          <div className="space-y-3.5">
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

          <div className="pt-2 border-t border-slate-200 space-y-3.5">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-bold text-slate-900">
                2. Coordonnées, Adresse & Références Légales
              </h2>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Adresse géographique et postale
              </label>
              <input
                type="text"
                value={draft.address}
                onChange={(e) =>
                  setDraft({ ...draft, address: e.target.value })
                }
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
                  onChange={(e) =>
                    setDraft({ ...draft, email: e.target.value })
                  }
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

          <div className="pt-2 border-t border-slate-200 space-y-3.5">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-bold text-slate-900">
                3. Intitulés par Service & Pied de Page d’Impression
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
              Enregistrer l’En-tête des Documents à Imprimer
            </button>
          </div>
        </form>

        {/* Right Column: Live Printable Document Header Preview */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-slate-900 block">
                Aperçu en Temps Réel de l’Impression
              </span>
              <span className="text-[11px] text-slate-500">
                Choisissez le type de document pour prévisualiser son en-tête officiel
              </span>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'admission', label: 'Fiche Admission' },
                  { id: 'central_receipt', label: 'Reçu Actes' },
                  { id: 'pharmacy_receipt', label: 'Reçu Pharmacie' },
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
            className="bg-white border border-slate-300 rounded-xl p-8 space-y-6 text-slate-900 shadow-xs"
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
            <div className="py-6 border-b border-dashed border-slate-300 space-y-3 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span>
                  Patient : <strong className="text-slate-900">Koffi Adjoua Clarisse (PAT-2026-001)</strong>
                </span>
                <span className="font-mono">
                  Praticien : <strong className="text-slate-900">Dr. Kouassi Marc-Antoine</strong>
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                [Corps automatique du document lors de l’impression depuis les modules Admissions, Caisse Actes ou Caisse Pharmacie]
              </p>
            </div>

            {/* Footer Legal Preview */}
            <div className="pt-2 flex items-center justify-between gap-4 text-[11px] text-slate-500">
              <p className="leading-relaxed">{draft.footerLegalNote}</p>
              <span className="font-mono text-[10px] text-slate-400 shrink-0">
                Visa & Cachet GCsanté
              </span>
            </div>
          </div>

          <div className="p-4 bg-slate-100 border border-slate-200 rounded-xl flex items-start gap-3 text-xs text-slate-700">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-900 block">
                Application immédiate sur tous les documents du centre
              </span>
              <p className="text-slate-600 mt-0.5">
                Dès l’enregistrement, cet en-tête s’affiche automatiquement sur les <strong>Fiches d’Admission</strong> (menu Admissions & Fiches), les <strong>Reçus Caisse Centrale</strong> (menu Facturation Actes & Caisse) et les <strong>Reçus Caisse Pharmacie</strong> (menu Pharmacie → Caisse).
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
