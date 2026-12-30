import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  Globe,
  Receipt,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  Appointment,
  NavigationTab,
  Patient,
  Practitioner,
} from '../types/gcsante';
import { formatCFA } from '../data/initialData';

interface AppointmentsModuleProps {
  appointments: Appointment[];
  patients: Patient[];
  practitioners: Practitioner[];
  preselectedPatientId?: string | null;
  onClearPreselectedPatient?: () => void;
  onAddAppointment: (appointment: Appointment) => void;
  onUpdateAppointmentStatus: (id: string, status: Appointment['status']) => void;
  onNavigateWithPatient: (tab: NavigationTab, patientId: string) => void;
}

const TIME_SLOTS = [
  '08:30',
  '09:00',
  '09:30',
  '10:30',
  '11:15',
  '14:00',
  '15:00',
  '16:30',
];

export const AppointmentsModule: React.FC<AppointmentsModuleProps> = ({
  appointments,
  patients,
  practitioners,
  preselectedPatientId,
  onClearPreselectedPatient,
  onAddAppointment,
  onUpdateAppointmentStatus,
  onNavigateWithPatient,
}) => {
  const activePractitioners = useMemo(
    () => practitioners.filter((p) => p.active !== false),
    [practitioners]
  );
  const [doctorFilter, setDoctorFilter] = useState<string>('ALL');

  // Booking form state (initialized empty for a fresh entry)
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [patientSearchInput, setPatientSearchInput] = useState<string>('');
  const [patientDropdownOpen, setPatientDropdownOpen] = useState<boolean>(false);
  const [patientActiveIndex, setPatientActiveIndex] = useState<number>(0);
  const patientDropdownRef = useRef<HTMLDivElement>(null);
  const patientInputRef = useRef<HTMLInputElement>(null);

  const [selectedDoctorName, setSelectedDoctorName] = useState<string>('');
  const [date, setDate] = useState<string>('');
  const [time, setTime] = useState<string>('');
  const [channel, setChannel] =
    useState<Appointment['channel']>('Portail en ligne');
  const [isBillable, setIsBillable] = useState<boolean>(true);
  const [customFee, setCustomFee] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [bookingFeedback, setBookingFeedback] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const resetBookingForm = () => {
    setSelectedPatientId('');
    setPatientSearchInput('');
    setPatientDropdownOpen(false);
    setPatientActiveIndex(0);
    setSelectedDoctorName('');
    setDate('');
    setTime('');
    setChannel('Portail en ligne');
    setIsBillable(true);
    setCustomFee('');
    setReason('');
    setFormError(null);
  };

  useEffect(() => {
    if (preselectedPatientId) {
      const pat = patients.find((p) => p.id === preselectedPatientId);
      setSelectedPatientId(preselectedPatientId);
      setPatientSearchInput(pat ? `${pat.fullName} (${pat.id})` : '');
      setPatientDropdownOpen(false);
      if (onClearPreselectedPatient) {
        onClearPreselectedPatient();
      }
    }
  }, [preselectedPatientId, patients, onClearPreselectedPatient]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        patientDropdownRef.current &&
        !patientDropdownRef.current.contains(event.target as Node)
      ) {
        setPatientDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredPatients = useMemo(() => {
    const q = patientSearchInput.trim().toLowerCase();
    if (!q) return patients;
    const selectedPat = patients.find((p) => p.id === selectedPatientId);
    if (selectedPat && patientSearchInput === `${selectedPat.fullName} (${selectedPat.id})`) {
      return patients;
    }
    return patients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q)
    );
  }, [patients, patientSearchInput, selectedPatientId]);

  const selectedPatientObj = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) || null,
    [patients, selectedPatientId]
  );

  const handleSelectPatient = (p: Patient) => {
    setSelectedPatientId(p.id);
    setPatientSearchInput(`${p.fullName} (${p.id})`);
    setPatientDropdownOpen(false);
    setFormError(null);
  };

  const handlePatientInputKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (!patientDropdownOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      setPatientDropdownOpen(true);
      setPatientActiveIndex(0);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setPatientActiveIndex((prev) =>
        filteredPatients.length === 0 ? 0 : (prev + 1) % filteredPatients.length
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setPatientActiveIndex((prev) =>
        filteredPatients.length === 0
          ? 0
          : (prev - 1 + filteredPatients.length) % filteredPatients.length
      );
    } else if (e.key === 'Enter' && patientDropdownOpen) {
      e.preventDefault();
      const target = filteredPatients[patientActiveIndex];
      if (target) handleSelectPatient(target);
    } else if (e.key === 'Escape') {
      setPatientDropdownOpen(false);
    }
  };

  const filteredAppointments = appointments.filter(
    (app) => doctorFilter === 'ALL' || app.doctorName === doctorFilter
  );

  const selectedDoctorObj = useMemo(
    () =>
      selectedDoctorName
        ? activePractitioners.find((d) => d.name === selectedDoctorName) ||
          practitioners.find((d) => d.name === selectedDoctorName) ||
          null
        : null,
    [selectedDoctorName, activePractitioners, practitioners]
  );

  const defaultFee = selectedDoctorObj
    ? selectedDoctorObj.specialty === 'Médecine Générale'
      ? 10000
      : 15000
    : 0;

  const handleBookAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedPatientObj) {
      setFormError('Veuillez rechercher et sélectionner un patient.');
      patientInputRef.current?.focus();
      return;
    }
    if (!selectedDoctorObj) {
      setFormError('Veuillez sélectionner un praticien.');
      return;
    }
    if (!date) {
      setFormError('Veuillez choisir une date.');
      return;
    }
    if (!time) {
      setFormError('Veuillez choisir un créneau horaire.');
      return;
    }
    if (!reason.trim()) {
      setFormError('Veuillez saisir le motif de la consultation.');
      return;
    }

    const nextNum = 4414 + appointments.length;
    const parsedFee =
      customFee.trim() !== '' ? Math.max(0, Number(customFee) || 0) : defaultFee;
    const finalIsBillable = isBillable && parsedFee > 0;
    const finalFee = finalIsBillable ? parsedFee : 0;

    const newApp: Appointment = {
      id: `RDV-2026-${nextNum}`,
      patientId: selectedPatientObj.id,
      patientName: selectedPatientObj.fullName,
      patientPhone: selectedPatientObj.phone,
      doctorName: selectedDoctorObj.name,
      specialty: selectedDoctorObj.specialty,
      date,
      time,
      durationMinutes: 30,
      channel,
      reason: reason.trim(),
      status: 'Confirmé',
      fee: finalFee,
      isBillable: finalIsBillable,
    };

    onAddAppointment(newApp);
    const feedbackMsg = `Rendez-vous ${newApp.id} confirmé (${
      finalIsBillable ? formatCFA(finalFee) : 'Non payant'
    }) pour ${selectedPatientObj.fullName} le ${date} à ${time}.`;
    resetBookingForm();
    setBookingFeedback(feedbackMsg);
    setTimeout(() => setBookingFeedback(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Prise de Rendez-vous en Ligne & Planning Médical
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Réservation en ligne pour les patients, gestion de la salle d’attente et orientation vers les cabinets médicaux.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
            Filtrer par praticien :
          </label>
          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">Tous les praticiens ({appointments.length})</option>
            {practitioners.map((prac) => (
              <option key={prac.id} value={prac.name}>
                {prac.name} · {prac.specialty}
                {prac.active === false ? ' (Désactivé)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split: Online Booking Portal Form (Left 4 cols) + Live Consultation Schedule (Right 8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Online Appointment Booking Form */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="pb-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Portail de Prise de Rendez-vous
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                resetBookingForm();
                setBookingFeedback(null);
              }}
              title="Vider tous les champs pour une nouvelle saisie"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Vider
            </button>
          </div>

          {bookingFeedback && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{bookingFeedback}</span>
            </div>
          )}

          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              {formError}
            </div>
          )}

          <form onSubmit={handleBookAppointment} className="space-y-3.5">
            {/* Searchable Patient Combobox */}
            <div ref={patientDropdownRef} className="relative">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Patient concerné *
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={patientInputRef}
                  type="text"
                  value={patientSearchInput}
                  onFocus={() => {
                    setPatientDropdownOpen(true);
                    setPatientActiveIndex(0);
                  }}
                  onChange={(e) => {
                    setPatientSearchInput(e.target.value);
                    if (selectedPatientId) setSelectedPatientId('');
                    setPatientDropdownOpen(true);
                    setPatientActiveIndex(0);
                    setFormError(null);
                  }}
                  onKeyDown={handlePatientInputKeyDown}
                  placeholder="Rechercher par nom, N° dossier, tél..."
                  className="w-full min-w-0 pl-9 pr-14 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 truncate"
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                  {patientSearchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setPatientSearchInput('');
                        setSelectedPatientId('');
                        setPatientDropdownOpen(true);
                        setPatientActiveIndex(0);
                        patientInputRef.current?.focus();
                      }}
                      title="Effacer la recherche patient"
                      className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPatientDropdownOpen((open) => !open)}
                    title="Ouvrir la liste des patients"
                    className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        patientDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>

              {patientDropdownOpen && (
                <div className="absolute z-40 left-0 right-0 mt-1.5 bg-white border border-slate-300 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
                  {patients.length === 0 ? (
                    <div className="px-3.5 py-4 text-xs text-slate-500 text-center">
                      Aucun patient enregistré.
                    </div>
                  ) : filteredPatients.length === 0 ? (
                    <div className="px-3.5 py-4 text-xs text-slate-500 text-center">
                      Aucun patient trouvé pour « {patientSearchInput} ».
                    </div>
                  ) : (
                    filteredPatients.map((p, idx) => {
                      const isSelected = p.id === selectedPatientId;
                      const isHighlighted = idx === patientActiveIndex;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onMouseEnter={() => setPatientActiveIndex(idx)}
                          onClick={() => handleSelectPatient(p)}
                          className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                            isHighlighted
                              ? 'bg-teal-50 text-teal-950'
                              : isSelected
                              ? 'bg-slate-50 text-slate-900'
                              : 'hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold truncate">
                              {p.fullName}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              <span className="font-mono">{p.id}</span>
                              {p.phone ? ` · ${p.phone}` : ''}
                            </div>
                          </div>
                          {isSelected && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {selectedPatientObj && (
                <p className="mt-1 text-[11px] text-teal-800 font-medium">
                  Patient sélectionné : {selectedPatientObj.fullName}
                  {selectedPatientObj.phone ? ` · ${selectedPatientObj.phone}` : ''}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Praticien & Spécialité *
              </label>
              <select
                value={selectedDoctorName}
                onChange={(e) => {
                  setSelectedDoctorName(e.target.value);
                  setFormError(null);
                }}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">
                  {activePractitioners.length === 0
                    ? 'Aucun docteur actif'
                    : '— Sélectionner un praticien —'}
                </option>
                {activePractitioners.map((prac) => (
                  <option key={prac.id} value={prac.name}>
                    {prac.name} — {prac.specialty}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Date souhaitée *
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Créneau horaire *
                </label>
                <select
                  value={time}
                  onChange={(e) => {
                    setTime(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">— Choisir —</option>
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Canal de réservation
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {(['Portail en ligne', 'Accueil clinique', 'Téléphone'] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setChannel(ch)}
                    className={`py-1.5 px-2 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                      channel === ch
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Facturation du rendez-vous
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setIsBillable(true)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    isBillable
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Payant
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsBillable(false);
                    setCustomFee('');
                  }}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    !isBillable
                      ? 'bg-white text-teal-800 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Non payant (Gratuit)
                </button>
              </div>
              {isBillable ? (
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    {defaultFee > 0
                      ? `Montant (FCFA) — laisser vide pour ${formatCFA(defaultFee)}`
                      : 'Montant (FCFA)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={customFee}
                    onChange={(e) => setCustomFee(e.target.value)}
                    placeholder={defaultFee > 0 ? String(defaultFee) : '0'}
                    className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              ) : (
                <p className="text-[11px] text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-2.5 py-1.5">
                  Ce rendez-vous est gratuit et ne nécessite pas de passage en caisse.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Motif de la consultation *
              </label>
              <textarea
                rows={2}
                required
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setFormError(null);
                }}
                placeholder="Ex: Consultation prénatale, suivi tensionnel, fièvre..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
              Valider la prise de rendez-vous
            </button>
          </form>
        </div>

        {/* Consultation Schedule Table */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Agenda des Consultations & Salle d’Attente
              </h2>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {filteredAppointments.length} créneaux programmés
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Horaire & Réf.</th>
                  <th className="py-3 px-4">Patient & Canal</th>
                  <th className="py-3 px-4">Praticien & Motif</th>
                  <th className="py-3 px-4">Statut du flux</th>
                  <th className="py-3 px-4 text-right">Actions cliniques</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredAppointments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 px-4 text-center text-xs text-slate-500"
                    >
                      Aucun rendez-vous programmé pour le moment.
                    </td>
                  </tr>
                ) : (
                  filteredAppointments.map((app) => (
                    <tr
                      key={app.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-slate-900">{app.time}</div>
                        <div className="text-[11px] text-slate-500">
                          {app.date} · {app.id}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">
                          {app.patientName}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {app.patientPhone} · {app.channel}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">
                          {app.doctorName} ·{' '}
                          <span className="text-teal-700">{app.specialty}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {app.reason}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          value={app.status}
                          onChange={(e) =>
                            onUpdateAppointmentStatus(
                              app.id,
                              e.target.value as Appointment['status']
                            )
                          }
                          className={`px-2.5 py-1 text-xs font-medium border rounded-md cursor-pointer ${
                            app.status === 'En consultation'
                              ? 'border-teal-600 text-teal-800 bg-teal-50/60'
                              : app.status === "Salle d'attente"
                              ? 'border-amber-500 text-amber-800 bg-amber-50/60'
                              : app.status === 'Terminé'
                              ? 'border-emerald-600 text-emerald-800 bg-emerald-50/60'
                              : app.status === 'Annulé'
                              ? 'border-red-400 text-red-700 bg-red-50/60'
                              : 'border-slate-300 text-slate-700 bg-white'
                          }`}
                        >
                          <option value="Confirmé">Confirmé</option>
                          <option value="Salle d'attente">Salle d’attente</option>
                          <option value="En consultation">En consultation</option>
                          <option value="Terminé">Terminé</option>
                          <option value="Annulé">Annulé</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {app.isBillable === false || app.fee <= 0 ? (
                          <span className="inline-flex items-center px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-md">
                            Non payant (Gratuit)
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateWithPatient('billing_cashier', app.patientId)
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            Facturer ({formatCFA(app.fee)})
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
