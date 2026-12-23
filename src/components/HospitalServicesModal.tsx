import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Edit3,
  Plus,
  X,
} from 'lucide-react';
import { HospitalService, Practitioner } from '../types/gcsante';

interface HospitalServicesModalProps {
  open: boolean;
  onClose: () => void;
  services: HospitalService[];
  practitioners: Practitioner[];
  onAddService: (service: HospitalService) => void;
  onUpdateService: (service: HospitalService, previousName?: string) => void;
}

function generateNextServiceId(existing: HospitalService[]): string {
  let maxNum = 0;
  for (const s of existing) {
    const match = /^SRV-(\d+)$/i.exec(s.id);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `SRV-${String(maxNum + 1).padStart(2, '0')}`;
}

export const HospitalServicesModal: React.FC<HospitalServicesModalProps> = ({
  open,
  onClose,
  services,
  practitioners,
  onAddService,
  onUpdateService,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [bedCapacity, setBedCapacity] = useState('');
  const [headDoctor, setHeadDoctor] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [error, setError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  if (!open) return null;

  const activePractitioners = practitioners.filter((p) => p.active !== false);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCode('');
    setBedCapacity('');
    setHeadDoctor('');
    setDescription('');
    setActive(true);
    setError('');
  };

  const handleStartEdit = (srv: HospitalService) => {
    setEditingId(srv.id);
    setName(srv.name);
    setCode(srv.code);
    setBedCapacity(
      srv.bedCapacity !== undefined && srv.bedCapacity !== null
        ? String(srv.bedCapacity)
        : ''
    );
    setHeadDoctor(srv.headDoctor || '');
    setDescription(srv.description || '');
    setActive(srv.active !== false);
    setError('');
    setSavedMessage('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Le nom du service est obligatoire.');
      return;
    }
    const duplicate = services.find(
      (s) =>
        s.id !== editingId &&
        s.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      setError(`Un service nommé « ${duplicate.name} » existe déjà.`);
      return;
    }

    const autoCode = trimmedName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .toUpperCase()
      .slice(0, 10);

    const parsedBeds =
      bedCapacity.trim() !== '' && Number.isFinite(Number(bedCapacity))
        ? Math.max(0, Math.floor(Number(bedCapacity)))
        : undefined;

    if (editingId) {
      const existing = services.find((s) => s.id === editingId);
      if (!existing) return;
      const updated: HospitalService = {
        ...existing,
        name: trimmedName,
        code: (code.trim() || existing.code || autoCode).toUpperCase(),
        headDoctor: headDoctor.trim() || undefined,
        description: description.trim() || undefined,
        bedCapacity: parsedBeds,
        active,
      };
      onUpdateService(updated, existing.name);
      setSavedMessage(
        existing.name !== updated.name
          ? `Service « ${updated.name} » mis à jour et renommé dans les admissions et praticiens liés.`
          : `Service « ${updated.name} » mis à jour.`
      );
      resetForm();
      return;
    }

    const created: HospitalService = {
      id: generateNextServiceId(services),
      name: trimmedName,
      code: (code.trim() || autoCode || 'SRV').toUpperCase(),
      headDoctor: headDoctor.trim() || undefined,
      description: description.trim() || undefined,
      bedCapacity: parsedBeds,
      active,
    };
    onAddService(created);
    setSavedMessage(`Service « ${created.name} » créé et synchronisé.`);
    resetForm();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl">
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-teal-700" />
              Gestion des Services Médicaux
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Créez, modifiez ou désactivez les services du centre. Les
              modifications sont répercutées dans les admissions et les fiches
              praticiens en temps réel.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setSavedMessage('');
              onClose();
            }}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {savedMessage && (
          <div className="px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-3 text-xs text-emerald-950">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{savedMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setSavedMessage('')}
              className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Create / Edit Form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {editingId ? 'Modifier le service sélectionné' : 'Créer un nouveau service'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Annuler la modification
              </button>
            )}
          </div>

          {error && (
            <div className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nom du service *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Ex: Ophtalmologie, Odontologie…"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Code
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 12))}
                placeholder="Auto (ex: OPHT)"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Capacité (lits)
              </label>
              <input
                type="number"
                min={0}
                value={bedCapacity}
                onChange={(e) => setBedCapacity(e.target.value)}
                placeholder="Ex: 8"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Responsable / Chef de service
              </label>
              <input
                type="text"
                list="hospital-service-head-list"
                value={headDoctor}
                onChange={(e) => setHeadDoctor(e.target.value)}
                placeholder="Ex: Dr. Kouassi Marc-Antoine"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
              <datalist id="hospital-service-head-list">
                {activePractitioners.map((p) => (
                  <option key={p.id} value={p.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Activités principales du service"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>Service actif (proposé dans les nouvelles saisies)</span>
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              {editingId ? (
                <>
                  <Edit3 className="w-3.5 h-3.5" />
                  Enregistrer la modification
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter le service
                </>
              )}
            </button>
          </div>
        </form>

        {/* Existing Services List */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700">
            Services enregistrés ({services.length})
          </p>
          <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
            {services.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Aucun service configuré. Utilisez le formulaire ci-dessus pour
                en créer un.
              </div>
            ) : (
              services.map((srv) => (
                <div
                  key={srv.id}
                  className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    editingId === srv.id ? 'bg-teal-50/70' : 'bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {srv.name}
                      </span>
                      <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                        {srv.code}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                          srv.active !== false
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        {srv.active !== false ? 'Actif' : 'Inactif'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {[
                        srv.bedCapacity !== undefined
                          ? `${srv.bedCapacity} lit${srv.bedCapacity > 1 ? 's' : ''}`
                          : null,
                        srv.headDoctor ? `Resp. : ${srv.headDoctor}` : null,
                        srv.description || null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Aucune information complémentaire'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(srv)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-white border border-teal-200 hover:bg-teal-50 rounded-md cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateService({
                          ...srv,
                          active: srv.active === false,
                        });
                        setSavedMessage(
                          srv.active === false
                            ? `Service « ${srv.name} » réactivé.`
                            : `Service « ${srv.name} » désactivé (historique conservé).`
                        );
                      }}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
                        srv.active !== false
                          ? 'text-slate-600 bg-white border-slate-200 hover:bg-slate-50'
                          : 'text-emerald-800 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {srv.active !== false ? 'Désactiver' : 'Activer'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
