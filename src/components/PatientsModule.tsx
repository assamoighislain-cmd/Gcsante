import React, { useState } from 'react';
import {
  Activity,
  BedDouble,
  CalendarPlus,
  FilePlus2,
  HeartPulse,
  Phone,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { NavigationTab, Patient } from '../types/gcsante';
import {
  generatePatientBarcode,
  PRACTITIONERS,
} from '../data/initialData';

interface PatientsModuleProps {
  patients: Patient[];
  onAddPatient: (patient: Patient) => void;
  onUpdatePatient: (patient: Patient) => void;
  onNavigateWithPatient: (tab: NavigationTab, patientId: string) => void;
}

export const PatientsModule: React.FC<PatientsModuleProps> = ({
  patients,
  onAddPatient,
  onUpdatePatient,
  onNavigateWithPatient,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | Patient['status']>('ALL');
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    patients[0]?.id || ''
  );

  // Modal state for new patient
  const [showNewPatientModal, setShowNewPatientModal] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newBirthDate, setNewBirthDate] = useState('1990-05-15');
  const [newGender, setNewGender] = useState<'F' | 'M'>('F');
  const [newBloodGroup, setNewBloodGroup] = useState<Patient['bloodGroup']>('O+');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newEmergencyName, setNewEmergencyName] = useState('');
  const [newEmergencyPhone, setNewEmergencyPhone] = useState('');
  const [newInsurance, setNewInsurance] = useState('MCI Care Santé');
  const [newInsuranceNum, setNewInsuranceNum] = useState('');
  const [newCoverageRate, setNewCoverageRate] = useState<number>(80);
  const [newAllergies, setNewAllergies] = useState('');
  const [newChronic, setNewChronic] = useState('');

  // Clinical note form
  const [noteDoctor, setNoteDoctor] = useState(PRACTITIONERS[0].name);
  const [noteSummary, setNoteSummary] = useState('');

  // Vitals update form
  const [editingVitals, setEditingVitals] = useState(false);
  const [vBp, setVBp] = useState('120/80 mmHg');
  const [vHr, setVHr] = useState(74);
  const [vTemp, setVTemp] = useState(37.0);
  const [vSpo2, setVSpo2] = useState(98);
  const [vWeight, setVWeight] = useState(70);

  const filteredPatients = patients.filter((p) => {
    const matchesSearch =
      p.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.phone.includes(searchQuery) ||
      p.insuranceProvider.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const selectedPatient =
    patients.find((p) => p.id === selectedPatientId) || filteredPatients[0] || null;

  const handleOpenVitalsEditor = (p: Patient) => {
    setVBp(p.vitals.bp);
    setVHr(p.vitals.heartRate);
    setVTemp(p.vitals.temperature);
    setVSpo2(p.vitals.spo2);
    setVWeight(p.vitals.weight);
    setEditingVitals(true);
  };

  const handleSaveVitals = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    onUpdatePatient({
      ...selectedPatient,
      vitals: {
        bp: vBp,
        heartRate: Number(vHr),
        temperature: Number(vTemp),
        spo2: Number(vSpo2),
        weight: Number(vWeight),
        recordedAt: nowStr,
      },
    });
    setEditingVitals(false);
  };

  const handleAddClinicalNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !noteSummary.trim()) return;
    const prac = PRACTITIONERS.find((p) => p.name === noteDoctor) || PRACTITIONERS[0];
    const updated: Patient = {
      ...selectedPatient,
      lastVisit: '2026-11-03',
      clinicalNotes: [
        {
          date: '2026-11-03',
          doctor: prac.name,
          specialty: prac.specialty,
          summary: noteSummary.trim(),
        },
        ...selectedPatient.clinicalNotes,
      ],
    };
    onUpdatePatient(updated);
    setNoteSummary('');
  };

  const handleCreatePatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFullName.trim()) return;
    const nextNum = 101 + patients.length;
    const newId = `PAT-2026-0${nextNum}`;
    const created: Patient = {
      id: newId,
      barcode: generatePatientBarcode(newId),
      fullName: newFullName.trim(),
      birthDate: newBirthDate,
      gender: newGender,
      bloodGroup: newBloodGroup,
      phone: newPhone || '+225 07 00 00 00 00',
      email: newEmail || 'patient@exemple.ci',
      address: newAddress || 'Abidjan',
      emergencyContactName: newEmergencyName || 'Contact Familial',
      emergencyContactPhone: newEmergencyPhone || '+225 07 00 00 00 00',
      insuranceProvider: newInsurance || 'Sans assurance',
      insuranceNumber: newInsuranceNum || 'N/A',
      coverageRate: Number(newCoverageRate) || 0,
      allergies: newAllergies
        ? newAllergies.split(',').map((s) => s.trim()).filter(Boolean)
        : ['Aucune connue'],
      chronicConditions: newChronic
        ? newChronic.split(',').map((s) => s.trim()).filter(Boolean)
        : ['Aucune'],
      vitals: {
        bp: '120/78 mmHg',
        heartRate: 72,
        temperature: 36.8,
        spo2: 99,
        weight: 68.0,
        recordedAt: '2026-11-03 09:30',
      },
      lastVisit: '2026-11-03',
      status: 'Actif',
      clinicalNotes: [
        {
          date: '2026-11-03',
          doctor: 'Dr. Kouassi Marc-Antoine',
          specialty: 'Médecine Générale',
          summary: 'Ouverture du dossier médical informatisé GCsanté et bilan initial d’admission.',
        },
      ],
    };
    onAddPatient(created);
    setSelectedPatientId(created.id);
    setShowNewPatientModal(false);
    setNewFullName('');
    setNewPhone('');
    setNewEmail('');
    setNewAddress('');
    setNewAllergies('');
    setNewChronic('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dossiers Médicaux Patients
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Gestion centralisée des constantes vitales, antécédents, couvertures d’assurance et observations cliniques.
          </p>
        </div>

        <button
          onClick={() => setShowNewPatientModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Nouveau dossier patient
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par nom, ID (PAT-2026...), téléphone, assurance..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(['ALL', 'Actif', 'Hospitalisé', 'En consultation'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'ALL' ? `Tous (${patients.length})` : st}
            </button>
          ))}
        </div>
      </div>

      {/* Split Workspace: Patient Directory Table (Left 5 cols) + Active Medical Record (Right 7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Directory List */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Répertoire Patients ({filteredPatients.length})
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Tri : Dernière visite
            </span>
          </div>

          <div className="divide-y divide-slate-200 max-h-[640px] overflow-y-auto">
            {filteredPatients.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-xs text-slate-500">
                  Aucun dossier patient ne correspond à votre recherche.
                </p>
              </div>
            ) : (
              filteredPatients.map((p) => {
                const isSelected = selectedPatient?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPatientId(p.id);
                      setEditingVitals(false);
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {p.fullName}
                        </span>
                        <span className="text-xs text-slate-500 font-mono tabular-nums">
                          · {p.gender} · Grp {p.bloodGroup}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                        <span>{p.id}</span>
                        <span className="mx-1.5">·</span>
                        <span>{p.phone}</span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        <span>{p.insuranceProvider}</span>
                        <span className="mx-1.5">·</span>
                        <span className="font-mono tabular-nums">Couv. {p.coverageRate}%</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`text-xs font-medium ${
                          p.status === 'Hospitalisé'
                            ? 'text-amber-700'
                            : p.status === 'En consultation'
                            ? 'text-teal-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {p.status}
                      </span>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-1">
                        {p.lastVisit}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Detailed Medical Record Panel */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          {selectedPatient ? (
            <>
              {/* Patient Record Header & Fast Actions */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-teal-700">
                    <span>DOSSIER N° {selectedPatient.id}</span>
                    <span>·</span>
                    <span>Né(e) le {selectedPatient.birthDate}</span>
                    <span>·</span>
                    <span>Groupe sanguin {selectedPatient.bloodGroup}</span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mt-1">
                    {selectedPatient.fullName}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    {selectedPatient.address} · Tél :{' '}
                    <span className="font-mono tabular-nums">{selectedPatient.phone}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => onNavigateWithPatient('admissions', selectedPatient.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BedDouble className="w-3.5 h-3.5 text-teal-700" />
                    Admettre
                  </button>
                  <button
                    onClick={() => onNavigateWithPatient('appointments', selectedPatient.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-teal-700" />
                    Nouveau RDV
                  </button>
                  <button
                    onClick={() => onNavigateWithPatient('billing_cashier', selectedPatient.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    Facturer un acte
                  </button>
                </div>
              </div>

              {/* Vital Signs Strip */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <HeartPulse className="w-4 h-4 text-teal-700" />
                    <h3 className="text-xs font-semibold text-slate-900">
                      Constantes Vitales (Relevé du {selectedPatient.vitals.recordedAt})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      editingVitals
                        ? setEditingVitals(false)
                        : handleOpenVitalsEditor(selectedPatient)
                    }
                    className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                  >
                    {editingVitals ? 'Annuler' : 'Actualiser les constantes'}
                  </button>
                </div>

                {editingVitals ? (
                  <form
                    onSubmit={handleSaveVitals}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
                  >
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">
                          Tension Art.
                        </label>
                        <input
                          type="text"
                          value={vBp}
                          onChange={(e) => setVBp(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">
                          Pouls (bpm)
                        </label>
                        <input
                          type="number"
                          value={vHr}
                          onChange={(e) => setVHr(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">
                          Temp. (°C)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={vTemp}
                          onChange={(e) => setVTemp(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">
                          SpO2 (%)
                        </label>
                        <input
                          type="number"
                          value={vSpo2}
                          onChange={(e) => setVSpo2(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">
                          Poids (kg)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={vWeight}
                          onChange={(e) => setVWeight(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md cursor-pointer"
                      >
                        Enregistrer le relevé
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border border-slate-200 rounded-lg bg-slate-50/50">
                    <div className="p-3">
                      <span className="block text-[11px] text-slate-500">Pression Art.</span>
                      <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                        {selectedPatient.vitals.bp}
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="block text-[11px] text-slate-500">Fréq. Cardiaque</span>
                      <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                        {selectedPatient.vitals.heartRate} bpm
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="block text-[11px] text-slate-500">Température</span>
                      <span
                        className={`text-sm font-bold font-mono tabular-nums ${
                          selectedPatient.vitals.temperature >= 38.0
                            ? 'text-red-700'
                            : 'text-slate-900'
                        }`}
                      >
                        {selectedPatient.vitals.temperature.toFixed(1)} °C
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="block text-[11px] text-slate-500">Saturation O2</span>
                      <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                        {selectedPatient.vitals.spo2} %
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="block text-[11px] text-slate-500">Poids corporel</span>
                      <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                        {selectedPatient.vitals.weight} kg
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Clinical Profile & Coverage Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <ShieldCheck className="w-4 h-4 text-teal-700" />
                    Couverture Assurance & Tiers Payant
                  </div>
                  <p className="text-xs text-slate-700">
                    Organisme : <strong>{selectedPatient.insuranceProvider}</strong>
                  </p>
                  <p className="text-xs text-slate-600 font-mono tabular-nums">
                    Police N° {selectedPatient.insuranceNumber} · Prise en charge{' '}
                    <strong>{selectedPatient.coverageRate}%</strong>
                  </p>
                  <p className="text-xs text-slate-600 pt-1">
                    Contact d’urgence : {selectedPatient.emergencyContactName} (
                    <span className="font-mono">{selectedPatient.emergencyContactPhone}</span>)
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Activity className="w-4 h-4 text-amber-600" />
                    Allergies & Terrain Médical
                  </div>
                  <p className="text-xs text-slate-700">
                    Allergies signalées :{' '}
                    <strong className="text-red-700">
                      {selectedPatient.allergies.join(' · ')}
                    </strong>
                  </p>
                  <p className="text-xs text-slate-700">
                    Antécédents / Terrain :{' '}
                    <span className="font-medium text-slate-900">
                      {selectedPatient.chronicConditions.join(' · ')}
                    </span>
                  </p>
                </div>
              </div>

              {/* Clinical Notes & New Observation Form */}
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Historique des Consultations & Notes Cliniques
                </h3>

                <form
                  onSubmit={handleAddClinicalNote}
                  className="space-y-3 bg-slate-50 p-4 rounded-lg border border-slate-200"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-700">
                      Ajouter une observation médicale au dossier
                    </label>
                    <select
                      value={noteDoctor}
                      onChange={(e) => setNoteDoctor(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      {PRACTITIONERS.map((prac) => (
                        <option key={prac.id} value={prac.name}>
                          {prac.name} ({prac.specialty})
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={noteSummary}
                    onChange={(e) => setNoteSummary(e.target.value)}
                    placeholder="Saisir le compte-rendu de consultation, diagnostic ou conduite à tenir..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                      Consigner au dossier
                    </button>
                  </div>
                </form>

                <div className="divide-y divide-slate-200">
                  {selectedPatient.clinicalNotes.map((note, idx) => (
                    <div key={idx} className="py-3 space-y-1">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-semibold text-slate-800">
                          {note.doctor} · {note.specialty}
                        </span>
                        <span className="font-mono tabular-nums">{note.date}</span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{note.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Modal: Create New Patient */}
      {showNewPatientModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                Création d’un Nouveau Dossier Patient
              </h2>
              <button
                onClick={() => setShowNewPatientModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePatient} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nom et Prénoms du patient *
                  </label>
                  <input
                    type="text"
                    required
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    placeholder="Ex: Kouamé Aya Sandrine"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Naissance
                    </label>
                    <input
                      type="date"
                      value={newBirthDate}
                      onChange={(e) => setNewBirthDate(e.target.value)}
                      className="w-full px-2 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Sexe
                    </label>
                    <select
                      value={newGender}
                      onChange={(e) => setNewGender(e.target.value as 'F' | 'M')}
                      className="w-full px-2 py-2 text-xs border border-slate-300 rounded-lg"
                    >
                      <option value="F">Féminin</option>
                      <option value="M">Masculin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Groupe
                    </label>
                    <select
                      value={newBloodGroup}
                      onChange={(e) =>
                        setNewBloodGroup(e.target.value as Patient['bloodGroup'])
                      }
                      className="w-full px-2 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    >
                      {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Téléphone mobile
                  </label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+225 07 00 00 00 00"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Adresse de résidence
                  </label>
                  <input
                    type="text"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="Quartier, Commune, Ville"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assurance / Mutuelle
                  </label>
                  <input
                    type="text"
                    value={newInsurance}
                    onChange={(e) => setNewInsurance(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    N° Police / Matricule
                  </label>
                  <input
                    type="text"
                    value={newInsuranceNum}
                    onChange={(e) => setNewInsuranceNum(e.target.value)}
                    placeholder="Ex: MCI-99201"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Taux couverture (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={newCoverageRate}
                    onChange={(e) => setNewCoverageRate(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contact d’urgence (Nom & Lien)
                  </label>
                  <input
                    type="text"
                    value={newEmergencyName}
                    onChange={(e) => setNewEmergencyName(e.target.value)}
                    placeholder="Ex: Kouamé Paul (Conjoint)"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Téléphone d’urgence
                  </label>
                  <input
                    type="text"
                    value={newEmergencyPhone}
                    onChange={(e) => setNewEmergencyPhone(e.target.value)}
                    placeholder="+225 05 00 00 00 00"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Allergies connues (séparées par virgule)
                  </label>
                  <input
                    type="text"
                    value={newAllergies}
                    onChange={(e) => setNewAllergies(e.target.value)}
                    placeholder="Ex: Pénicilline, Aspirine"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Antécédents médicaux
                  </label>
                  <input
                    type="text"
                    value={newChronic}
                    onChange={(e) => setNewChronic(e.target.value)}
                    placeholder="Ex: HTA, Asthme"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewPatientModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Créer et ouvrir le dossier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
