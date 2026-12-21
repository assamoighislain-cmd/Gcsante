import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  FilePlus,
  Printer,
  Receipt as ReceiptIcon,
  Search,
  Trash2,
} from 'lucide-react';
import {
  ActiveUserProfile,
  BureauEntreeSubTab,
  DocumentHeaderConfig,
  Invoice,
  InvoiceItem,
  Patient,
  Practitioner,
  Receipt,
} from '../types/gcsante';
import { formatCFA, MEDICAL_CATALOG_ACTS } from '../data/initialData';
import { PrintableDocumentHeader } from './PrintableDocumentHeader';

interface BillingCashierModuleProps {
  activeSubTab: BureauEntreeSubTab;
  activeUser: ActiveUserProfile;
  invoices: Invoice[];
  receipts: Receipt[];
  patients: Patient[];
  practitioners: Practitioner[];
  documentHeaderConfig: DocumentHeaderConfig;
  preselectedPatientId?: string | null;
  onClearPreselectedPatient?: () => void;
  onCreateInvoice: (invoice: Invoice) => void;
  onProcessPayment: (invoiceId: string, receipt: Receipt) => void;
}

export const BillingCashierModule: React.FC<BillingCashierModuleProps> = ({
  activeSubTab,
  activeUser,
  invoices,
  receipts,
  patients,
  practitioners,
  documentHeaderConfig,
  preselectedPatientId,
  onClearPreselectedPatient,
  onCreateInvoice,
  onProcessPayment,
}) => {
  const activePractitioners = practitioners.filter((p) => p.active !== false);

  // New invoice builder state (Service Facturation - Bureau d'entrée)
  const [invPatientId, setInvPatientId] = useState<string>(patients[0]?.id || '');
  const [invDoctor, setInvDoctor] = useState<string>(
    () => activePractitioners[0]?.name || practitioners[0]?.name || ''
  );
  const [selectedActCode, setSelectedActCode] = useState<string>(
    MEDICAL_CATALOG_ACTS[0].code
  );
  const [actQuantity, setActQuantity] = useState<number>(1);
  const [draftItems, setDraftItems] = useState<InvoiceItem[]>([
    {
      code: MEDICAL_CATALOG_ACTS[0].code,
      label: MEDICAL_CATALOG_ACTS[0].label,
      category: MEDICAL_CATALOG_ACTS[0].category,
      quantity: 1,
      unitPrice: MEDICAL_CATALOG_ACTS[0].defaultPrice,
    },
  ]);
  const [billingNotice, setBillingNotice] = useState<string | null>(null);

  // Cashier desk state (Service Caisse - Bureau d'entrée)
  const [cashierSearchQuery, setCashierSearchQuery] = useState<string>('');
  const pendingInvoices = invoices.filter((i) => i.status === 'En attente caisse');
  const filteredPendingInvoices = pendingInvoices.filter((inv) => {
    const q = cashierSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      inv.id.toLowerCase().includes(q) ||
      inv.patientName.toLowerCase().includes(q) ||
      inv.patientId.toLowerCase().includes(q)
    );
  });
  const [selectedPendingId, setSelectedPendingId] = useState<string>(
    pendingInvoices[0]?.id || ''
  );
  const [paymentMethod, setPaymentMethod] =
    useState<Receipt['paymentMethod']>('Espèces');
  const [amountReceived, setAmountReceived] = useState<number>(
    pendingInvoices[0]?.patientPayable || 0
  );
  const cashierName = `${activeUser.fullName} (${activeUser.counterLabel})`;

  // Selected Receipt for preview & print
  const [selectedReceiptId, setSelectedReceiptId] = useState<string>(
    receipts[0]?.id || ''
  );

  useEffect(() => {
    if (preselectedPatientId) {
      setInvPatientId(preselectedPatientId);
      if (onClearPreselectedPatient) {
        onClearPreselectedPatient();
      }
    }
  }, [preselectedPatientId, onClearPreselectedPatient]);

  const activePendingInvoice =
    pendingInvoices.find((i) => i.id === selectedPendingId) ||
    pendingInvoices[0] ||
    null;

  useEffect(() => {
    if (activePendingInvoice) {
      setSelectedPendingId(activePendingInvoice.id);
      setAmountReceived(activePendingInvoice.patientPayable);
    }
  }, [activePendingInvoice?.id]);

  const selectedPatientForBilling =
    patients.find((p) => p.id === invPatientId) || patients[0];

  const draftSubtotal = draftItems.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );
  const coverageRate = selectedPatientForBilling?.coverageRate || 0;
  const draftInsuranceAmount = Math.round((draftSubtotal * coverageRate) / 100);
  const draftPatientPayable = draftSubtotal - draftInsuranceAmount;

  const handleAddActToDraft = () => {
    const act = MEDICAL_CATALOG_ACTS.find((a) => a.code === selectedActCode);
    if (!act) return;
    setDraftItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.code === act.code);
      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + actQuantity,
        };
        return updated;
      }
      return [
        ...prev,
        {
          code: act.code,
          label: act.label,
          category: act.category,
          quantity: actQuantity,
          unitPrice: act.defaultPrice,
        },
      ];
    });
    setActQuantity(1);
  };

  const handleRemoveDraftItem = (code: string) => {
    setDraftItems((prev) => prev.filter((i) => i.code !== code));
  };

  const handleEmitInvoiceToCashier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientForBilling || draftItems.length === 0) return;

    const nextNum = 3093 + invoices.length;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const newInvoice: Invoice = {
      id: `FAC-2026-${nextNum}`,
      patientId: selectedPatientForBilling.id,
      patientName: selectedPatientForBilling.fullName,
      doctorName: invDoctor,
      createdAt: nowStr,
      items: draftItems,
      subtotal: draftSubtotal,
      insuranceCoverageRate: coverageRate,
      insuranceAmount: draftInsuranceAmount,
      patientPayable: draftPatientPayable,
      status: 'En attente caisse',
    };

    onCreateInvoice(newInvoice);
    setSelectedPendingId(newInvoice.id);
    setAmountReceived(newInvoice.patientPayable);
    setDraftItems([]);
    setBillingNotice(
      `Facture N° ${newInvoice.id} (${newInvoice.patientName} — Net à payer : ${formatCFA(
        newInvoice.patientPayable
      )}) émise et transmise au Service Caisse du Bureau d’entrée.`
    );
  };

  const handleSettleInvoiceAndGenerateReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePendingInvoice) return;

    const effectiveReceived = Math.max(
      amountReceived,
      activePendingInvoice.patientPayable
    );
    const changeReturned = Math.max(
      0,
      effectiveReceived - activePendingInvoice.patientPayable
    );

    const nextRecNum = 9902 + receipts.length;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const methodPrefix =
      paymentMethod === 'Espèces'
        ? 'ESP'
        : paymentMethod === 'Mobile Money'
        ? 'MMO'
        : paymentMethod === 'Carte Bancaire'
        ? 'TPE'
        : 'VIR';

    const newReceipt: Receipt = {
      id: `REC-2026-${nextRecNum}`,
      invoiceId: activePendingInvoice.id,
      patientId: activePendingInvoice.patientId,
      patientName: activePendingInvoice.patientName,
      paidAt: nowStr,
      paymentMethod,
      amountDue: activePendingInvoice.patientPayable,
      amountReceived: effectiveReceived,
      changeReturned,
      cashierName,
      referenceCode: `${methodPrefix}-20261103-${nextRecNum}`,
      itemsSummary:
        activePendingInvoice.items.map((i) => `${i.label} (x${i.quantity})`).join(', ') +
        (activePendingInvoice.insuranceCoverageRate > 0
          ? ` — Couverture assurance ${activePendingInvoice.insuranceCoverageRate}% déduite`
          : ' — Tarif plein'),
    };

    onProcessPayment(activePendingInvoice.id, newReceipt);
    setSelectedReceiptId(newReceipt.id);
  };

  const selectedReceipt =
    receipts.find((r) => r.id === selectedReceiptId) || receipts[0] || null;

  return (
    <div className="space-y-6">
      {/* Contextual Header per Bureau d'entrée Service (Strict Separation) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          {activeSubTab === 'facturation' ? (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Bureau d’entrée · Service Facturation des Actes Médicaux
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Facturation des Actes Médicaux aux Patients
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Émission des factures de consultations, examens et hospitalisations, puis transmission au Service Caisse du Bureau d’entrée.
              </p>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Bureau d’entrée · Service Caisse (Guichet d’Encaissement Exclusif)
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Caisse Bureau d’entrée — Règlement des Factures & Reçus
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Guichet strictement dédié au règlement des factures d’actes transmises par le Service Facturation et à l’édition des reçus officiels (aucune création de facture en caisse).
              </p>
            </>
          )}
        </div>

        <div className="px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-700 font-medium whitespace-nowrap shrink-0">
          {activeSubTab === 'facturation'
            ? `Agent Facturation · ${activeUser.fullName}`
            : `Poste Encaissement seul · ${pendingInvoices.length} facture(s) en attente`}
        </div>
      </div>

      {/* SERVICE 1 : FACTURATION BUREAU D'ENTRÉE */}
      {activeSubTab === 'facturation' && (
        <div className="space-y-6">
          {billingNotice && (
            <div className="px-4 py-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-4 text-xs text-teal-950">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-medium">{billingNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setBillingNotice(null)}
                className="text-teal-800 hover:text-teal-950 font-semibold shrink-0 cursor-pointer"
              >
                Fermer
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
              1. Sélection du Patient & Ajout des Actes Médicaux
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Patient bénéficiaire *
                </label>
                <select
                  value={invPatientId}
                  onChange={(e) => setInvPatientId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.id} · Couv. {p.coverageRate}%)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Praticien prescripteur / réalisateur
                </label>
                <select
                  value={
                    activePractitioners.some((p) => p.name === invDoctor)
                      ? invDoctor
                      : activePractitioners[0]?.name || ''
                  }
                  onChange={(e) => setInvDoctor(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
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

            {/* Medical Catalog Selector */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              <label className="block text-xs font-semibold text-slate-800">
                Ajouter un acte médical du barème officiel GCsanté
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  value={selectedActCode}
                  onChange={(e) => setSelectedActCode(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  {MEDICAL_CATALOG_ACTS.map((act) => (
                    <option key={act.code} value={act.code}>
                      [{act.code}] {act.label} — {formatCFA(act.defaultPrice)}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={actQuantity}
                    onChange={(e) => setActQuantity(Number(e.target.value))}
                    className="w-20 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={handleAddActToDraft}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FilePlus className="w-3.5 h-3.5" />
                    Ajouter l’acte
                  </button>
                </div>
              </div>
            </div>

            {/* Draft Items Table */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-3">Code & Désignation de l’acte</th>
                    <th className="py-2.5 px-3 text-right">Qté</th>
                    <th className="py-2.5 px-3 text-right">Prix Unitaire</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 px-3 text-right">Retirer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {draftItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        Aucun acte sélectionné. Ajoutez un acte ci-dessus.
                      </td>
                    </tr>
                  ) : (
                    draftItems.map((item) => (
                      <tr key={item.code}>
                        <td className="py-2.5 px-3">
                          <span className="font-mono text-[11px] text-teal-700 font-semibold">
                            {item.code}
                          </span>{' '}
                          · <span className="font-medium text-slate-900">{item.label}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {item.quantity}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatCFA(item.unitPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                          {formatCFA(item.quantity * item.unitPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftItem(item.code)}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary & Transmission to Cashier */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
              Récapitulatif Financier & Envoi en Caisse
            </h2>

            {selectedPatientForBilling && (
              <div className="space-y-3 text-xs">
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Patient :</span>
                  <span className="font-semibold text-slate-900">
                    {selectedPatientForBilling.fullName} ({selectedPatientForBilling.id})
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Organisme Tiers Payant :</span>
                  <span className="font-medium text-slate-800">
                    {selectedPatientForBilling.insuranceProvider}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200 pb-3">
                  <span className="text-slate-500">Taux de prise en charge :</span>
                  <span className="font-mono font-bold text-teal-700 tabular-nums">
                    {coverageRate}%
                  </span>
                </div>

                <div className="flex justify-between py-1 text-sm">
                  <span className="text-slate-600">Montant Brut des Actes :</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {formatCFA(draftSubtotal)}
                  </span>
                </div>
                <div className="flex justify-between py-1 text-xs">
                  <span className="text-slate-500">
                    Part Assurance ({coverageRate}%) :
                  </span>
                  <span className="font-mono tabular-nums text-emerald-700">
                    - {formatCFA(draftInsuranceAmount)}
                  </span>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="block text-xs font-semibold text-slate-900">
                      Net à payer par le patient en Caisse
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Ticket modérateur ({100 - coverageRate}%)
                    </span>
                  </div>
                  <span className="text-xl font-bold font-mono tabular-nums text-teal-800">
                    {formatCFA(draftPatientPayable)}
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={draftItems.length === 0}
              onClick={handleEmitInvoiceToCashier}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              <span>Émettre la facture & Transmettre à la Caisse Bureau d’entrée</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          </div>

          {/* Registry of Emitted Medical Acts Invoices */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-900">
                  Factures d’Actes émises par le Bureau d’entrée ({invoices.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Suivi des factures transmises au Service Caisse du Bureau d’entrée pour règlement
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-4">N° Facture & Date</th>
                    <th className="py-2.5 px-4">Patient</th>
                    <th className="py-2.5 px-4">Médecin Prescripteur</th>
                    <th className="py-2.5 px-4">Actes facturés</th>
                    <th className="py-2.5 px-4 text-right">Net Patient</th>
                    <th className="py-2.5 px-4 text-right">Statut Caisse</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-teal-800">{inv.id}</div>
                        <div className="text-[11px] text-slate-500">
                          {inv.createdAt}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-slate-900">
                          {inv.patientName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {inv.patientId}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {inv.doctorName}
                      </td>
                      <td className="py-2.5 px-4">
                        {inv.items.map((it, idx) => (
                          <div key={idx} className="text-[11px] text-slate-700">
                            <strong>{it.quantity}x</strong> {it.label}
                          </div>
                        ))}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                        {formatCFA(inv.patientPayable)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {inv.status === 'En attente caisse' ? (
                          <span className="text-amber-700 font-semibold">
                            En attente Caisse
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-semibold">
                            Payée ({inv.receiptId})
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SERVICE 2 : CAISSE BUREAU D'ENTRÉE (ENCAISSEMENT & REÇUS — SANS FACTURATION) */}
      {activeSubTab === 'caisse' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Queue of Patients with Pending Invoices */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-teal-700 block">
                    GUICHET CAISSE BUREAU D’ENTRÉE (ENCAISSEMENT SEUL)
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    Factures reçues du Service Facturation ({pendingInvoices.length})
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  Poste C1
                </span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={cashierSearchQuery}
                  onChange={(e) => setCashierSearchQuery(e.target.value)}
                  placeholder="Rechercher N° facture (FAC-...) ou nom patient..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-200">
              {filteredPendingInvoices.length === 0 ? (
                <div className="p-8 text-center space-y-1.5">
                  <p className="text-xs font-medium text-slate-700">
                    Aucune facture d’actes en attente d’encaissement.
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Les factures apparaissent automatiquement ici dès leur validation par le Service Facturation du Bureau d’entrée.
                  </p>
                </div>
              ) : (
                filteredPendingInvoices.map((inv) => {
                  const isSelected = activePendingInvoice?.id === inv.id;
                  return (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => {
                        setSelectedPendingId(inv.id);
                        setAmountReceived(inv.patientPayable);
                      }}
                      className={`w-full text-left p-4 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-teal-800 tabular-nums">
                            {inv.id}
                          </span>
                          <span className="text-xs text-slate-500">· {inv.createdAt}</span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 mt-1">
                          {inv.patientName}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {inv.items.length} acte(s) · Prescrit par {inv.doctorName}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                          {formatCFA(inv.patientPayable)}
                        </span>
                        <p className="text-[11px] text-amber-700 mt-0.5">
                          Net à encaisser
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Cashier Settlement Terminal */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            {activePendingInvoice ? (
              <form
                onSubmit={handleSettleInvoiceAndGenerateReceipt}
                className="space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                  <div>
                    <span className="text-xs font-mono text-teal-700 font-semibold">
                      ENCaissement FACTURE N° {activePendingInvoice.id}
                    </span>
                    <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                      Patient : {activePendingInvoice.patientName} ({activePendingInvoice.patientId})
                    </h2>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <span className="text-xs text-slate-500 block">Montant Brut</span>
                    <span className="text-sm font-semibold text-slate-800">
                      {formatCFA(activePendingInvoice.subtotal)}
                    </span>
                  </div>
                </div>

                {/* Invoice Items Breakdown */}
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                        <th className="py-2 px-3">Acte médical facturé</th>
                        <th className="py-2 px-3 text-right">Qté</th>
                        <th className="py-2 px-3 text-right">P.U.</th>
                        <th className="py-2 px-3 text-right">Sous-total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activePendingInvoice.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-medium text-slate-900">
                            {item.label}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {item.quantity}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatCFA(item.unitPrice)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatCFA(item.quantity * item.unitPrice)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Payment Calculation Box */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums">
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">
                      Prise en charge Assurance ({activePendingInvoice.insuranceCoverageRate}%)
                    </span>
                    <span className="text-sm font-semibold text-emerald-700">
                      {formatCFA(activePendingInvoice.insuranceAmount)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">
                      Net à payer par le patient
                    </span>
                    <span className="text-base font-bold text-slate-900">
                      {formatCFA(activePendingInvoice.patientPayable)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">
                      Monnaie à rendre au patient
                    </span>
                    <span className="text-base font-bold text-teal-700">
                      {formatCFA(
                        Math.max(0, amountReceived - activePendingInvoice.patientPayable)
                      )}
                    </span>
                  </div>
                </div>

                {/* Payment Method & Cash Tendered Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Mode de règlement choisi par le patient
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          'Espèces',
                          'Mobile Money',
                          'Carte Bancaire',
                          'Virement / Chèque',
                        ] as const
                      ).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`px-3 py-2 text-xs font-medium border rounded-lg text-left transition-colors cursor-pointer ${
                            paymentMethod === method
                              ? 'border-teal-700 bg-teal-50/70 text-teal-900 font-semibold'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {method}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Montant reçu au guichet (FCFA)
                    </label>
                    <input
                      type="number"
                      min={activePendingInvoice.patientPayable}
                      step={1}
                      value={amountReceived}
                      onChange={(e) => setAmountReceived(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-slate-300 rounded-lg"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setAmountReceived(activePendingInvoice.patientPayable)
                        }
                        className="px-2 py-1 text-[11px] font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                      >
                        Appoint exact
                      </button>
                      {[10000, 20000, 30000, 50000].map((bill) =>
                        bill >= activePendingInvoice.patientPayable ? (
                          <button
                            key={bill}
                            type="button"
                            onClick={() => setAmountReceived(bill)}
                            className="px-2 py-1 text-[11px] font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                          >
                            {new Intl.NumberFormat('fr-FR').format(bill)}
                          </button>
                        ) : null
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-4">
                  <div className="text-xs text-slate-500">
                    Caissier(ère) : <strong>{cashierName}</strong>
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                  >
                    <Banknote className="w-4 h-4" />
                    Valider l’encaissement & Émettre le Reçu automatisé
                  </button>
                </div>
              </form>
            ) : (
              <div className="py-12 text-center text-xs text-slate-500">
                Sélectionnez une facture en attente sur la gauche pour procéder au règlement en caisse.
              </div>
            )}
          </div>
          </div>

          {/* Printable Bureau d'entrée Cashier Receipts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-4 border-t border-slate-200">
            {/* Receipts History */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Reçus émis par la Caisse Bureau d’entrée ({receipts.length})
                </span>
                <ReceiptIcon className="w-4 h-4 text-teal-700" />
              </div>

            <div className="divide-y divide-slate-200 max-h-[600px] overflow-y-auto">
              {receipts.map((rec) => {
                const isSelected = selectedReceipt?.id === rec.id;
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => setSelectedReceiptId(rec.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-teal-800 tabular-nums">
                          {rec.id}
                        </span>
                        <span className="text-xs text-slate-500 font-mono">
                          · Facture {rec.invoiceId}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-1">
                        {rec.patientName}
                      </p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        {rec.paidAt} · {rec.paymentMethod}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-sm font-bold font-mono tabular-nums text-emerald-700">
                        {formatCFA(rec.amountDue)}
                      </span>
                      <p className="text-[11px] text-slate-500 mt-0.5">Acquitté</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Official Automated Printable Receipt Preview (#printable-document) */}
          <div className="lg:col-span-7 space-y-4">
            {selectedReceipt && (
              <>
                <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-emerald-800 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>
                      Reçu automatisé généré et archivé :{' '}
                      <strong className="font-mono">{selectedReceipt.id}</strong>
                    </span>
                  </div>
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Imprimer le Reçu Client
                  </button>
                </div>

                <div
                  id="printable-document"
                  className="bg-white border border-slate-300 rounded-xl p-8 space-y-6 text-slate-900"
                >
                  {/* Configurable Receipt Header */}
                  <PrintableDocumentHeader
                    config={documentHeaderConfig}
                    serviceSubtitle={
                      documentHeaderConfig.centralCashierHeaderNote
                    }
                    documentTitle={`REÇU N° ${selectedReceipt.id}`}
                    documentDateLabel={`Date : ${selectedReceipt.paidAt}`}
                  />

                  {/* Patient & Invoice Metadata */}
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="block text-slate-500">Reçu de (Patient) :</span>
                      <span className="text-sm font-bold text-slate-900">
                        {selectedReceipt.patientName} ({selectedReceipt.patientId})
                      </span>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className="block font-sans text-slate-500">
                        Référence Facture & Transaction :
                      </span>
                      <span className="font-semibold text-slate-900">
                        {selectedReceipt.invoiceId} · {selectedReceipt.referenceCode}
                      </span>
                    </div>
                  </div>

                  {/* Designation */}
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs">
                    <span className="font-semibold text-slate-700 block">
                      Désignation des prestations acquittées :
                    </span>
                    <p className="text-slate-900 leading-relaxed">
                      {selectedReceipt.itemsSummary}
                    </p>
                  </div>

                  {/* Payment Breakdown */}
                  <div className="grid grid-cols-3 border border-slate-300 rounded-lg divide-x divide-slate-300 font-mono tabular-nums text-xs">
                    <div className="p-3">
                      <span className="block font-sans text-[11px] text-slate-500">
                        Net à payer acquitté
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {formatCFA(selectedReceipt.amountDue)}
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="block font-sans text-[11px] text-slate-500">
                        Somme reçue ({selectedReceipt.paymentMethod})
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {formatCFA(selectedReceipt.amountReceived)}
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="block font-sans text-[11px] text-slate-500">
                        Monnaie rendue
                      </span>
                      <span className="text-sm font-semibold text-teal-800">
                        {formatCFA(selectedReceipt.changeReturned)}
                      </span>
                    </div>
                  </div>

                  {/* Cashier Stamp Footer */}
                  <div className="pt-4 border-t border-slate-200 flex items-end justify-between text-xs">
                    <div>
                      <p className="text-slate-600">
                        Guichetier(ère) : <strong>{selectedReceipt.cashierName}</strong>
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 max-w-md">
                        {documentHeaderConfig.footerLegalNote ||
                          'Document généré automatiquement par le module Caisse GCsanté.'}
                      </p>
                    </div>
                    <div className="border border-slate-300 rounded px-6 py-4 text-center">
                      <span className="block font-bold text-emerald-800 text-xs">
                        PAYÉ & ACQUITTÉ
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Visa Caisse GCsanté
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
          </div>
        </div>
      )}
    </div>
  );
};
