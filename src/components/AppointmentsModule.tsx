import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Globe,
  Receipt,
  UserCheck,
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
  const activePractitioners = practitioners.filter((p) => p.active !== false);
  const [doctorFilter, setDoctorFilter] = useState<string>('ALL');

  // Booking form state
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    patients[0]?.id || ''
  );
  const [selectedDoctorName, setSelectedDoctorName] = useState<string>(
    () => activePractitioners[0]?.name || practitioners[0]?.name || ''
  );
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('14:00');
  const [channel, setChannel] = useState<Appointment['channel']>('Portail en ligne');
  const [isBillable, setIsBillable] = useState<boolean>(true);
  const [customFee, setCustomFee] = useState<string>('');
  const [reason, setReason] = useState('');
  const [bookingFeedback, setBookingFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedPatientId) {
      setSelectedPatientId(preselectedPatientId);
      if (onClearPreselectedPatient) {
        onClearPreselectedPatient();
      }
    }
  }, [preselectedPatientId, onClearPreselectedPatient]);

  const filteredAppointments = appointments.filter(
    (app) => doctorFilter === 'ALL' || app.doctorName === doctorFilter
  );

  const selectedDoctorObj =
    activePractitioners.find((d) => d.name === selectedDoctorName) ||
    activePractitioners[0] ||
    practitioners.find((d) => d.name === selectedDoctorName) ||
    practitioners[0];

  const defaultFee = selectedDoctorObj
    ? selectedDoctorObj.specialty === 'Médecine Générale'
      ? 10000
      : 15000
    : 0;

  const handleBookAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    const pat = patients.find((p) => p.id === selectedPatientId) || patients[0];
    const doc = selectedDoctorObj;
    if (!pat || !doc || !reason.trim()) return;

    const nextNum = 4414 + appointments.length;
    const parsedFee =
      customFee.trim() !== '' ? Math.max(0, Number(customFee) || 0) : defaultFee;
    const finalIsBillable = isBillable && parsedFee > 0;
    const finalFee = finalIsBillable ? parsedFee : 0;

    const newApp: Appointment = {
      id: `RDV-2026-${nextNum}`,
      patientId: pat.id,
      patientName: pat.fullName,
      patientPhone: pat.phone,
      doctorName: doc.name,
      specialty: doc.specialty,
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
    setReason('');
    setCustomFee('');
    setIsBillable(true);
    setBookingFeedback(
      `Rendez-vous ${newApp.id} confirmé (${
        finalIsBillable ? formatCFA(finalFee) : 'Non payant'
      }) pour ${pat.fullName} le ${date} à ${time}.`
    );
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
          <div className="pb-3 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Portail de Prise de Rendez-vous
              </h2>
            </div>
            <span className="text-xs text-slate-500">Synchronisé</span>
          </div>

          {bookingFeedback && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{bookingFeedback}</span>
            </div>
          )}

          <form onSubmit={handleBookAppointment} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Patient concerné *
              </label>
              <select
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              >
                {patients.length === 0 ? (
                  <option value="">Aucun patient enregistré</option>
                ) : (
                  patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.id} · {p.phone})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Praticien & Spécialité *
              </label>
              <select
                value={
                  activePractitioners.some((p) => p.name === selectedDoctorName)
                    ? selectedDoctorName
                    : activePractitioners[0]?.name || ''
                }
                onChange={(e) => setSelectedDoctorName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              >
                {activePractitioners.length === 0 ? (
                  <option value="">Aucun docteur actif</option>
                ) : (
                  activePractitioners.map((prac) => (
                    <option key={prac.id} value={prac.name}>
                      {prac.name} — {prac.specialty}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Date souhaitée
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Créneau horaire
                </label>
                <select
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                >
                  {['08:30', '09:00', '09:30', '10:30', '11:15', '14:00', '15:00', '16:30'].map(
                    (slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    )
                  )}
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
                    Montant (FCFA) — laisser vide pour {formatCFA(defaultFee)}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={customFee}
                    onChange={(e) => setCustomFee(e.target.value)}
                    placeholder={String(defaultFee)}
                    className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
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
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ex: Consultation prénatale, suivi tensionnel, fièvre..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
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
                    <tr key={app.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-slate-900">{app.time}</div>
                        <div className="text-[11px] text-slate-500">
                          {app.date} · {app.id}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{app.patientName}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {app.patientPhone} · {app.channel}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">
                          {app.doctorName} · <span className="text-teal-700">{app.specialty}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">{app.reason}</div>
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
                              : app.status === 'Salle d\'attente'
                              ? 'border-amber-500 text-amber-800 bg-amber-50/60'
                              : app.status === 'Terminé'
                              ? 'border-emerald-600 text-emerald-800 bg-emerald-50/60'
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
