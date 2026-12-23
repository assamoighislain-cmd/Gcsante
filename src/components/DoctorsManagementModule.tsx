import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Edit3,
  Mail,
  Phone,
  Plus,
  Search,
  Stethoscope,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { HospitalService, Practitioner } from '../types/gcsante';
import { INITIAL_HOSPITAL_SERVICES } from '../data/initialData';
import { HospitalServicesModal } from './HospitalServicesModal';

interface DoctorsManagementModuleProps {
  practitioners: Practitioner[];
  hospitalServices?: HospitalService[];
  onAddHospitalService?: (service: HospitalService) => void;
  onUpdateHospitalService?: (
    service: HospitalService,
    previousName?: string
  ) => void;
  onAddPractitioner: (practitioner: Practitioner) => void;
  onUpdatePractitioner: (
    practitioner: Practitioner,
    previousName?: string
  ) => void;
}

const DEFAULT_DEPARTMENTS = [
  'Médecine Générale',
  'Pédiatrie',
  'Gynécologie-Obstétrique',
  'Cardiologie',
  'Urgences',
  'Chirurgie',
  'Ophtalmologie',
  'ORL',
  'Dermatologie',
  'Laboratoire & Imagerie',
  'Pharmacie',
];

function generateNextPractitionerId(existing: Practitioner[]): string {
  let maxNum = 0;
  for (const p of existing) {
    const match = /^PRAC-(\d+)$/i.exec(p.id);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  const next = maxNum + 1;
  return `PRAC-${String(next).padStart(2, '0')}`;
}

export const DoctorsManagementModule: React.FC<DoctorsManagementModuleProps> = ({
  practitioners,
  hospitalServices = INITIAL_HOSPITAL_SERVICES,
  onAddHospitalService,
  onUpdateHospitalService,
  onAddPractitioner,
  onUpdatePractitioner,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>(
    'ALL'
  );
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [showServicesModal, setShowServicesModal] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [editingPractitioner, setEditingPractitioner] =
    useState<Practitioner | null>(null);
  const [pendingToggleId, setPendingToggleId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [role, setRole] = useState('Médecin Praticien');
  const [specialty, setSpecialty] = useState('Médecine Générale');
  const [department, setDepartment] = useState('Médecine Générale');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [active, setActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const activeCount = useMemo(
    () => practitioners.filter((p) => p.active !== false).length,
    [practitioners]
  );
  const inactiveCount = practitioners.length - activeCount;

  const departments = useMemo(() => {
    const set = new Set<string>(
      hospitalServices
        .filter((s) => s.active !== false)
        .map((s) => s.name.trim())
        .filter(Boolean)
    );
    for (const d of DEFAULT_DEPARTMENTS) set.add(d);
    for (const p of practitioners) {
      if (p.department?.trim()) set.add(p.department.trim());
    }
    return Array.from(set);
  }, [hospitalServices, practitioners]);

  const usedDepartments = useMemo(() => {
    const set = new Set<string>();
    for (const p of practitioners) {
      if (p.department?.trim()) set.add(p.department.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [practitioners]);

  const filteredPractitioners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return practitioners.filter((p) => {
      const isActive = p.active !== false;
      if (statusFilter === 'ACTIVE' && !isActive) return false;
      if (statusFilter === 'INACTIVE' && isActive) return false;
      if (departmentFilter !== 'ALL' && p.department !== departmentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.specialty.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (p.orderNumber || '').toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      );
    });
  }, [practitioners, searchQuery, statusFilter, departmentFilter]);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  const openCreateModal = () => {
    setEditingPractitioner(null);
    setName('');
    setRole('Médecin Praticien');
    setSpecialty('Médecine Générale');
    setDepartment('Médecine Générale');
    setPhone('');
    setEmail('');
    setOrderNumber('');
    setActive(true);
    setFormError(null);
    setShowModal(true);
  };

  const openEditModal = (prac: Practitioner) => {
    setEditingPractitioner(prac);
    setName(prac.name);
    setRole(prac.role);
    setSpecialty(prac.specialty);
    setDepartment(prac.department);
    setPhone(prac.phone || '');
    setEmail(prac.email || '');
    setOrderNumber(prac.orderNumber || '');
    setActive(prac.active !== false);
    setFormError(null);
    setPendingToggleId(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingPractitioner(null);
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedRole = role.trim();
    const trimmedSpecialty = specialty.trim();
    const trimmedDepartment = department.trim();

    if (!trimmedName || !trimmedRole || !trimmedSpecialty || !trimmedDepartment) {
      setFormError(
        'Veuillez renseigner le nom complet, le titre/rôle, la spécialité et le service.'
      );
      return;
    }

    const duplicate = practitioners.find(
      (p) =>
        p.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
        p.id !== editingPractitioner?.id
    );
    if (duplicate) {
      setFormError(`Un docteur nommé « ${trimmedName} » existe déjà.`);
      return;
    }

    if (editingPractitioner) {
      const updated: Practitioner = {
        ...editingPractitioner,
        name: trimmedName,
        role: trimmedRole,
        specialty: trimmedSpecialty,
        department: trimmedDepartment,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        orderNumber: orderNumber.trim() || undefined,
        active,
      };
      onUpdatePractitioner(updated, editingPractitioner.name);
      showNotice(
        'success',
        `La fiche de ${updated.name} a été mise à jour et synchronisée dans tout le logiciel.`
      );
    } else {
      const created: Practitioner = {
        id: generateNextPractitionerId(practitioners),
        name: trimmedName,
        role: trimmedRole,
        specialty: trimmedSpecialty,
        department: trimmedDepartment,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        orderNumber: orderNumber.trim() || undefined,
        active,
      };
      onAddPractitioner(created);
      showNotice(
        'success',
        `${created.name} a été ajouté à la liste des docteurs.`
      );
    }

    closeModal();
  };

  const handleConfirmToggleActive = (prac: Practitioner) => {
    const nextActive = prac.active === false;
    onUpdatePractitioner({ ...prac, active: nextActive }, prac.name);
    setPendingToggleId(null);
    showNotice(
      'success',
      nextActive
        ? `${prac.name} a été réactivé et est à nouveau disponible dans les listes de sélection.`
        : `${prac.name} a été désactivé. Il n’apparaîtra plus dans les nouvelles saisies mais son historique est conservé.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
            Équipe Médicale · Référentiel des Praticiens
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
            Liste des Docteurs & Praticiens
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Créez, modifiez et gérez le statut des docteurs du centre. Les praticiens désactivés sont retirés des nouvelles saisies tout en conservant leur historique.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onAddHospitalService && onUpdateHospitalService && (
            <button
              type="button"
              onClick={() => setShowServicesModal(true)}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Building2 className="w-4 h-4 text-teal-700" />
              Gérer les services ({hospitalServices.length})
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ajouter un docteur
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-4 text-xs ${
            feedback.type === 'success'
              ? 'bg-teal-50 border-teal-200 text-teal-950'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                feedback.type === 'success' ? 'text-teal-700' : 'text-rose-700'
              }`}
            />
            <span className="font-medium">{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="font-semibold cursor-pointer hover:underline"
          >
            Fermer
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">
              Total praticiens enregistrés
            </p>
            <p className="text-xl font-bold text-slate-900 tabular-nums">
              {practitioners.length}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Docteurs actifs</p>
            <p className="text-xl font-bold text-emerald-700 tabular-nums">
              {activeCount}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
            <UserX className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">
              Docteurs désactivés
            </p>
            <p className="text-xl font-bold text-slate-600 tabular-nums">
              {inactiveCount}
            </p>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par nom, spécialité, service, téléphone, n° ordre..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-700"
          >
            <option value="ALL">Tous les services</option>
            {usedDepartments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs">
            {(
              [
                { id: 'ALL', label: `Tous (${practitioners.length})` },
                { id: 'ACTIVE', label: `Actifs (${activeCount})` },
                { id: 'INACTIVE', label: `Désactivés (${inactiveCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Doctors Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">Praticien</th>
                <th className="py-3 px-4">Spécialité & Service</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">N° Ordre</th>
                <th className="py-3 px-4">Statut</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredPractitioners.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 px-4 text-center text-slate-500"
                  >
                    Aucun docteur ne correspond à votre recherche.
                  </td>
                </tr>
              ) : (
                filteredPractitioners.map((prac) => {
                  const isActive = prac.active !== false;
                  const isConfirmingToggle = pendingToggleId === prac.id;
                  return (
                    <tr
                      key={prac.id}
                      className={`transition-colors ${
                        isActive
                          ? 'hover:bg-slate-50/70'
                          : 'bg-slate-50/60 text-slate-500'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-bold text-xs ${
                              isActive
                                ? 'bg-teal-50 text-teal-800 border border-teal-200'
                                : 'bg-slate-200 text-slate-500'
                            }`}
                          >
                            {prac.name
                              .replace(/^Dr\.?\s*/i, '')
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div>
                            <div
                              className={`font-semibold ${
                                isActive ? 'text-slate-900' : 'text-slate-500'
                              }`}
                            >
                              {prac.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {prac.role} ·{' '}
                              <span className="font-mono">{prac.id}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div
                          className={`font-medium ${
                            isActive ? 'text-slate-800' : 'text-slate-500'
                          }`}
                        >
                          {prac.specialty}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Service : {prac.department}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 space-y-0.5">
                        {prac.phone ? (
                          <div className="flex items-center gap-1.5 font-mono text-[11px]">
                            <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{prac.phone}</span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                        {prac.email && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[200px]">
                              {prac.email}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px]">
                        {prac.orderNumber || (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-300'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isActive ? 'bg-emerald-600' : 'bg-slate-400'
                            }`}
                          />
                          {isActive ? 'Actif' : 'Désactivé'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {isConfirmingToggle ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleConfirmToggleActive(prac)}
                              className={`px-2.5 py-1 text-[11px] font-semibold text-white rounded-md cursor-pointer ${
                                isActive
                                  ? 'bg-rose-600 hover:bg-rose-700'
                                  : 'bg-emerald-600 hover:bg-emerald-700'
                              }`}
                            >
                              {isActive
                                ? 'Confirmer désactivation'
                                : 'Confirmer réactivation'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingToggleId(null)}
                              className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(prac)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingToggleId(prac.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border rounded-md cursor-pointer ${
                                isActive
                                  ? 'text-rose-700 bg-rose-50 border-rose-200 hover:bg-rose-100'
                                  : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                              }`}
                            >
                              {isActive ? (
                                <>
                                  <UserX className="w-3.5 h-3.5" />
                                  Désactiver
                                </>
                              ) : (
                                <>
                                  <UserCheck className="w-3.5 h-3.5" />
                                  Réactiver
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Doctor Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                  <Stethoscope className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    {editingPractitioner
                      ? `Modifier le docteur (${editingPractitioner.id})`
                      : 'Ajouter un nouveau docteur'}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {editingPractitioner
                      ? 'Les modifications de nom sont répercutées sur les dossiers existants.'
                      : 'Le praticien sera immédiatement disponible dans les consultations, RDV, admissions et facturations.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nom complet du docteur *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Dr. Diallo Aminata"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Rôle / Titre *
                  </label>
                  <input
                    type="text"
                    required
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Ex: Médecin Spécialiste"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Spécialité *
                  </label>
                  <input
                    type="text"
                    required
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="Ex: Cardiologie"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Service / Département *
                  </label>
                  <input
                    type="text"
                    list="gcsante-doctor-departments"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Ex: Médecine Générale"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <datalist id="gcsante-doctor-departments">
                    {departments.map((d) => (
                      <option key={d} value={d} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    N° Ordre / Matricule
                  </label>
                  <input
                    type="text"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="Ex: ONM-CI-2340"
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Téléphone
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+225 07 00 00 00 00"
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email professionnel
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="dr.nom@gcsante-clinique.ci"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-slate-800 block">
                    Statut du docteur
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Un docteur désactivé n’apparaît plus dans les listes de nouvelles saisies.
                  </span>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  {active ? 'Actif' : 'Désactivé'}
                </label>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  {editingPractitioner
                    ? 'Enregistrer les modifications'
                    : 'Créer le docteur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {onAddHospitalService && onUpdateHospitalService && (
        <HospitalServicesModal
          open={showServicesModal}
          onClose={() => setShowServicesModal(false)}
          services={hospitalServices}
          practitioners={practitioners}
          onAddService={onAddHospitalService}
          onUpdateService={onUpdateHospitalService}
        />
      )}
    </div>
  );
};
