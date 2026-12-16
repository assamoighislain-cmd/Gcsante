import React, { useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Pencil,
  Pill,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Wallet,
  Warehouse,
  X,
} from 'lucide-react';
import {
  ManagedUserAccount,
  OperationalUserRole,
  StorageLocation,
} from '../types/gcsante';

interface UsersManagementModuleProps {
  authToken: string;
  users: ManagedUserAccount[];
  loading: boolean;
  storageLocations: StorageLocation[];
  onUsersChanged: (updatedUsers: ManagedUserAccount[]) => void;
}

type CashierPole = 'bureau_entree' | 'pharmacie';

const ROLE_OPTIONS: {
  id: OperationalUserRole;
  label: string;
  shortDesc: string;
  serviceSummary: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'gerant',
    label: 'Gérant',
    shortDesc: 'Supervision globale (Tableau de bord, Bureau d’entrée, Pharmacie & Stocks)',
    serviceSummary: 'Supervision complète de tous les services opérationnels',
    icon: Briefcase,
  },
  {
    id: 'pharmacie',
    label: 'Pharmacie',
    shortDesc: 'Facturation médicaments & suivi du stock sur dépôts autorisés (sans Caisse)',
    serviceSummary: 'Pharmacie · Facturation (dépôts autorisés)',
    icon: Pill,
  },
  {
    id: 'pgp',
    label: 'PGP',
    shortDesc: 'Gérant du stock de la pharmacie (Réceptions, Mouvements dépôts, Inventaire, Clôture mensuelle & Catalogue)',
    serviceSummary: 'Pharmacie · Gérant du stock (tous dépôts)',
    icon: Warehouse,
  },
  {
    id: 'caissiere',
    label: 'Caissière',
    shortDesc: 'Encaissement & délivrance de reçus uniquement (sans Facturation)',
    serviceSummary: 'Service Caisse (Bureau d’entrée ou Pharmacie)',
    icon: Wallet,
  },
];

function getRoleLabel(role: OperationalUserRole): string {
  switch (role) {
    case 'gerant':
      return 'Gérant';
    case 'pharmacie':
      return 'Pharmacie';
    case 'pgp':
      return 'PGP';
    case 'caissiere':
      return 'Caissière';
  }
}

function getAssignmentLabel(user: ManagedUserAccount): string {
  switch (user.userRole) {
    case 'gerant':
      return 'Direction & Supervision globale';
    case 'pharmacie':
      return 'Pharmacie · Service Facturation';
    case 'pgp':
      return 'Pharmacie · Gérant du stock';
    case 'caissiere':
      return user.pole === 'pharmacie'
        ? 'Pharmacie · Service Caisse'
        : 'Bureau d’entrée · Service Caisse';
  }
}

export const UsersManagementModule: React.FC<UsersManagementModuleProps> = ({
  authToken,
  users,
  loading,
  storageLocations,
  onUsersChanged,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | OperationalUserRole>(
    'ALL'
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Create / Edit User Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUserAccount | null>(
    null
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [userRole, setUserRole] = useState<OperationalUserRole>('pgp');
  const [cashierPole, setCashierPole] = useState<CashierPole>('bureau_entree');
  const [counterLabel, setCounterLabel] = useState('');
  const [selectedLocationIds, setSelectedLocationIds] = useState<string[]>(
    storageLocations[0] ? [storageLocations[0].id] : []
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const openCreateModal = () => {
    setEditingUser(null);
    setFullName('');
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setUserRole('pgp');
    setCashierPole('bureau_entree');
    setCounterLabel('');
    setSelectedLocationIds(
      storageLocations[0] ? [storageLocations[0].id] : []
    );
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (user: ManagedUserAccount) => {
    setEditingUser(user);
    setFullName(user.fullName);
    setEmail(user.email);
    setPassword('');
    setShowPassword(false);
    setUserRole(user.userRole);
    setCashierPole(user.pole === 'pharmacie' ? 'pharmacie' : 'bureau_entree');
    setCounterLabel(user.counterLabel);
    setSelectedLocationIds(
      user.allowedStorageLocationIds.length > 0
        ? user.allowedStorageLocationIds
        : storageLocations[0]
        ? [storageLocations[0].id]
        : []
    );
    setFormError(null);
    setModalOpen(true);
  };

  const toggleLocation = (locId: string) => {
    setSelectedLocationIds((prev) => {
      if (prev.includes(locId)) {
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== locId);
      }
      return [...prev, locId];
    });
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setActionError(null);

    const needsLocations = userRole === 'pharmacie';
    if (needsLocations && selectedLocationIds.length === 0) {
      setFormError(
        'Sélectionnez au moins un lieu de stockage autorisé pour le rôle Pharmacie.'
      );
      return;
    }

    if (!editingUser && password.length < 8) {
      setFormError(
        'Le mot de passe initial doit contenir au moins 8 caractères.'
      );
      return;
    }
    if (editingUser && password.length > 0 && password.length < 8) {
      setFormError(
        'Le nouveau mot de passe doit contenir au moins 8 caractères.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (!editingUser) {
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim().toLowerCase(),
            password,
            userRole,
            pole: userRole === 'caissiere' ? cashierPole : undefined,
            counterLabel: counterLabel.trim(),
            allowedStorageLocationIds: needsLocations
              ? selectedLocationIds
              : [],
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setFormError(
            typeof data.error === 'string'
              ? data.error
              : 'Impossible de créer ce compte utilisateur.'
          );
          return;
        }
        onUsersChanged([data.user, ...users]);
        setModalOpen(false);
        setNotice(
          `Compte créé pour ${data.user.fullName} (${data.user.email}) — Rôle : ${getRoleLabel(
            data.user.userRole
          )} (${getAssignmentLabel(data.user)}).`
        );
      } else {
        const payload: Record<string, unknown> = {
          fullName: fullName.trim(),
          userRole,
          pole: userRole === 'caissiere' ? cashierPole : undefined,
          counterLabel: counterLabel.trim(),
          allowedStorageLocationIds: needsLocations ? selectedLocationIds : [],
        };
        if (password.length > 0) {
          payload.password = password;
        }

        const res = await fetch(`/api/users/${editingUser.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setFormError(
            typeof data.error === 'string'
              ? data.error
              : 'Impossible de mettre à jour ce compte utilisateur.'
          );
          return;
        }
        onUsersChanged(
          users.map((u) => (u.id === data.user.id ? data.user : u))
        );
        setModalOpen(false);
        setNotice(
          `Rôle et affectation mis à jour pour ${data.user.fullName} — ${getRoleLabel(
            data.user.userRole
          )} (${getAssignmentLabel(data.user)}).`
        );
      }
    } catch {
      setFormError('Erreur de communication avec le serveur.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (user: ManagedUserAccount) => {
    setActionError(null);
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ active: !user.active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(
          typeof data.error === 'string'
            ? data.error
            : 'Impossible de modifier le statut du compte.'
        );
        return;
      }
      onUsersChanged(users.map((u) => (u.id === data.user.id ? data.user : u)));
      setNotice(
        data.user.active
          ? `Le compte de ${data.user.fullName} a été réactivé.`
          : `Le compte de ${data.user.fullName} a été désactivé.`
      );
    } catch {
      setActionError('Erreur de communication avec le serveur.');
    }
  };

  const handleDeleteUser = async (user: ManagedUserAccount) => {
    setActionError(null);
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionError(
          typeof data.error === 'string'
            ? data.error
            : 'Impossible de supprimer ce compte utilisateur.'
        );
        return;
      }
      onUsersChanged(users.filter((u) => u.id !== user.id));
      setNotice(`Le compte utilisateur de ${user.fullName} a été supprimé.`);
    } catch {
      setActionError('Erreur de communication avec le serveur.');
    }
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'ALL' && u.userRole !== roleFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.counterLabel.toLowerCase().includes(q) ||
      getRoleLabel(u.userRole).toLowerCase().includes(q) ||
      u.id.toLowerCase().includes(q)
    );
  });

  const gerantCount = users.filter((u) => u.userRole === 'gerant').length;
  const pharmacieCount = users.filter((u) => u.userRole === 'pharmacie').length;
  const pgpCount = users.filter((u) => u.userRole === 'pgp').length;
  const caissiereCount = users.filter((u) => u.userRole === 'caissiere').length;

  const getLocationName = (locId: string) =>
    storageLocations.find((l) => l.id === locId)?.name || locId;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <span className="text-xs font-semibold text-teal-700">
            Administration · Gestion des Comptes & Rôles
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
            Utilisateurs, Rôles & Services
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Seul l’administrateur crée les comptes utilisateurs et attribue un
            rôle métier (Gérant, Pharmacie, PGP ou Caissière) ainsi que le
            service affecté.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Créer un compte utilisateur
        </button>
      </div>

      {notice && (
        <div className="px-4 py-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-4 text-xs text-teal-950">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="font-medium">{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-teal-800 hover:text-teal-950 font-semibold shrink-0 cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4 text-xs text-red-900"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
            <span className="font-medium">{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-red-800 hover:text-red-950 font-semibold shrink-0 cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      {/* KPI Summary Strip by Role */}
      <div className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <span className="text-xs text-slate-500 block">Total comptes</span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {users.length}
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs text-slate-500 block">Gérant</span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {gerantCount}
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs text-slate-500 block">Pharmacie</span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {pharmacieCount}
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs text-slate-500 block">PGP</span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {pgpCount}
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs text-slate-500 block">Caissière</span>
          <span className="text-xl font-bold font-mono tabular-nums text-teal-800 mt-1 block">
            {caissiereCount}
          </span>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher par nom, email, rôle ou poste..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setRoleFilter('ALL')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                roleFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tous ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('gerant')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                roleFilter === 'gerant'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gérant ({gerantCount})
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('pharmacie')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                roleFilter === 'pharmacie'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pharmacie ({pharmacieCount})
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('pgp')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                roleFilter === 'pgp'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              PGP ({pgpCount})
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('caissiere')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                roleFilter === 'caissiere'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Caissière ({caissiereCount})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-8 space-y-3">
            <div className="h-9 bg-slate-100 rounded animate-pulse" />
            <div className="h-9 bg-slate-100 rounded animate-pulse" />
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-10 h-10 rounded-lg bg-slate-100 text-teal-700 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="text-sm font-bold text-slate-900">
                Aucun compte utilisateur créé pour le moment
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                Créez les comptes de votre équipe selon les 4 rôles métier :
                Gérant, Pharmacie, PGP et Caissière.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Créer le premier compte utilisateur
            </button>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Aucun compte ne correspond à votre filtre.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Utilisateur & Identifiant</th>
                  <th className="py-3 px-4">Rôle</th>
                  <th className="py-3 px-4">Service affecté</th>
                  <th className="py-3 px-4">Lieux de stockage autorisés</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {u.fullName}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {u.email} · {u.id}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-semibold text-teal-800">
                        {getRoleLabel(u.userRole)}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {getAssignmentLabel(u)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {u.counterLabel}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {u.userRole === 'pharmacie' ? (
                        <div className="text-[11px] text-slate-700 max-w-xs">
                          <span className="font-semibold text-teal-800">
                            {u.allowedStorageLocationIds.length} dépôt(s) :
                          </span>{' '}
                          {u.allowedStorageLocationIds
                            .map(getLocationName)
                            .join(' · ')}
                        </div>
                      ) : u.userRole === 'gerant' || u.userRole === 'pgp' ? (
                        <span className="text-[11px] text-slate-600">
                          Tous les dépôts
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          u.active ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {u.active ? 'Actif' : 'Désactivé'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          title={
                            u.active
                              ? 'Désactiver ce compte'
                              : 'Réactiver ce compte'
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                        >
                          <Power className="w-3 h-3" />
                          {u.active ? 'Désactiver' : 'Activer'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          title="Supprimer ce compte"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editingUser
                    ? `Modifier le compte — ${editingUser.fullName}`
                    : 'Créer un compte utilisateur'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Définissez les identifiants de connexion et attribuez un rôle
                  (Gérant, Pharmacie, PGP ou Caissière).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveUser}
              className="p-6 overflow-y-auto space-y-4"
            >
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-900"
                >
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nom complet *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ex: Traoré Awa"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Adresse email de connexion *
                  </label>
                  <input
                    type="email"
                    required
                    disabled={Boolean(editingUser)}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="agent@gcsante.com"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {editingUser
                    ? 'Nouveau mot de passe (laisser vide pour conserver l’actuel)'
                    : 'Mot de passe de connexion * (8 caractères min.)'}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required={!editingUser}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      editingUser
                        ? 'Laisser vide pour ne pas modifier'
                        : 'Saisissez un mot de passe sécurisé'
                    }
                    className="w-full pl-3 pr-9 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Sélection du Rôle utilisateur */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Rôle de l’utilisateur *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ROLE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const selected = userRole === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setUserRole(opt.id)}
                        className={`flex items-start gap-2.5 p-3 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'border-teal-600 bg-teal-50/60 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-900 block">
                            {opt.label}
                          </span>
                          <span className="text-[11px] text-slate-500 leading-snug block mt-0.5">
                            {opt.shortDesc}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Caisse affectée si rôle = Caissière */}
              {userRole === 'caissiere' && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                  <div>
                    <span className="text-xs font-semibold text-slate-800 block">
                      Service Caisse affecté *
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Choisissez la caisse sur laquelle cette caissière encaisse
                      les factures (sans accès à la facturation).
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setCashierPole('bureau_entree')}
                      className={`flex items-center gap-2.5 p-3 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                        cashierPole === 'bureau_entree'
                          ? 'border-teal-600 bg-white text-slate-900 font-semibold'
                          : 'border-slate-200 bg-white/60 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <Building2 className="w-4 h-4 text-teal-700 shrink-0" />
                      <div>
                        <span className="block font-semibold text-slate-900">
                          Caisse Bureau d’entrée
                        </span>
                        <span className="text-[11px] text-slate-500 font-normal">
                          Encaissement actes médicaux
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCashierPole('pharmacie')}
                      className={`flex items-center gap-2.5 p-3 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                        cashierPole === 'pharmacie'
                          ? 'border-teal-600 bg-white text-slate-900 font-semibold'
                          : 'border-slate-200 bg-white/60 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <Pill className="w-4 h-4 text-teal-700 shrink-0" />
                      <div>
                        <span className="block font-semibold text-slate-900">
                          Caisse Pharmacie
                        </span>
                        <span className="text-[11px] text-slate-500 font-normal">
                          Encaissement médicaments
                        </span>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Lieux de stockage autorisés pour rôle Pharmacie */}
              {userRole === 'pharmacie' && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-semibold text-slate-800 block">
                        Lieu(x) de stockage autorisé(s) *
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Sélectionnez un ou plusieurs dépôts visibles par cet
                        utilisateur Pharmacie à la facturation.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedLocationIds(
                          storageLocations.map((l) => l.id)
                        )
                      }
                      className="text-[11px] font-semibold text-teal-700 hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Tout sélectionner
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {storageLocations.map((loc) => {
                      const checked = selectedLocationIds.includes(loc.id);
                      const isOnlyOneLeft =
                        checked && selectedLocationIds.length <= 1;
                      return (
                        <label
                          key={loc.id}
                          className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs ${
                            checked
                              ? 'border-teal-600 bg-white text-slate-900'
                              : 'border-slate-200 bg-white/60 text-slate-600'
                          } ${
                            isOnlyOneLeft
                              ? 'cursor-not-allowed opacity-90'
                              : 'cursor-pointer'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isOnlyOneLeft}
                            onChange={() => toggleLocation(loc.id)}
                            className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                          />
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900 block leading-snug">
                              {loc.name}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {loc.id} · {loc.type}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Intitulé du poste / guichet (optionnel)
                </label>
                <input
                  type="text"
                  value={counterLabel}
                  onChange={(e) => setCounterLabel(e.target.value)}
                  placeholder="Ex: PGP · Gérant du Stock Pharmacie"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {submitting
                    ? 'Enregistrement...'
                    : editingUser
                    ? 'Enregistrer les modifications'
                    : 'Créer le compte utilisateur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
