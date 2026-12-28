import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Clock,
  Lock,
  LockOpen,
  Printer,
  History,
  X,
} from 'lucide-react';
import {
  ActiveUserProfile,
  CashierSession,
  CashierSessionPole,
  DocumentHeaderConfig,
} from '../types/gcsante';
import { formatCFA } from '../data/initialData';
import { resolveDocumentLayout } from '../utils/documentLayoutEngine';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';

export interface SessionLinkedReceipt {
  id: string;
  cashierId?: string;
  cashierSessionId?: string;
  cashierName: string;
  paymentMethod: 'Espèces' | 'Carte Bancaire' | 'Mobile Money' | 'Virement / Chèque';
  amountDue: number;
  paidAt: string;
  isCancelled?: boolean;
}

interface CashierSessionPanelProps {
  pole: CashierSessionPole;
  poleLabel: string;
  activeUser: ActiveUserProfile;
  sessions: CashierSession[];
  receipts: SessionLinkedReceipt[];
  documentHeaderConfig: DocumentHeaderConfig;
  onOpenSession: (session: CashierSession) => void;
  onCloseSession: (
    sessionId: string,
    closingData: {
      closedAt: string;
      closedBy: string;
      closingNote?: string;
      receiptsCount: number;
      totalCollected: number;
      totalCash: number;
      totalMobileMoney: number;
      totalCard: number;
      totalBankOrCheck: number;
      expectedCashInDrawer: number;
      countedCashInDrawer: number;
      cashVariance: number;
    }
  ) => void;
}

function computeSessionTotals(
  session: CashierSession,
  allReceipts: SessionLinkedReceipt[]
) {
  const linked = allReceipts.filter(
    (r) => r.cashierSessionId === session.id && !r.isCancelled
  );
  let totalCash = 0;
  let totalMobileMoney = 0;
  let totalCard = 0;
  let totalBankOrCheck = 0;

  for (const r of linked) {
    const amt = Number(r.amountDue) || 0;
    if (r.paymentMethod === 'Espèces') totalCash += amt;
    else if (r.paymentMethod === 'Mobile Money') totalMobileMoney += amt;
    else if (r.paymentMethod === 'Carte Bancaire') totalCard += amt;
    else totalBankOrCheck += amt;
  }

  const totalCollected =
    totalCash + totalMobileMoney + totalCard + totalBankOrCheck;
  const expectedCashInDrawer = (Number(session.openingFloat) || 0) + totalCash;

  return {
    receiptsCount: linked.length,
    totalCollected,
    totalCash,
    totalMobileMoney,
    totalCard,
    totalBankOrCheck,
    expectedCashInDrawer,
  };
}

export const CashierSessionPanel: React.FC<CashierSessionPanelProps> = ({
  pole,
  poleLabel,
  activeUser,
  sessions,
  receipts,
  documentHeaderConfig,
  onOpenSession,
  onCloseSession,
}) => {
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [openingFloatInput, setOpeningFloatInput] = useState<string>('0');
  const [openingNoteInput, setOpeningNoteInput] = useState<string>('');

  const [showCloseModal, setShowCloseModal] = useState(false);
  const [countedCashInput, setCountedCashInput] = useState<string>('0');
  const [closingNoteInput, setClosingNoteInput] = useState<string>('');

  const [showHistory, setShowHistory] = useState(false);
  const [previewSession, setPreviewSession] = useState<CashierSession | null>(
    null
  );
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const poleSessions = useMemo(
    () => sessions.filter((s) => s.pole === pole),
    [sessions, pole]
  );

  const myOpenSession = useMemo(
    () =>
      poleSessions.find(
        (s) => s.cashierId === activeUser.id && s.status === 'Ouverte'
      ) || null,
    [poleSessions, activeUser.id]
  );

  const canViewAllCashiers =
    activeUser.userRole === 'admin' || activeUser.userRole === 'gerant';

  const visibleHistorySessions = useMemo(() => {
    const list = canViewAllCashiers
      ? poleSessions
      : poleSessions.filter((s) => s.cashierId === activeUser.id);
    return [...list].sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  }, [poleSessions, canViewAllCashiers, activeUser.id]);

  const activeTotals = useMemo(() => {
    if (!myOpenSession) return null;
    return computeSessionTotals(myOpenSession, receipts);
  }, [myOpenSession, receipts]);

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const openingFloat = Math.max(0, Math.round(Number(openingFloatInput) || 0));
    const now = new Date();
    const nowStr = now.toISOString().slice(0, 16).replace('T', ' ');
    const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = pole === 'pharmacie' ? 'CS-PH' : 'CS-BE';
    const seq = String(poleSessions.length + 1).padStart(3, '0');
    const newSession: CashierSession = {
      id: `${prefix}-${dateStamp}-${seq}`,
      pole,
      cashierId: activeUser.id,
      cashierName: activeUser.fullName,
      counterLabel: activeUser.counterLabel,
      status: 'Ouverte',
      openedAt: nowStr,
      openingFloat,
      openingNote: openingNoteInput.trim() || undefined,
      receiptsCount: 0,
      totalCollected: 0,
      totalCash: 0,
      totalMobileMoney: 0,
      totalCard: 0,
      totalBankOrCheck: 0,
      expectedCashInDrawer: openingFloat,
    };

    onOpenSession(newSession);
    setShowOpenModal(false);
    setOpeningFloatInput('0');
    setOpeningNoteInput('');
    setSessionNotice(
      `Session de caisse ${newSession.id} ouverte par ${activeUser.fullName} (fond initial : ${formatCFA(
        openingFloat
      )}).`
    );
  };

  const handleOpenCloseModal = () => {
    if (!myOpenSession || !activeTotals) return;
    setCountedCashInput(String(activeTotals.expectedCashInDrawer));
    setClosingNoteInput('');
    setShowCloseModal(true);
  };

  const handleCloseConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!myOpenSession || !activeTotals) return;
    const countedCash = Math.max(0, Math.round(Number(countedCashInput) || 0));
    const variance = countedCash - activeTotals.expectedCashInDrawer;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');

    const closedSnapshot: CashierSession = {
      ...myOpenSession,
      status: 'Clôturée',
      closedAt: nowStr,
      closedBy: `${activeUser.fullName} (${activeUser.roleLabel})`,
      closingNote: closingNoteInput.trim() || undefined,
      ...activeTotals,
      countedCashInDrawer: countedCash,
      cashVariance: variance,
    };

    onCloseSession(myOpenSession.id, {
      closedAt: nowStr,
      closedBy: closedSnapshot.closedBy!,
      closingNote: closedSnapshot.closingNote,
      ...activeTotals,
      countedCashInDrawer: countedCash,
      cashVariance: variance,
    });

    setShowCloseModal(false);
    setPreviewSession(closedSnapshot);
    setSessionNotice(
      `Session de caisse ${myOpenSession.id} clôturée — Total encaissé : ${formatCFA(
        activeTotals.totalCollected
      )} (${activeTotals.receiptsCount} reçu(s)).`
    );
  };

  const countedNumeric = Math.max(0, Math.round(Number(countedCashInput) || 0));
  const liveVariance = activeTotals
    ? countedNumeric - activeTotals.expectedCashInDrawer
    : 0;

  const handlePrintZReport = () => {
    document.body.classList.add('printing-z-report');
    const cleanup = () => {
      document.body.classList.remove('printing-z-report');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1000);
  };

  return (
    <div className="space-y-3">
      {sessionNotice && (
        <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-3 text-xs text-teal-950 no-print">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="font-medium">{sessionNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSessionNotice(null)}
            className="text-teal-800 hover:text-teal-950 font-semibold shrink-0 cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Main Session Status Bar */}
      <div
        className={`rounded-xl border p-4 transition-colors no-print ${
          myOpenSession
            ? 'bg-emerald-50/60 border-emerald-200'
            : 'bg-amber-50/80 border-amber-300'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                myOpenSession
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {myOpenSession ? (
                <LockOpen className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-xs font-bold ${
                    myOpenSession ? 'text-emerald-900' : 'text-amber-950'
                  }`}
                >
                  {myOpenSession
                    ? `Session ouverte · ${myOpenSession.id}`
                    : `Caisse fermée — ${poleLabel}`}
                </span>
                <span className="text-[11px] font-medium text-slate-600">
                  Caissière : <strong>{activeUser.fullName}</strong>
                </span>
              </div>
              {myOpenSession ? (
                <p className="text-[11px] text-emerald-800 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Ouverte le {myOpenSession.openedAt}
                  </span>
                  <span>·</span>
                  <span>
                    Guichet : {myOpenSession.counterLabel}
                  </span>
                </p>
              ) : (
                <p className="text-[11px] text-amber-900 mt-0.5 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Ouvrez une session de caisse pour pouvoir encaisser. Tous les
                  encaissements seront rattachés à votre compte et à cette
                  session.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              Sessions ({visibleHistorySessions.length})
            </button>

            {myOpenSession ? (
              <button
                type="button"
                onClick={handleOpenCloseModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                Clôturer la caisse
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setOpeningFloatInput('0');
                  setOpeningNoteInput('');
                  setShowOpenModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
              >
                <LockOpen className="w-3.5 h-3.5" />
                Ouvrir la caisse
              </button>
            )}
          </div>
        </div>

        {/* Live Session KPIs */}
        {myOpenSession && activeTotals && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-4 pt-3 border-t border-emerald-200/80 text-xs">
            <div className="bg-white/80 rounded-lg px-3 py-2 border border-emerald-100">
              <span className="text-[10px] text-slate-500 block">
                Fond de caisse initial
              </span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {formatCFA(myOpenSession.openingFloat)}
              </span>
            </div>
            <div className="bg-white/80 rounded-lg px-3 py-2 border border-emerald-100">
              <span className="text-[10px] text-slate-500 block">
                Reçus encaissés
              </span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {activeTotals.receiptsCount}
              </span>
            </div>
            <div className="bg-white/80 rounded-lg px-3 py-2 border border-emerald-100">
              <span className="text-[10px] text-slate-500 block">
                Total encaissé
              </span>
              <span className="font-mono font-bold text-emerald-700 tabular-nums">
                {formatCFA(activeTotals.totalCollected)}
              </span>
            </div>
            <div className="bg-white/80 rounded-lg px-3 py-2 border border-emerald-100">
              <span className="text-[10px] text-slate-500 block">
                Espèces attendues
              </span>
              <span className="font-mono font-bold text-teal-800 tabular-nums">
                {formatCFA(activeTotals.expectedCashInDrawer)}
              </span>
            </div>
            <div className="bg-white/80 rounded-lg px-3 py-2 border border-emerald-100 col-span-2 md:col-span-1">
              <span className="text-[10px] text-slate-500 block">
                Hors espèces (MM/CB/Vir)
              </span>
              <span className="font-mono font-bold text-slate-800 tabular-nums">
                {formatCFA(
                  activeTotals.totalMobileMoney +
                    activeTotals.totalCard +
                    activeTotals.totalBankOrCheck
                )}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* History of Sessions */}
      {showHistory && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900">
              Historique des sessions — {poleLabel} ({visibleHistorySessions.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Masquer
            </button>
          </div>
          {visibleHistorySessions.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Aucune session enregistrée pour le moment.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Session & Ouverture</th>
                    <th className="py-2.5 px-4">Caissière</th>
                    <th className="py-2.5 px-4 text-right">Fond initial</th>
                    <th className="py-2.5 px-4 text-right">Reçus</th>
                    <th className="py-2.5 px-4 text-right">Total encaissé</th>
                    <th className="py-2.5 px-4 text-right">Écart espèces</th>
                    <th className="py-2.5 px-4 text-right">Statut</th>
                    <th className="py-2.5 px-4 text-right">Rapport</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleHistorySessions.map((sess) => {
                    const live =
                      sess.status === 'Ouverte'
                        ? computeSessionTotals(sess, receipts)
                        : null;
                    const displayCount = live
                      ? live.receiptsCount
                      : sess.receiptsCount;
                    const displayTotal = live
                      ? live.totalCollected
                      : sess.totalCollected;
                    const variance =
                      sess.status === 'Clôturée' ? sess.cashVariance ?? 0 : null;
                    return (
                      <tr key={sess.id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap">
                          <div className="font-bold text-teal-800">
                            {sess.id}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {sess.openedAt}
                            {sess.closedAt ? ` → ${sess.closedAt}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {sess.cashierName}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {sess.counterLabel}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {formatCFA(sess.openingFloat)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {displayCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                          {formatCFA(displayTotal)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {variance === null ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <span
                              className={
                                variance === 0
                                  ? 'text-emerald-700 font-semibold'
                                  : variance > 0
                                  ? 'text-blue-700 font-semibold'
                                  : 'text-red-700 font-semibold'
                              }
                            >
                              {variance > 0 ? '+' : ''}
                              {formatCFA(variance)}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              sess.status === 'Ouverte'
                                ? 'text-emerald-700'
                                : 'text-slate-600'
                            }`}
                          >
                            {sess.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewSession(
                                live ? { ...sess, ...live } : sess
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                          >
                            <Printer className="w-3 h-3" />
                            Z de caisse
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal: Open Register Session */}
      {showOpenModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 no-print">
          <form
            onSubmit={handleOpenConfirm}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <LockOpen className="w-5 h-5 text-teal-700 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Ouvrir une session de caisse
                  </h3>
                  <p className="text-[11px] text-slate-500">{poleLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowOpenModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Caissière :</span>
                  <span className="font-semibold text-slate-900">
                    {activeUser.fullName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Poste / Guichet :</span>
                  <span className="font-medium text-slate-800">
                    {activeUser.counterLabel}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="opening-float-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Fond de caisse initial (FCFA)
                </label>
                <input
                  id="opening-float-input"
                  type="number"
                  min={0}
                  step={1}
                  value={openingFloatInput}
                  onChange={(e) => setOpeningFloatInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="opening-note-input"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Observation d’ouverture (optionnel)
                </label>
                <textarea
                  id="opening-note-input"
                  rows={2}
                  value={openingNoteInput}
                  onChange={(e) => setOpeningNoteInput(e.target.value)}
                  placeholder="Ex. : Monnaie remise par la direction..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowOpenModal(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
              >
                <LockOpen className="w-3.5 h-3.5" />
                Confirmer l’ouverture
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Close Register Session */}
      {showCloseModal && myOpenSession && activeTotals && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 no-print">
          <form
            onSubmit={handleCloseConfirm}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Lock className="w-5 h-5 text-slate-800 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Clôturer la session {myOpenSession.id}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {activeUser.fullName} · {poleLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2.5 p-3.5 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums">
                <div>
                  <span className="font-sans text-[11px] text-slate-500 block">
                    Fond initial
                  </span>
                  <span className="font-semibold text-slate-900">
                    {formatCFA(myOpenSession.openingFloat)}
                  </span>
                </div>
                <div>
                  <span className="font-sans text-[11px] text-slate-500 block">
                    Reçus valides
                  </span>
                  <span className="font-semibold text-slate-900">
                    {activeTotals.receiptsCount}
                  </span>
                </div>
                <div>
                  <span className="font-sans text-[11px] text-slate-500 block">
                    Espèces encaissées
                  </span>
                  <span className="font-semibold text-slate-900">
                    {formatCFA(activeTotals.totalCash)}
                  </span>
                </div>
                <div>
                  <span className="font-sans text-[11px] text-slate-500 block">
                    Mobile Money
                  </span>
                  <span className="font-semibold text-slate-900">
                    {formatCFA(activeTotals.totalMobileMoney)}
                  </span>
                </div>
                <div>
                  <span className="font-sans text-[11px] text-slate-500 block">
                    Carte Bancaire
                  </span>
                  <span className="font-semibold text-slate-900">
                    {formatCFA(activeTotals.totalCard)}
                  </span>
                </div>
                <div>
                  <span className="font-sans text-[11px] text-slate-500 block">
                    Virement / Chèque
                  </span>
                  <span className="font-semibold text-slate-900">
                    {formatCFA(activeTotals.totalBankOrCheck)}
                  </span>
                </div>
                <div className="col-span-2 pt-2 border-t border-slate-200 flex items-center justify-between">
                  <span className="font-sans font-semibold text-slate-700">
                    Total encaissé (tous modes)
                  </span>
                  <span className="text-sm font-bold text-emerald-700">
                    {formatCFA(activeTotals.totalCollected)}
                  </span>
                </div>
                <div className="col-span-2 flex items-center justify-between">
                  <span className="font-sans font-semibold text-slate-900">
                    Espèces attendues en tiroir (Fond + Espèces)
                  </span>
                  <span className="text-sm font-bold text-teal-800">
                    {formatCFA(activeTotals.expectedCashInDrawer)}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="counted-cash-input"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Montant réel compté en espèces (FCFA) *
                </label>
                <div className="flex items-center gap-2">
                  <Banknote className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    id="counted-cash-input"
                    type="number"
                    min={0}
                    step={1}
                    required
                    value={countedCashInput}
                    onChange={(e) => setCountedCashInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <p
                  className={`text-[11px] font-semibold font-mono tabular-nums ${
                    liveVariance === 0
                      ? 'text-emerald-700'
                      : liveVariance > 0
                      ? 'text-blue-700'
                      : 'text-red-700'
                  }`}
                >
                  Écart de caisse : {liveVariance > 0 ? '+' : ''}
                  {formatCFA(liveVariance)}{' '}
                  {liveVariance === 0
                    ? '(Équilibré)'
                    : liveVariance > 0
                    ? '(Excédent)'
                    : '(Manquant)'}
                </p>
              </div>

              <div>
                <label
                  htmlFor="closing-note-input"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Observation de clôture (optionnel)
                </label>
                <textarea
                  id="closing-note-input"
                  rows={2}
                  value={closingNoteInput}
                  onChange={(e) => setClosingNoteInput(e.target.value)}
                  placeholder="Ex. : Remise effectuée au coffre principal..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Poursuivre la session
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                Confirmer la clôture & Éditer le Z
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Z de caisse Summary Modal */}
      {previewSession && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden print:border-0 print:shadow-none">
            <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between print:hidden">
              <span className="text-xs font-bold text-slate-900">
                Rapport Z de caisse — {previewSession.id}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintZReport}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimer
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSession(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div id="printable-z-report" className="p-6 space-y-3 text-xs text-slate-900">
              <PrintableDocumentHeader
                config={{
                  ...documentHeaderConfig,
                  layout: {
                    ...resolveDocumentLayout(documentHeaderConfig),
                    paperFormat: 'A4',
                    orientation: 'portrait',
                    headerAlignment: 'centered',
                    showBorderFrame: false,
                    showPageNumber: false,
                  },
                }}
                serviceSubtitle={`Rapport Z de Caisse — ${poleLabel}`}
                documentTitle={`SESSION ${previewSession.id}`}
                documentDateLabel={`Du ${previewSession.openedAt}${
                  previewSession.closedAt ? ` au ${previewSession.closedAt}` : ''
                }`}
              />
              <div className="space-y-1.5 font-mono text-[11px] border-t border-dashed border-slate-300 pt-3">
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">Caissière :</span>
                  <span className="font-semibold">
                    {previewSession.cashierName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">Statut :</span>
                  <span className="font-bold">{previewSession.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">
                    Fond initial :
                  </span>
                  <span>{formatCFA(previewSession.openingFloat)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">
                    Nb reçus valides :
                  </span>
                  <span>{previewSession.receiptsCount}</span>
                </div>
                <div className="border-t border-dashed border-slate-300 pt-1.5 flex justify-between">
                  <span className="font-sans text-slate-500">Espèces :</span>
                  <span>{formatCFA(previewSession.totalCash)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">
                    Mobile Money :
                  </span>
                  <span>{formatCFA(previewSession.totalMobileMoney)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">
                    Carte Bancaire :
                  </span>
                  <span>{formatCFA(previewSession.totalCard)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">
                    Virement / Chèque :
                  </span>
                  <span>{formatCFA(previewSession.totalBankOrCheck)}</span>
                </div>
                <div className="border-y border-dashed border-slate-400 py-1.5 flex justify-between text-xs font-bold">
                  <span className="font-sans">TOTAL ENCAISSÉ</span>
                  <span>{formatCFA(previewSession.totalCollected)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">
                    Espèces attendues :
                  </span>
                  <span>{formatCFA(previewSession.expectedCashInDrawer)}</span>
                </div>
                {previewSession.countedCashInDrawer !== undefined && (
                  <div className="flex justify-between">
                    <span className="font-sans text-slate-500">
                      Espèces comptées :
                    </span>
                    <span>{formatCFA(previewSession.countedCashInDrawer)}</span>
                  </div>
                )}
                {previewSession.cashVariance !== undefined && (
                  <div className="flex justify-between font-bold">
                    <span className="font-sans">Écart :</span>
                    <span>
                      {previewSession.cashVariance > 0 ? '+' : ''}
                      {formatCFA(previewSession.cashVariance)}
                    </span>
                  </div>
                )}
                {previewSession.closingNote && (
                  <p className="font-sans text-[10px] text-slate-600 pt-2 border-t border-dashed border-slate-300">
                    Observation : {previewSession.closingNote}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
