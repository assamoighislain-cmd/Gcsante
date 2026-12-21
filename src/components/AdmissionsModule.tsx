import React, { useEffect, useState } from 'react';
import {
  BedDouble,
  CheckCircle2,
  FileText,
  Plus,
  Printer,
  Search,
  X,
} from 'lucide-react';
import {
  Admission,
  DocumentHeaderConfig,
  Patient,
  Practitioner,
} from '../types/gcsante';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';

interface AdmissionsModuleProps {
  admissions: Admission[];
  patients: Patient[];
  practitioners: Practitioner[];
  documentHeaderConfig: DocumentHeaderConfig;
  preselectedPatientId?: string | null;
  onClearPreselectedPatient?: () => void;
  onAddAdmission: (admission: Admission) => void;
  onUpdateAdmissionStatus: (admissionId: string, status: Admission['status']) => void;
}

export const AdmissionsModule: React.FC<AdmissionsModuleProps> = ({
  admissions,
  patients,
  practitioners,
  documentHeaderConfig,
  preselectedPatientId,
  onClearPreselectedPatient,
  onAddAdmission,
  onUpdateAdmissionStatus,
}) => {
  const activePractitioners = practitioners.filter((p) => p.active !== false);
  const [selectedAdmissionId, setSelectedAdmissionId] = useState<string>(
    admissions[0]?.id || ''
  );
  const [statusFilter, setStatusFilter] = useState<'ALL' | Admission['status']>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewAdmissionModal, setShowNewAdmissionModal] = useState(false);

  // Form states for new admission
  const [patientId, setPatientId] = useState<string>(patients[0]?.id || '');
  const [admType, setAdmType] = useState<Admission['type']>('Hospitalisation');
  const [department, setDepartment] =
    useState<Admission['department']>('Médecine Générale');
  const [roomBed, setRoomBed] = useState('Pavillon A · Chambre 108 · Lit 1');
  const [attendingDoctor, setAttendingDoctor] = useState(
    () => activePractitioners[0]?.name || practitioners[0]?.name || ''
  );
  const [reason, setReason] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (preselectedPatientId) {
      setPatientId(preselectedPatientId);
      setShowNewAdmissionModal(true);
      if (onClearPreselectedPatient) {
        onClearPreselectedPatient();
      }
    }
  }, [preselectedPatientId, onClearPreselectedPatient]);

  const filteredAdmissions = admissions.filter((adm) => {
    const matchesSearch =
      adm.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      adm.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      adm.roomBed.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || adm.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const selectedAdmission =
    admissions.find((a) => a.id === selectedAdmissionId) ||
    filteredAdmissions[0] ||
    null;

  const handlePrintAdmissionSheet = () => {
    window.print();
  };

  const handleCreateAdmission = (e: React.FormEvent) => {
    e.preventDefault();
    const pat = patients.find((p) => p.id === patientId);
    if (!pat || !reason.trim()) return;

    const nextNum = 892 + admissions.length;
    const newAdm: Admission = {
      id: `ADM-2026-0${nextNum}`,
      patientId: pat.id,
      patientName: pat.fullName,
      patientBirthDate: pat.birthDate,
      patientGender: pat.gender,
      bloodGroup: pat.bloodGroup,
      admissionDate: '2026-11-03',
      admissionTime: new Date().toTimeString().slice(0, 5),
      type: admType,
      department,
      roomBed,
      attendingDoctor,
      reason: reason.trim(),
      diagnosis: diagnosis.trim() || 'Bilan diagnostique initial en cours',
      vitalsOnEntry: {
        bp: pat.vitals.bp,
        pulse: pat.vitals.heartRate,
        temp: pat.vitals.temperature,
        spo2: pat.vitals.spo2,
        weight: pat.vitals.weight,
      },
      insuranceInfo: `${pat.insuranceProvider} (Pol. ${pat.insuranceNumber} · ${pat.coverageRate}%)`,
      emergencyContact: `${pat.emergencyContactName} — ${pat.emergencyContactPhone}`,
      status: 'En cours',
      notes:
        notes.trim() ||
        'Surveillance clinique des constantes toutes les 6 heures. Bilan biologique d’entrée prescrit.',
    };

    onAddAdmission(newAdm);
    setSelectedAdmissionId(newAdm.id);
    setShowNewAdmissionModal(false);
    setReason('');
    setDiagnosis('');
    setNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Gestion des Admissions & Impression de Fiche
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Enregistrement des entrées en hospitalisation, affectation des lits et édition officielle de la fiche d’admission.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {selectedAdmission && (
            <button
              onClick={handlePrintAdmissionSheet}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-teal-700" />
              Imprimer la fiche d’admission
            </button>
          )}
          <button
            onClick={() => setShowNewAdmissionModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nouvelle admission
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par patient, N° ADM-2026..., pavillon ou lit..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(['ALL', 'En cours', 'Sortie validée'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'ALL' ? `Toutes (${admissions.length})` : st}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split View: Admissions List (4 cols) + Official Printable Admission Sheet (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Admissions List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Registre des Entrées ({filteredAdmissions.length})
            </span>
            <BedDouble className="w-4 h-4 text-slate-400" />
          </div>

          <div className="divide-y divide-slate-200 max-h-[680px] overflow-y-auto">
            {filteredAdmissions.map((adm) => {
              const isSelected = selectedAdmission?.id === adm.id;
              return (
                <button
                  key={adm.id}
                  type="button"
                  onClick={() => setSelectedAdmissionId(adm.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer space-y-1.5 ${
                    isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-semibold text-teal-800 tabular-nums">
                      {adm.id}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        adm.status === 'En cours' ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {adm.status}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{adm.patientName}</p>
                  <p className="text-xs text-slate-600">
                    {adm.type} · {adm.department}
                  </p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {adm.roomBed} · Entrée le {adm.admissionDate} à {adm.admissionTime}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Printable Official Admission Sheet Preview */}
        <div className="lg:col-span-8 space-y-4">
          {selectedAdmission ? (
            <>
              {/* Action bar above printable sheet */}
              <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <FileText className="w-4 h-4 text-teal-700" />
                  <span>
                    Aperçu officiel prêt pour impression A4 :{' '}
                    <strong className="text-slate-900 font-mono">
                      {selectedAdmission.id}
                    </strong>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {selectedAdmission.status === 'En cours' && (
                    <button
                      onClick={() =>
                        onUpdateAdmissionStatus(selectedAdmission.id, 'Sortie validée')
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Valider la sortie d’hospitalisation
                    </button>
                  )}
                  <button
                    onClick={handlePrintAdmissionSheet}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Imprimer la Fiche d’Admission
                  </button>
                </div>
              </div>

              {/* Official Printable Document Container (#printable-document) */}
              <div
                id="printable-document"
                className="bg-white border border-slate-300 rounded-xl p-8 space-y-6 text-slate-900"
              >
                {/* Official Configurable Clinic Letterhead */}
                <PrintableDocumentHeader
                  config={documentHeaderConfig}
                  serviceSubtitle={documentHeaderConfig.admissionHeaderNote}
                  documentTitle={`FICHE D’ADMISSION N° ${selectedAdmission.id}`}
                  documentDateLabel={`Date d’entrée : ${selectedAdmission.admissionDate} à ${selectedAdmission.admissionTime}`}
                  documentExtraLine={
                    <span>
                      Statut du séjour : <strong>{selectedAdmission.status}</strong>
                    </span>
                  }
                />

                {/* Section 1: Identification du Patient */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
                    1. Identification du Patient & Couverture Sociale
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1 text-xs">
                    <div>
                      <span className="block text-slate-500">Nom & Prénoms</span>
                      <span className="font-bold text-slate-900 text-sm">
                        {selectedAdmission.patientName}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">N° Dossier Patient</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {selectedAdmission.patientId}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Date de naissance / Sexe</span>
                      <span className="font-mono text-slate-900">
                        {selectedAdmission.patientBirthDate} ({selectedAdmission.patientGender})
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Groupe Sanguin / Rhésus</span>
                      <span className="font-mono font-bold text-slate-900">
                        {selectedAdmission.bloodGroup}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
                    <div>
                      <span className="block text-slate-500">Prise en charge / Assurance</span>
                      <span className="font-medium text-slate-900">
                        {selectedAdmission.insuranceInfo}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Personne à prévenir en cas d’urgence</span>
                      <span className="font-medium text-slate-900">
                        {selectedAdmission.emergencyContact}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Section 2: Affectation Hospitalière */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
                    2. Affectation Hospitalière & Praticien Référent
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1 text-xs">
                    <div>
                      <span className="block text-slate-500">Mode d’admission</span>
                      <span className="font-semibold text-slate-900">
                        {selectedAdmission.type}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Service / Unité de soins</span>
                      <span className="font-semibold text-slate-900">
                        {selectedAdmission.department}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Pavillon · Chambre · Lit</span>
                      <span className="font-mono font-bold text-teal-800">
                        {selectedAdmission.roomBed}
                      </span>
                    </div>
                  </div>
                  <div className="pt-1 text-xs">
                    <span className="text-slate-500">Médecin traitant responsable : </span>
                    <strong className="text-slate-900">
                      {selectedAdmission.attendingDoctor}
                    </strong>
                  </div>
                </div>

                {/* Section 3: Constantes Vitales à l'Entrée */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
                    3. Constantes Vitales relevées à l’admission
                  </h3>
                  <div className="grid grid-cols-5 border border-slate-300 rounded-lg divide-x divide-slate-300 text-xs font-mono tabular-nums">
                    <div className="p-2.5">
                      <span className="block text-[10px] font-sans text-slate-500">
                        Pression Artérielle
                      </span>
                      <span className="font-bold text-slate-900">
                        {selectedAdmission.vitalsOnEntry.bp}
                      </span>
                    </div>
                    <div className="p-2.5">
                      <span className="block text-[10px] font-sans text-slate-500">
                        Pouls
                      </span>
                      <span className="font-bold text-slate-900">
                        {selectedAdmission.vitalsOnEntry.pulse} bpm
                      </span>
                    </div>
                    <div className="p-2.5">
                      <span className="block text-[10px] font-sans text-slate-500">
                        Température
                      </span>
                      <span className="font-bold text-slate-900">
                        {selectedAdmission.vitalsOnEntry.temp.toFixed(1)} °C
                      </span>
                    </div>
                    <div className="p-2.5">
                      <span className="block text-[10px] font-sans text-slate-500">
                        SpO2
                      </span>
                      <span className="font-bold text-slate-900">
                        {selectedAdmission.vitalsOnEntry.spo2} %
                      </span>
                    </div>
                    <div className="p-2.5">
                      <span className="block text-[10px] font-sans text-slate-500">
                        Poids
                      </span>
                      <span className="font-bold text-slate-900">
                        {selectedAdmission.vitalsOnEntry.weight} kg
                      </span>
                    </div>
                  </div>
                </div>

                {/* Section 4: Motif d'admission & Protocole initial */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
                    4. Motif Clinique d’Admission & Conduite à Tenir
                  </h3>
                  <div className="text-xs space-y-2">
                    <div>
                      <span className="font-semibold text-slate-700">Motif d’admission : </span>
                      <span className="text-slate-900">{selectedAdmission.reason}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">
                        Hypothèse diagnostique / Diagnostic retenu :{' '}
                      </span>
                      <span className="text-slate-900 font-medium">
                        {selectedAdmission.diagnosis}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">
                        Consignes médicales & surveillance :{' '}
                      </span>
                      <p className="text-slate-800 mt-0.5 leading-relaxed">
                        {selectedAdmission.notes}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 5: Signatures & Cachets Officiels */}
                <div className="pt-6 border-t border-slate-300 grid grid-cols-3 gap-6 text-xs">
                  <div className="border border-slate-300 rounded-lg p-3 h-28 flex flex-col justify-between">
                    <span className="font-semibold text-slate-700">
                      Visa Bureau des Admissions
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Cachet & Signature
                    </span>
                  </div>
                  <div className="border border-slate-300 rounded-lg p-3 h-28 flex flex-col justify-between">
                    <span className="font-semibold text-slate-700">
                      Médecin Référent ({selectedAdmission.attendingDoctor})
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Cachet & Signature
                    </span>
                  </div>
                  <div className="border border-slate-300 rounded-lg p-3 h-28 flex flex-col justify-between">
                    <span className="font-semibold text-slate-700">
                      Le Patient ou Accompagnant
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Lu et approuvé · Signature
                    </span>
                  </div>
                </div>

                {documentHeaderConfig.footerLegalNote && (
                  <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500">
                    {documentHeaderConfig.footerLegalNote}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Modal: New Admission */}
      {showNewAdmissionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                Enregistrer une Nouvelle Admission
              </h2>
              <button
                onClick={() => setShowNewAdmissionModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAdmission} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Patient à admettre *
                </label>
                <select
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.id} · Grp {p.bloodGroup} · {p.insuranceProvider})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Type d’admission
                  </label>
                  <select
                    value={admType}
                    onChange={(e) => setAdmType(e.target.value as Admission['type'])}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  >
                    <option value="Hospitalisation">Hospitalisation complète</option>
                    <option value="Urgence">Admission d’Urgence</option>
                    <option value="Observation">Mise en Observation (24h)</option>
                    <option value="Ambulatoire">Hôpital de Jour / Ambulatoire</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Unité / Service médical
                  </label>
                  <select
                    value={department}
                    onChange={(e) =>
                      setDepartment(e.target.value as Admission['department'])
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  >
                    <option value="Médecine Générale">Médecine Générale</option>
                    <option value="Pédiatrie">Pédiatrie</option>
                    <option value="Gynécologie-Obstétrique">Gynécologie-Obstétrique</option>
                    <option value="Cardiologie">Cardiologie</option>
                    <option value="Chirurgie">Chirurgie</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pavillon · Chambre · Lit attribué
                  </label>
                  <input
                    type="text"
                    required
                    value={roomBed}
                    onChange={(e) => setRoomBed(e.target.value)}
                    placeholder="Ex: Pavillon B · Ch. 205 · Lit 2"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Médecin référent
                  </label>
                  <select
                    value={
                      activePractitioners.some(
                        (p) => p.name === attendingDoctor
                      )
                        ? attendingDoctor
                        : activePractitioners[0]?.name || ''
                    }
                    onChange={(e) => setAttendingDoctor(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  >
                    {activePractitioners.length === 0 ? (
                      <option value="">Aucun docteur actif</option>
                    ) : (
                      activePractitioners.map((prac) => (
                        <option key={prac.id} value={prac.name}>
                          {prac.name} ({prac.specialty})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Motif clinique d’admission *
                </label>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ex: Syndrome fébrile aigu + déshydratation..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Diagnostic initial retenu
                </label>
                <input
                  type="text"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Ex: Paludisme grave / Pneumopathie..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Protocole de soins & consignes de surveillance
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Voie veineuse, perfusions, rythme de surveillance..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewAdmissionModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Valider l’admission & générer la fiche
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
