import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Edit3,
  FilePlus,
  ListChecks,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { MedicalCatalogAct } from '../types/gcsante';
import {
  formatCFA,
  INITIAL_MEDICAL_ACT_CATEGORIES,
} from '../data/initialData';

const CATEGORY_PREFIX_MAP: Record<string, string> = {
  Consultation: 'CONS',
  Laboratoire: 'LAB',
  Imagerie: 'IMG',
  Hospitalisation: 'HOSP',
  Soins: 'SOIN',
  Pharmacie: 'PHAR',
};

interface MedicalCatalogActsModalProps {
  open: boolean;
  onClose: () => void;
  acts: MedicalCatalogAct[];
  categories?: string[];
  variant?: 'modal' | 'inline';
  initialLabel?: string;
  initialEditCode?: string | null;
  onAddAct: (act: MedicalCatalogAct) => void;
  onUpdateAct: (act: MedicalCatalogAct, previousCode: string) => void;
  onAddActToInvoice?: (act: MedicalCatalogAct) => void;
  onAddCategory?: (name: string) => void;
  onRenameCategory?: (oldName: string, newName: string) => void;
  onDeleteCategory?: (name: string) => void;
}

function getCategoryPrefix(category: string): string {
  const mapped = CATEGORY_PREFIX_MAP[category];
  if (mapped) return mapped;
  const cleaned = category
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4);
  return cleaned || 'ACT';
}

function suggestActCode(
  category: string,
  label: string,
  existing: MedicalCatalogAct[]
): string {
  const prefix = getCategoryPrefix(category);
  const cleanWord = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .find((w) => w.length >= 3);
  const suffixBase = cleanWord
    ? cleanWord.slice(0, 4).toUpperCase()
    : String(existing.length + 1).padStart(2, '0');
  const candidate = `${prefix}-${suffixBase}`;
  if (!existing.some((a) => a.code.toUpperCase() === candidate)) {
    return candidate;
  }
  let idx = 2;
  while (existing.some((a) => a.code.toUpperCase() === `${candidate}${idx}`)) {
    idx += 1;
  }
  return `${candidate}${idx}`;
}

export const MedicalCatalogActsModal: React.FC<MedicalCatalogActsModalProps> = ({
  open,
  onClose,
  acts,
  categories = INITIAL_MEDICAL_ACT_CATEGORIES,
  variant = 'modal',
  initialLabel = '',
  initialEditCode = null,
  onAddAct,
  onUpdateAct,
  onAddActToInvoice,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
}) => {
  const availableCategories = useMemo(() => {
    const merged: string[] = [];
    const seen = new Set<string>();
    for (const c of [...categories, ...acts.map((a) => a.category)]) {
      const trimmed = (c || '').trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(trimmed);
      }
    }
    return merged.length > 0 ? merged : INITIAL_MEDICAL_ACT_CATEGORIES;
  }, [categories, acts]);

  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<string>(
    availableCategories[0] || 'Consultation'
  );
  const [price, setPrice] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [error, setError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  // Category management panel state
  const [showCategoriesPanel, setShowCategoriesPanel] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryName, setEditingCategoryName] = useState<string | null>(
    null
  );
  const [editingCategoryDraft, setEditingCategoryDraft] = useState('');
  const [confirmDeleteCategory, setConfirmDeleteCategory] = useState<
    string | null
  >(null);
  const [categoryError, setCategoryError] = useState('');
  const [categoryNotice, setCategoryNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setSavedMessage('');
    if (initialEditCode) {
      const target = acts.find((a) => a.code === initialEditCode);
      if (target) {
        setEditingCode(target.code);
        setCode(target.code);
        setLabel(target.label);
        setCategory(target.category);
        setPrice(String(target.defaultPrice));
        return;
      }
    }
    setEditingCode(null);
    setCode('');
    setLabel(initialLabel);
    setCategory(availableCategories[0] || 'Consultation');
    setPrice('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialLabel, initialEditCode]);

  const actCountByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const act of acts) {
      counts.set(act.category, (counts.get(act.category) || 0) + 1);
    }
    return counts;
  }, [acts]);

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCategory) return;
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setCategoryError('Veuillez saisir un nom de catégorie.');
      return;
    }
    const duplicate = availableCategories.find(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setCategoryError(`La catégorie « ${duplicate} » existe déjà.`);
      return;
    }
    onAddCategory(trimmed);
    setCategory(trimmed);
    setNewCategoryName('');
    setCategoryError('');
    setCategoryNotice(`Catégorie « ${trimmed} » créée.`);
  };

  const handleSaveRenameCategory = (oldName: string) => {
    if (!onRenameCategory) return;
    const trimmed = editingCategoryDraft.trim();
    if (!trimmed) {
      setCategoryError('Le nom de la catégorie ne peut pas être vide.');
      return;
    }
    const duplicate = availableCategories.find(
      (c) => c !== oldName && c.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setCategoryError(`La catégorie « ${duplicate} » existe déjà.`);
      return;
    }
    if (trimmed !== oldName) {
      onRenameCategory(oldName, trimmed);
      if (category === oldName) setCategory(trimmed);
      if (categoryFilter === oldName) setCategoryFilter(trimmed);
      setCategoryNotice(
        `Catégorie « ${oldName} » renommée en « ${trimmed} ».`
      );
    }
    setEditingCategoryName(null);
    setEditingCategoryDraft('');
    setCategoryError('');
  };

  const handleConfirmDeleteCategory = (name: string) => {
    if (!onDeleteCategory) return;
    const linkedCount = actCountByCategory.get(name) || 0;
    if (linkedCount > 0) {
      setCategoryError(
        `Impossible de supprimer « ${name} » : ${linkedCount} acte(s) y sont rattachés. Déplacez ou modifiez ces actes d’abord.`
      );
      setConfirmDeleteCategory(null);
      return;
    }
    if (availableCategories.length <= 1) {
      setCategoryError('Au moins une catégorie d’acte doit être conservée.');
      setConfirmDeleteCategory(null);
      return;
    }
    onDeleteCategory(name);
    if (category === name) {
      const nextFallback =
        availableCategories.find((c) => c !== name) || 'Consultation';
      setCategory(nextFallback);
    }
    if (categoryFilter === name) {
      setCategoryFilter('ALL');
    }
    setConfirmDeleteCategory(null);
    setCategoryError('');
    setCategoryNotice(`Catégorie « ${name} » supprimée.`);
  };

  const filteredActs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return acts.filter((act) => {
      if (categoryFilter !== 'ALL' && act.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        act.code.toLowerCase().includes(q) ||
        act.label.toLowerCase().includes(q) ||
        act.category.toLowerCase().includes(q) ||
        String(act.defaultPrice).includes(q)
      );
    });
  }, [acts, searchQuery, categoryFilter]);

  if (!open) return null;

  const resetForm = () => {
    setEditingCode(null);
    setCode('');
    setLabel('');
    setCategory('Consultation');
    setPrice('');
    setError('');
  };

  const handleStartEdit = (act: MedicalCatalogAct) => {
    setEditingCode(act.code);
    setCode(act.code);
    setLabel(act.label);
    setCategory(act.category);
    setPrice(String(act.defaultPrice));
    setError('');
    setSavedMessage('');
  };

  const buildValidatedAct = (): MedicalCatalogAct | null => {
    const trimmedLabel = label.trim();
    if (!trimmedLabel) {
      setError('La désignation de l’acte médical est obligatoire.');
      return null;
    }
    const rawCode = (
      code.trim() || suggestActCode(category, trimmedLabel, acts)
    )
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
    if (!rawCode) {
      setError('Le code de l’acte est invalide (lettres, chiffres, tirets).');
      return null;
    }
    const duplicate = acts.find(
      (a) => a.code.toUpperCase() === rawCode && a.code !== editingCode
    );
    if (duplicate) {
      setError(
        `Le code « ${duplicate.code} » est déjà utilisé par « ${duplicate.label} ».`
      );
      return null;
    }
    const parsedPrice = Number(price.replace(/\s+/g, '').replace(',', '.'));
    if (price.trim() === '' || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Veuillez saisir un tarif unitaire valide en FCFA.');
      return null;
    }
    return {
      code: rawCode,
      label: trimmedLabel,
      category,
      defaultPrice: Math.round(parsedPrice),
    };
  };

  const saveAct = (andAddToInvoice: boolean) => {
    setError('');
    const act = buildValidatedAct();
    if (!act) return;

    if (editingCode) {
      onUpdateAct(act, editingCode);
      setSavedMessage(
        `Acte « ${act.code} — ${act.label} » mis à jour (${formatCFA(
          act.defaultPrice
        )}).`
      );
    } else {
      onAddAct(act);
      setSavedMessage(
        `Acte « ${act.code} — ${act.label} » créé (${formatCFA(
          act.defaultPrice
        )}).`
      );
    }

    if (andAddToInvoice && onAddActToInvoice) {
      onAddActToInvoice(act);
      resetForm();
      onClose();
      return;
    }

    resetForm();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveAct(false);
  };

  const isInline = variant === 'inline';

  const content = (
    <>
      {!isInline && (
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ListChecks className="w-4 h-4 text-teal-700" />
              Catalogue des actes médicaux ({acts.length})
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Créez, modifiez les tarifs et ajoutez vos actes médicaux
              directement à la facture du Bureau d’entrée.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Body */}
      <div
        className={
          isInline
            ? 'space-y-5'
            : 'p-6 overflow-y-auto space-y-5 flex-1'
        }
      >
          {/* Create / Edit Form */}
          <form
            onSubmit={handleSubmit}
            className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900">
                {editingCode
                  ? `Modifier l’acte ${editingCode}`
                  : 'Créer un nouvel acte médical'}
              </h3>
              {editingCode && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
                >
                  Annuler la modification
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Code (auto si vide)
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) =>
                    setCode(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9-]/g, '')
                        .slice(0, 16)
                    )
                  }
                  placeholder={suggestActCode(category, label || 'ACT', acts)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg uppercase focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="sm:col-span-4">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-[11px] font-medium text-slate-700">
                    Catégorie *
                  </label>
                  {(onAddCategory || onRenameCategory || onDeleteCategory) && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowCategoriesPanel((v) => !v);
                        setCategoryError('');
                        setCategoryNotice('');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                    >
                      <Tag className="w-3 h-3" />
                      {showCategoriesPanel ? 'Masquer' : 'Gérer'}
                    </button>
                  )}
                </div>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-5">
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Tarif unitaire (FCFA) *
                </label>
                <input
                  type="number"
                  min={0}
                  step={50}
                  required
                  value={price}
                  onChange={(e) => {
                    setPrice(e.target.value);
                    setError('');
                  }}
                  placeholder="Ex: 15000"
                  className="w-full px-3 py-2 text-xs font-mono font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="sm:col-span-12">
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Désignation de l’acte médical *
                </label>
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => {
                    setLabel(e.target.value);
                    setError('');
                  }}
                  placeholder="Ex: Consultation Ophtalmologie, Radiographie Thorax..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            {savedMessage && (
              <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{savedMessage}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                {editingCode ? (
                  <>
                    <Edit3 className="w-3.5 h-3.5" />
                    Enregistrer la modification
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    Créer l’acte
                  </>
                )}
              </button>
              {onAddActToInvoice && (
                <button
                  type="button"
                  onClick={() => saveAct(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  <FilePlus className="w-3.5 h-3.5" />
                  {editingCode
                    ? 'Enregistrer & ajouter à la facture'
                    : 'Créer & ajouter à la facture'}
                </button>
              )}
            </div>
          </form>

          {/* Inline Category Management Panel */}
          {showCategoriesPanel && (
            <div className="p-4 bg-white border border-teal-200 rounded-xl space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-teal-700" />
                  Catégories d’actes médicaux ({availableCategories.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCategoriesPanel(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="Fermer la gestion des catégories"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {onAddCategory && (
                <form
                  onSubmit={handleCreateCategory}
                  className="flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => {
                      setNewCategoryName(e.target.value);
                      setCategoryError('');
                    }}
                    placeholder="Nouvelle catégorie (ex: Chirurgie, Radiologie, Dentisterie...)"
                    className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Créer la catégorie
                  </button>
                </form>
              )}

              {categoryError && (
                <div className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{categoryError}</span>
                </div>
              )}

              {categoryNotice && (
                <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{categoryNotice}</span>
                </div>
              )}

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                {availableCategories.map((cat) => {
                  const count = actCountByCategory.get(cat) || 0;
                  const isEditingThis = editingCategoryName === cat;
                  const isConfirmingDelete = confirmDeleteCategory === cat;
                  return (
                    <div
                      key={cat}
                      className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-white hover:bg-slate-50 text-xs"
                    >
                      {isEditingThis ? (
                        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                          <input
                            type="text"
                            value={editingCategoryDraft}
                            onChange={(e) => {
                              setEditingCategoryDraft(e.target.value);
                              setCategoryError('');
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveRenameCategory(cat);
                              } else if (e.key === 'Escape') {
                                setEditingCategoryName(null);
                                setEditingCategoryDraft('');
                              }
                            }}
                            autoFocus
                            className="flex-1 px-2.5 py-1.5 text-xs border border-teal-400 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveRenameCategory(cat)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            Enregistrer
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCategoryName(null);
                              setEditingCategoryDraft('');
                              setCategoryError('');
                            }}
                            className="px-2 py-1.5 text-[11px] font-medium text-slate-600 border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-slate-900">
                              {cat}
                            </span>
                            <span className="text-[11px] text-slate-500 font-mono">
                              ({count} acte{count > 1 ? 's' : ''})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isConfirmingDelete ? (
                              <>
                                <span className="text-[11px] text-rose-700 font-medium">
                                  Supprimer ?
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleConfirmDeleteCategory(cat)
                                  }
                                  className="px-2.5 py-1 text-[11px] font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md cursor-pointer"
                                >
                                  Confirmer
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCategory(null)}
                                  className="px-2 py-1 text-[11px] font-medium text-slate-600 border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
                                >
                                  Annuler
                                </button>
                              </>
                            ) : (
                              <>
                                {onRenameCategory && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingCategoryName(cat);
                                      setEditingCategoryDraft(cat);
                                      setConfirmDeleteCategory(null);
                                      setCategoryError('');
                                      setCategoryNotice('');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    Modifier
                                  </button>
                                )}
                                {onDeleteCategory && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCategoryError('');
                                      setCategoryNotice('');
                                      if (count > 0) {
                                        setCategoryError(
                                          `Impossible de supprimer « ${cat} » : ${count} acte(s) y sont rattachés. Déplacez ou modifiez ces actes d’abord.`
                                        );
                                        return;
                                      }
                                      setConfirmDeleteCategory(cat);
                                    }}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                                      count > 0
                                        ? 'text-slate-400 bg-slate-50 border-slate-200 hover:bg-slate-100'
                                        : 'text-rose-700 bg-white border-rose-200 hover:bg-rose-50'
                                    }`}
                                    title={
                                      count > 0
                                        ? `${count} acte(s) utilisent cette catégorie`
                                        : 'Supprimer cette catégorie'
                                    }
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Supprimer
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Search & Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrer par code, libellé ou tarif..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="ALL">Toutes catégories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            {(onAddCategory || onRenameCategory || onDeleteCategory) && (
              <button
                type="button"
                onClick={() => {
                  setShowCategoriesPanel((v) => !v);
                  setCategoryError('');
                  setCategoryNotice('');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Tag className="w-3.5 h-3.5" />
                Catégories ({availableCategories.length})
              </button>
            )}
          </div>

          {/* Acts List */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">Désignation</th>
                    <th className="py-2.5 px-3">Catégorie</th>
                    <th className="py-2.5 px-3 text-right">Tarif (FCFA)</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredActs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-slate-500"
                      >
                        Aucun acte médical ne correspond à votre filtre.
                      </td>
                    </tr>
                  ) : (
                    filteredActs.map((act) => {
                      const isEditing = editingCode === act.code;
                      return (
                        <tr
                          key={act.code}
                          className={
                            isEditing ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                          }
                        >
                          <td className="py-2.5 px-3 font-mono font-semibold text-teal-800 whitespace-nowrap">
                            {act.code}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {act.label}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                            {act.category}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatCFA(act.defaultPrice)}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleStartEdit(act)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
                                title="Modifier cet acte"
                              >
                                <Edit3 className="w-3 h-3" />
                                Modifier
                              </button>
                              {onAddActToInvoice && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onAddActToInvoice(act);
                                    onClose();
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md cursor-pointer"
                                  title="Ajouter à la facture en cours"
                                >
                                  <FilePlus className="w-3 h-3" />
                                  Ajouter
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      {!isInline && (
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}
    </>
  );

  if (isInline) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        {content}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
        {content}
      </div>
    </div>
  );
};
