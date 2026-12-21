import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Pencil,
  Plus,
  Save,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  MedicationBatch,
  MedicationCatalogItem,
  MedicationPriceTier,
} from '../types/gcsante';

interface PharmacyPriceTypesViewProps {
  medicationCatalog: MedicationCatalogItem[];
  medications: MedicationBatch[];
  visibleStorageLocationNames: Set<string>;
  priceTypeSuggestions: string[];
  onUpdateCatalogMedication: (
    updatedCatalogItem: MedicationCatalogItem,
    updatedBatches: MedicationBatch[]
  ) => void;
}

const formatCFA = (amount: number): string =>
  `${new Intl.NumberFormat('fr-FR').format(Math.round(amount))} FCFA`;

const getNormalizedTiers = (cat: MedicationCatalogItem): MedicationPriceTier[] => {
  if (Array.isArray(cat.priceTiers) && cat.priceTiers.length > 0) {
    const valid = cat.priceTiers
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
      unitPrice: Number(cat.defaultUnitPrice) || 0,
      isDefault: true,
    },
  ];
};

export const PharmacyPriceTypesView: React.FC<PharmacyPriceTypesViewProps> = ({
  medicationCatalog,
  medications,
  visibleStorageLocationNames,
  priceTypeSuggestions,
  onUpdateCatalogMedication,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | 'multi' | 'single'>('all');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [draftTiers, setDraftTiers] = useState<MedicationPriceTier[]>([]);
  const [syncToBatches, setSyncToBatches] = useState<boolean>(true);
  const [notice, setNotice] = useState<string | null>(null);

  const distinctLabels = useMemo(() => {
    const set = new Set<string>();
    medicationCatalog.forEach((cat) => {
      getNormalizedTiers(cat).forEach((t) => set.add(t.label));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [medicationCatalog]);

  const multiTierCount = useMemo(
    () =>
      medicationCatalog.filter((cat) => getNormalizedTiers(cat).length > 1)
        .length,
    [medicationCatalog]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return medicationCatalog.filter((cat) => {
      const tiers = getNormalizedTiers(cat);
      if (tierFilter === 'multi' && tiers.length < 2) return false;
      if (tierFilter === 'single' && tiers.length !== 1) return false;
      if (!q) return true;
      const inTiers = tiers.some((t) => t.label.toLowerCase().includes(q));
      return (
        cat.name.toLowerCase().includes(q) ||
        cat.dci.toLowerCase().includes(q) ||
        cat.codeCip.toLowerCase().includes(q) ||
        inTiers
      );
    });
  }, [medicationCatalog, searchQuery, tierFilter]);

  const startEditing = (cat: MedicationCatalogItem) => {
    setEditingCatId(cat.id);
    setDraftTiers(getNormalizedTiers(cat).map((t) => ({ ...t })));
    setSyncToBatches(true);
    setNotice(null);
  };

  const cancelEditing = () => {
    setEditingCatId(null);
    setDraftTiers([]);
  };

  const addDraftTier = () => {
    setDraftTiers((prev) => {
      const used = new Set(prev.map((p) => p.label.toLowerCase()));
      const nextLabel =
        priceTypeSuggestions.find((s) => !used.has(s.toLowerCase())) ||
        `Tarif ${prev.length + 1}`;
      const basePrice =
        prev.find((p) => p.isDefault)?.unitPrice ?? prev[0]?.unitPrice ?? 0;
      return [
        ...prev,
        {
          id: `PT-${Date.now()}-${prev.length + 1}`,
          label: nextLabel,
          unitPrice: basePrice,
          isDefault: prev.length === 0,
        },
      ];
    });
  };

  const handleSave = (cat: MedicationCatalogItem) => {
    const cleaned = draftTiers
      .map((t, idx) => ({
        id: t.id || `PT-${Date.now()}-${idx + 1}`,
        label: t.label.trim(),
        unitPrice: Math.max(0, Number(t.unitPrice) || 0),
        isDefault: Boolean(t.isDefault),
      }))
      .filter((t) => t.label.length > 0);

    const finalTiers: MedicationPriceTier[] =
      cleaned.length > 0
        ? cleaned
        : [
            {
              id: 'default',
              label: 'Prix Public',
              unitPrice: Math.max(0, Number(cat.defaultUnitPrice) || 0),
              isDefault: true,
            },
          ];

    if (!finalTiers.some((t) => t.isDefault)) {
      finalTiers[0].isDefault = true;
    }

    const defaultTier =
      finalTiers.find((t) => t.isDefault) || finalTiers[0];

    const updatedCatalog: MedicationCatalogItem = {
      ...cat,
      defaultUnitPrice: defaultTier.unitPrice,
      priceTiers: finalTiers,
    };

    const updatedBatches = medications.map((batch) => {
      const isSameMed =
        batch.catalogId === cat.id ||
        batch.codeCip === cat.codeCip ||
        batch.name.toLowerCase() === cat.name.toLowerCase();
      if (!isSameMed || !syncToBatches) return batch;
      if (!visibleStorageLocationNames.has(batch.storageLocation)) return batch;
      return {
        ...batch,
        unitPrice: defaultTier.unitPrice,
      };
    });

    onUpdateCatalogMedication(updatedCatalog, updatedBatches);
    setEditingCatId(null);
    setDraftTiers([]);
    setNotice(
      `Types de prix enregistrés pour « ${cat.name} » (${finalTiers.length} tarif(s) configuré(s), défaut : ${defaultTier.label} à ${formatCFA(defaultTier.unitPrice)}).`
    );
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">
            Médicaments au catalogue
          </p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {medicationCatalog.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">
            Avec plusieurs types de prix
          </p>
          <p className="text-2xl font-bold text-teal-800 font-mono tabular-nums mt-1">
            {multiTierCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">
            Libellés de tarifs actifs
          </p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {distinctLabels.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            {distinctLabels.join(' · ')}
          </p>
        </div>
      </div>

      {/* Main Card */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Tag className="w-4 h-4 text-teal-700" />
              Gestion des Types de Prix de Vente ({filteredCatalog.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configurez un ou plusieurs tarifs par médicament (ex : Prix Public, Assuré / Tiers Payant, Mutualiste, Urgences, Social).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher médicament ou tarif..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <select
              value={tierFilter}
              onChange={(e) =>
                setTierFilter(e.target.value as 'all' | 'multi' | 'single')
              }
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">Tous les médicaments</option>
              <option value="multi">Multi-tarifs uniquement</option>
              <option value="single">Tarif unique uniquement</option>
            </select>
          </div>
        </div>

        {notice && (
          <div className="mx-4 mt-3 px-4 py-2.5 bg-teal-50 border border-teal-200 rounded-lg flex items-center justify-between gap-3 text-xs text-teal-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
              <span className="font-medium">{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-teal-700 hover:text-teal-950 font-semibold cursor-pointer"
            >
              Fermer
            </button>
          </div>
        )}

        <datalist id="gcsante-price-types-tab-suggestions">
          {priceTypeSuggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Code CIP</th>
                <th className="py-3 px-4">Médicament & Forme</th>
                <th className="py-3 px-4">Types de prix configurés</th>
                <th className="py-3 px-4 text-right">Tarif par défaut</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredCatalog.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 px-4 text-center text-slate-500"
                  >
                    Aucun médicament ne correspond à votre recherche.
                  </td>
                </tr>
              ) : (
                filteredCatalog.map((cat) => {
                  const tiers = getNormalizedTiers(cat);
                  const defTier =
                    tiers.find((t) => t.isDefault) || tiers[0];
                  const isEditing = editingCatId === cat.id;

                  return (
                    <React.Fragment key={cat.id}>
                      <tr
                        className={
                          isEditing ? 'bg-teal-50/40' : 'hover:bg-slate-50/70'
                        }
                      >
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
                            DCI : {cat.dci} · {cat.formDosage}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="space-y-1">
                            {tiers.map((tier) => (
                              <div
                                key={tier.id}
                                className="flex items-center gap-2 text-[11px]"
                              >
                                <span
                                  className={
                                    tier.isDefault
                                      ? 'font-semibold text-teal-800'
                                      : 'text-slate-600'
                                  }
                                >
                                  {tier.label}
                                  {tier.isDefault ? ' (Défaut)' : ''} :
                                </span>
                                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                  {formatCFA(tier.unitPrice)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <div className="font-bold text-slate-900">
                            {formatCFA(defTier.unitPrice)}
                          </div>
                          <div className="text-[11px] text-slate-500 font-sans">
                            {tiers.length > 1
                              ? `${tiers.length} tarifs définis`
                              : 'Tarif unique'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <button
                              type="button"
                              onClick={cancelEditing}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              Fermer
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEditing(cat)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              Gérer les tarifs
                            </button>
                          )}
                        </td>
                      </tr>

                      {isEditing && (
                        <tr className="bg-teal-50/30">
                          <td colSpan={5} className="p-4 border-t border-teal-200">
                            <div className="space-y-3 max-w-3xl">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <h3 className="text-xs font-bold text-slate-900">
                                    Édition des types de prix — {cat.name}
                                  </h3>
                                  <p className="text-[11px] text-slate-600">
                                    Ajoutez autant de tarifs que nécessaire et sélectionnez le prix appliqué par défaut.
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={addDraftTier}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-white border border-teal-300 hover:bg-teal-50 rounded-lg cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  Ajouter un type de prix
                                </button>
                              </div>

                              <div className="space-y-2">
                                <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[11px] font-semibold text-slate-600 px-1">
                                  <div className="sm:col-span-5">
                                    Libellé du type de prix
                                  </div>
                                  <div className="sm:col-span-4">
                                    Prix de vente (FCFA)
                                  </div>
                                  <div className="sm:col-span-3 text-right">
                                    Par défaut / Action
                                  </div>
                                </div>

                                {draftTiers.map((tier, idx) => (
                                  <div
                                    key={tier.id}
                                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                                  >
                                    <div className="sm:col-span-5">
                                      <input
                                        type="text"
                                        list="gcsante-price-types-tab-suggestions"
                                        value={tier.label}
                                        onChange={(e) => {
                                          const copy = [...draftTiers];
                                          copy[idx] = {
                                            ...copy[idx],
                                            label: e.target.value,
                                          };
                                          setDraftTiers(copy);
                                        }}
                                        placeholder="Ex: Prix Public, Assuré..."
                                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                                      />
                                    </div>
                                    <div className="sm:col-span-4">
                                      <input
                                        type="number"
                                        min={0}
                                        step={50}
                                        value={tier.unitPrice}
                                        onChange={(e) => {
                                          const copy = [...draftTiers];
                                          copy[idx] = {
                                            ...copy[idx],
                                            unitPrice: Number(e.target.value),
                                          };
                                          setDraftTiers(copy);
                                        }}
                                        className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                                      />
                                    </div>
                                    <div className="sm:col-span-3 flex items-center justify-end gap-3">
                                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                                        <input
                                          type="radio"
                                          name={`price-tier-default-${cat.id}`}
                                          checked={Boolean(tier.isDefault)}
                                          onChange={() =>
                                            setDraftTiers((prev) =>
                                              prev.map((item, i) => ({
                                                ...item,
                                                isDefault: i === idx,
                                              }))
                                            )
                                          }
                                          className="text-teal-700 focus:ring-teal-600"
                                        />
                                        Défaut
                                      </label>
                                      {draftTiers.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setDraftTiers((prev) => {
                                              const next = prev.filter(
                                                (_, i) => i !== idx
                                              );
                                              if (
                                                next.length > 0 &&
                                                !next.some((p) => p.isDefault)
                                              ) {
                                                next[0] = {
                                                  ...next[0],
                                                  isDefault: true,
                                                };
                                              }
                                              return next;
                                            })
                                          }
                                          aria-label="Supprimer ce type de prix"
                                          className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>

                              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-teal-200/70">
                                <label className="inline-flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={syncToBatches}
                                    onChange={(e) =>
                                      setSyncToBatches(e.target.checked)
                                    }
                                    className="rounded text-teal-700 focus:ring-teal-600"
                                  />
                                  Mettre à jour le prix par défaut sur les lots en stock
                                </label>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={cancelEditing}
                                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                                  >
                                    Annuler
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSave(cat)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                                  >
                                    <Save className="w-3.5 h-3.5" />
                                    Enregistrer les tarifs
                                  </button>
                                </div>
                              </div>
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
  );
};
