import React, { useState } from 'react';
import {
  Lock,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  Patient,
  Practitioner,
  PractitionerThread,
  SecureMessage,
} from '../types/gcsante';

interface MessagingModuleProps {
  threads: PractitionerThread[];
  patients: Patient[];
  practitioners: Practitioner[];
  onSendMessage: (threadId: string, message: SecureMessage) => void;
  onCreateThread: (thread: PractitionerThread) => void;
}

export const MessagingModule: React.FC<MessagingModuleProps> = ({
  threads,
  patients,
  practitioners,
  onSendMessage,
  onCreateThread,
}) => {
  const activePractitioners = practitioners.filter((p) => p.active !== false);
  const [selectedThreadId, setSelectedThreadId] = useState<string>(
    threads[0]?.id || ''
  );
  const [activeSenderName, setActiveSenderName] = useState<string>(
    () => activePractitioners[0]?.name || practitioners[0]?.name || ''
  );
  const [linkedPatientId, setLinkedPatientId] = useState<string>('');
  const [priority, setPriority] =
    useState<SecureMessage['priority']>('Normale');
  const [messageText, setMessageText] = useState<string>('');

  // Modal state for new thread
  const [showNewThreadModal, setShowNewThreadModal] = useState(false);
  const [newThreadTitle, setNewThreadTitle] = useState('');
  const [newThreadDept, setNewThreadDept] = useState('Concertation Pluridisciplinaire');
  const [initialMessageText, setInitialMessageText] = useState('');

  const activeThread =
    threads.find((t) => t.id === selectedThreadId) || threads[0] || null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !messageText.trim()) return;

    const prac =
      activePractitioners.find((p) => p.name === activeSenderName) ||
      activePractitioners[0] ||
      practitioners[0];
    if (!prac) return;
    const pat = patients.find((p) => p.id === linkedPatientId);
    const nowTime = new Date().toTimeString().slice(0, 5);

    const newMsg: SecureMessage = {
      id: `MSG-${Date.now()}`,
      senderId: prac.id,
      senderName: prac.name,
      senderRole: prac.role,
      timestamp: nowTime,
      content: messageText.trim(),
      linkedPatientId: pat?.id,
      linkedPatientName: pat?.fullName,
      priority,
    };

    onSendMessage(activeThread.id, newMsg);
    setMessageText('');
  };

  const handleCreateNewThread = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newThreadTitle.trim() || !initialMessageText.trim()) return;

    const prac =
      activePractitioners.find((p) => p.name === activeSenderName) ||
      activePractitioners[0] ||
      practitioners[0];
    if (!prac) return;
    const nowTime = new Date().toTimeString().slice(0, 5);

    const created: PractitionerThread = {
      id: `THR-0${threads.length + 1}`,
      title: newThreadTitle.trim(),
      departmentTag: newThreadDept,
      participants: activePractitioners.map((p) => p.name),
      unreadCount: 0,
      messages: [
        {
          id: `MSG-${Date.now()}`,
          senderId: prac.id,
          senderName: prac.name,
          senderRole: prac.role,
          timestamp: nowTime,
          content: initialMessageText.trim(),
          priority: 'Avis spécialisé',
        },
      ],
    };

    onCreateThread(created);
    setSelectedThreadId(created.id);
    setShowNewThreadModal(false);
    setNewThreadTitle('');
    setInitialMessageText('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Messagerie Clinique Sécurisée des Praticiens
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Canal interne chiffré pour la transmission d’avis spécialisés, alertes d’hospitalisation et coordination médico-pharmaceutique.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 whitespace-nowrap">Praticien actif :</span>
            <select
              value={
                activePractitioners.some((p) => p.name === activeSenderName)
                  ? activeSenderName
                  : activePractitioners[0]?.name || ''
              }
              onChange={(e) => setActiveSenderName(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg"
            >
              {activePractitioners.length === 0 ? (
                <option value="">Aucun praticien actif</option>
              ) : (
                activePractitioners.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name} ({p.specialty})
                  </option>
                ))
              )}
            </select>
          </div>

          <button
            onClick={() => setShowNewThreadModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquarePlus className="w-4 h-4" />
            Nouveau fil médical
          </button>
        </div>
      </div>

      {/* Main Split: Threads List (4 cols) + Active Encrypted Conversation (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Threads List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-teal-700" />
                <span className="text-xs font-semibold text-slate-800">
                  Canaux Praticiens ({threads.length})
                </span>
              </div>
              <span className="text-[11px] text-slate-500">HDS Conforme</span>
            </div>

            <div className="divide-y divide-slate-200">
              {threads.map((thr) => {
                const isSelected = activeThread?.id === thr.id;
                const lastMsg = thr.messages[thr.messages.length - 1];
                return (
                  <button
                    key={thr.id}
                    type="button"
                    onClick={() => setSelectedThreadId(thr.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer space-y-1.5 ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-teal-800">
                        {thr.departmentTag}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {lastMsg?.timestamp}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-900">{thr.title}</p>
                    {lastMsg && (
                      <p className="text-xs text-slate-600 line-clamp-2">
                        <strong className="text-slate-800">{lastMsg.senderName} :</strong>{' '}
                        {lastMsg.content}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 border-t border-slate-200 bg-slate-50/60 text-[11px] text-slate-500 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
            <span>
              Échanges réservés au corps médical et pharmaceutique habilité du centre GCsanté.
            </span>
          </div>
        </div>

        {/* Active Conversation Panel */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col justify-between min-h-[540px]">
          {activeThread ? (
            <>
              {/* Thread Header */}
              <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-teal-700">
                    {activeThread.departmentTag}
                  </span>
                  <h2 className="text-base font-bold text-slate-900">
                    {activeThread.title}
                  </h2>
                </div>
                <div className="text-xs text-slate-500">
                  Participants : {activeThread.participants.length} praticiens
                </div>
              </div>

              {/* Messages Stream */}
              <div className="p-6 space-y-4 flex-1 overflow-y-auto max-h-[380px]">
                {activeThread.messages.map((msg) => {
                  const isOwn = msg.senderName === activeSenderName;
                  return (
                    <div
                      key={msg.id}
                      className={`p-4 rounded-xl border ${
                        isOwn
                          ? 'bg-teal-50/50 border-teal-200 ml-6'
                          : 'bg-slate-50 border-slate-200 mr-6'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2 border-b border-slate-200/80">
                        <div>
                          <span className="font-bold text-slate-900">
                            {msg.senderName}
                          </span>
                          <span className="text-slate-500"> · {msg.senderRole}</span>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          <span
                            className={`font-sans font-semibold ${
                              msg.priority === 'Urgence clinique'
                                ? 'text-red-700'
                                : msg.priority === 'Avis spécialisé'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                            }`}
                          >
                            Priorité : {msg.priority}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500">{msg.timestamp}</span>
                        </div>
                      </div>

                      {msg.linkedPatientId && (
                        <div className="mt-2 text-xs text-teal-800 font-mono">
                          Dossier rattaché : {msg.linkedPatientName} ({msg.linkedPatientId})
                        </div>
                      )}

                      <p className="mt-2 text-xs text-slate-800 leading-relaxed">
                        {msg.content}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="p-4 border-t border-slate-200 bg-slate-50/60 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Rattacher un dossier patient (optionnel)
                    </label>
                    <select
                      value={linkedPatientId}
                      onChange={(e) => setLinkedPatientId(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      <option value="">— Aucun dossier rattaché —</option>
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.fullName} ({p.id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Niveau de priorité médicale
                    </label>
                    <select
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as SecureMessage['priority'])
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      <option value="Normale">Normale (Coordination)</option>
                      <option value="Avis spécialisé">Avis spécialisé confraternel</option>
                      <option value="Urgence clinique">Urgence clinique immédiate</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder={`Écrire un message clinique en tant que ${activeSenderName}...`}
                    className="flex-1 px-3.5 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Transmettre
                  </button>
                </div>
              </form>
            </>
          ) : null}
        </div>
      </div>

      {/* Modal: New Thread */}
      {showNewThreadModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">
                Ouvrir un Fil de Concertation Médicale
              </h2>
              <button
                onClick={() => setShowNewThreadModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewThread} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Objet du fil clinique *
                </label>
                <input
                  type="text"
                  required
                  value={newThreadTitle}
                  onChange={(e) => setNewThreadTitle(e.target.value)}
                  placeholder="Ex: Protocole post-opératoire Pavillon B"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Service concerné
                </label>
                <input
                  type="text"
                  value={newThreadDept}
                  onChange={(e) => setNewThreadDept(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Premier message clinique *
                </label>
                <textarea
                  rows={3}
                  required
                  value={initialMessageText}
                  onChange={(e) => setInitialMessageText(e.target.value)}
                  placeholder="Saisissez votre note pour les confrères..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewThreadModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  Créer le canal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
