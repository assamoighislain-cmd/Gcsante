import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CashierSession, DocumentHeaderConfig } from '../types/gcsante';

export interface CashierJournalReceipt {
  id: string;
  invoiceId?: string;
  patientId?: string;
  patientName?: string;
  referenceCode?: string;
  cashierId?: string;
  cashierSessionId?: string;
  cashierName: string;
  paymentMethod:
    | 'Espèces'
    | 'Carte Bancaire'
    | 'Mobile Money'
    | 'Virement / Chèque';
  amountDue: number;
  amountReceived?: number;
  changeReturned?: number;
  paidAt: string;
  itemsSummary?: string;
  isCancelled?: boolean;
}

function cleanPdfText(value: string | undefined | null): string {
  if (!value) return '';
  return value
    .replace(/[\u202F\u00A0]/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u0153/g, 'oe')
    .replace(/\u0152/g, 'OE');
}

function formatPdfCFA(amount: number): string {
  const formatted = new Intl.NumberFormat('fr-FR').format(Math.round(amount));
  return cleanPdfText(`${formatted} FCFA`);
}

function sanitizeFileName(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]/g, '_');
}

function renderCashierPdfHeader(
  doc: jsPDF,
  config: DocumentHeaderConfig,
  options: {
    serviceSubtitle: string;
    documentTitle: string;
    documentDateLabel: string;
    extraLine?: string;
  }
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  let y = 12;

  if (config.showMinistryLine && config.ministryHeader) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    const lines = doc.splitTextToSize(
      cleanPdfText(config.ministryHeader),
      pageWidth - marginX * 2
    );
    doc.text(lines, marginX, y);
    y += lines.length * 3.4 + 1.5;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 4;
  }

  const blockStartY = y;
  let leftX = marginX;

  if (config.showLogoBadge) {
    doc.setFillColor(15, 23, 42);
    doc.roundedRect(marginX, blockStartY - 1, 11, 11, 1.8, 1.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(255, 255, 255);
    doc.text(
      cleanPdfText((config.logoAcronym || 'GC').slice(0, 4)),
      marginX + 5.5,
      blockStartY + 5.6,
      { align: 'center' }
    );
    leftX = marginX + 14;
  }

  const leftMaxWidth = pageWidth * 0.56 - leftX;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  const nameLines = doc.splitTextToSize(
    cleanPdfText(config.facilityName || 'Etablissement de Sante'),
    leftMaxWidth
  );
  doc.text(nameLines, leftX, blockStartY + 2.5);
  let leftY = blockStartY + 2.5 + nameLines.length * 4.2;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 118, 110);
  const subtitleLines = doc.splitTextToSize(
    cleanPdfText(options.serviceSubtitle),
    leftMaxWidth
  );
  doc.text(subtitleLines, leftX, leftY);
  leftY += subtitleLines.length * 3.2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  if (config.address) {
    const addrLines = doc.splitTextToSize(
      cleanPdfText(config.address),
      leftMaxWidth
    );
    doc.text(addrLines, leftX, leftY);
    leftY += addrLines.length * 3;
  }
  const contacts: string[] = [];
  if (config.phoneStandard) contacts.push(`Tel : ${config.phoneStandard}`);
  if (config.phoneEmergency) contacts.push(`Urg. : ${config.phoneEmergency}`);
  if (config.email) contacts.push(config.email);
  if (contacts.length > 0) {
    const cLines = doc.splitTextToSize(
      cleanPdfText(contacts.join(' | ')),
      leftMaxWidth
    );
    doc.text(cLines, leftX, leftY);
    leftY += cLines.length * 3;
  }
  if (config.licenseNumber) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(
      cleanPdfText(`N° Agrement : ${config.licenseNumber}`),
      leftX,
      leftY
    );
    leftY += 3.2;
  }

  // Right document meta block
  let rightY = blockStartY + 2.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(cleanPdfText(options.documentTitle), pageWidth - marginX, rightY, {
    align: 'right',
  });
  rightY += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    cleanPdfText(options.documentDateLabel),
    pageWidth - marginX,
    rightY,
    { align: 'right' }
  );
  rightY += 3.8;

  if (options.extraLine) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 118, 110);
    doc.text(cleanPdfText(options.extraLine), pageWidth - marginX, rightY, {
      align: 'right',
    });
    rightY += 3.8;
  }

  y = Math.max(leftY, rightY) + 2;
  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, pageWidth - marginX, y);
  return y + 5;
}

function addPageFooters(doc: jsPDF, config: DocumentHeaderConfig, label: string) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const printedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');

  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    const footerLeft = cleanPdfText(
      `${label} - Imprime le ${printedAt}${
        config.footerLegalNote ? ` | ${config.footerLegalNote}` : ''
      }`
    );
    doc.text(footerLeft.slice(0, 120), 14, pageHeight - 7.5);
    doc.text(`Page ${i} / ${pageCount}`, pageWidth - 14, pageHeight - 7.5, {
      align: 'right',
    });
  }
}

export function exportCashierSessionJournalPdf(
  session: CashierSession,
  allReceipts: CashierJournalReceipt[],
  config: DocumentHeaderConfig,
  poleLabel: string,
  pendingInfo?: { count: number; amount: number }
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  const sessionReceipts = allReceipts
    .filter((r) => r.cashierSessionId === session.id)
    .sort((a, b) => a.paidAt.localeCompare(b.paidAt));

  const validReceipts = sessionReceipts.filter((r) => !r.isCancelled);
  let totalCash = 0;
  let totalMobileMoney = 0;
  let totalCard = 0;
  let totalBankOrCheck = 0;
  for (const r of validReceipts) {
    const amt = Number(r.amountDue) || 0;
    if (r.paymentMethod === 'Espèces') totalCash += amt;
    else if (r.paymentMethod === 'Mobile Money') totalMobileMoney += amt;
    else if (r.paymentMethod === 'Carte Bancaire') totalCard += amt;
    else totalBankOrCheck += amt;
  }
  const totalCollected =
    totalCash + totalMobileMoney + totalCard + totalBankOrCheck;
  const expectedCash = (Number(session.openingFloat) || 0) + totalCash;
  const pendingAmount =
    session.status === 'Ouverte' && pendingInfo ? pendingInfo.amount : 0;
  const pendingCount =
    session.status === 'Ouverte' && pendingInfo ? pendingInfo.count : 0;
  const expectedCashWithPending = expectedCash + pendingAmount;
  const countedCash = session.countedCashInDrawer;
  const cashVariance =
    countedCash !== undefined ? countedCash - expectedCash : undefined;

  let y = renderCashierPdfHeader(doc, config, {
    serviceSubtitle: `Journal de Caisse - ${poleLabel}`,
    documentTitle: `SESSION ${session.id}`,
    documentDateLabel: `Du ${session.openedAt}${
      session.closedAt ? ` au ${session.closedAt}` : ' (En cours)'
    }`,
    extraLine: `STATUT : ${session.status.toUpperCase()}`,
  });

  // Session Metadata Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, pageWidth - marginX * 2, 22, 1.5, 1.5, 'FD');

  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.text(cleanPdfText('Caissiere :'), marginX + 4, y + 6);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(cleanPdfText(session.cashierName), marginX + 24, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(cleanPdfText('Guichet :'), marginX + 4, y + 12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(cleanPdfText(session.counterLabel), marginX + 24, y + 12);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(cleanPdfText('Fond initial :'), marginX + 4, y + 18);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(formatPdfCFA(session.openingFloat), marginX + 24, y + 18);

  const midX = pageWidth / 2 + 8;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(cleanPdfText('Recus valides :'), midX, y + 6);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(
    cleanPdfText(
      `${validReceipts.length} (${
        sessionReceipts.length - validReceipts.length
      } annule(s))`
    ),
    midX + 28,
    y + 6
  );

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(cleanPdfText('Total encaisse :'), midX, y + 12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.text(formatPdfCFA(totalCollected), midX + 28, y + 12);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(cleanPdfText('Especes attendues :'), midX, y + 18);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(formatPdfCFA(expectedCashWithPending), midX + 28, y + 18);

  y += 27;

  // Payment Method Breakdown Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(cleanPdfText('1. Ventilation par mode de reglement'), marginX, y);
  y += 2.5;

  const breakdownRows: (string | number)[][] = [
    ['Especes', formatPdfCFA(totalCash)],
    ['Mobile Money', formatPdfCFA(totalMobileMoney)],
    ['Carte Bancaire', formatPdfCFA(totalCard)],
    ['Virement / Cheque', formatPdfCFA(totalBankOrCheck)],
    ['TOTAL ENCAISSE (Recus valides)', formatPdfCFA(totalCollected)],
    [
      'Fond de caisse + Especes encaissees (En tiroir)',
      formatPdfCFA(expectedCash),
    ],
  ];
  if (pendingAmount > 0) {
    breakdownRows.push([
      `Factures en attente de reglement (${pendingCount})`,
      formatPdfCFA(pendingAmount),
    ]);
    breakdownRows.push([
      'ESPECES ATTENDUES (Incl. factures en attente)',
      formatPdfCFA(expectedCashWithPending),
    ]);
  }
  if (countedCash !== undefined) {
    breakdownRows.push([
      'Especes reelles comptees a la cloture',
      formatPdfCFA(countedCash),
    ]);
    breakdownRows.push([
      'Ecart de caisse (Compte - Attendu)',
      `${(cashVariance || 0) > 0 ? '+' : ''}${formatPdfCFA(
        cashVariance || 0
      )}`,
    ]);
  }

  autoTable(doc, {
    startY: y,
    head: [['Rubrique', 'Montant']],
    body: breakdownRows,
    theme: 'grid',
    styles: {
      fontSize: 7.8,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 120 },
      1: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 4) {
        data.cell.styles.fillColor = [240, 253, 250];
        data.cell.styles.fontStyle = 'bold';
      }
    },
    margin: { left: marginX, right: marginX },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
    .finalY + 7;

  // Detailed Journal of Receipts
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    cleanPdfText(
      `2. Journal detaille des encaissements (${sessionReceipts.length} ligne(s))`
    ),
    marginX,
    y
  );
  y += 2.5;

  const receiptRows =
    sessionReceipts.length === 0
      ? [['-', '-', '-', 'Aucun encaissement enregistre', '-', '-', '-']]
      : sessionReceipts.map((r) => [
          cleanPdfText(r.id),
          cleanPdfText(r.paidAt),
          cleanPdfText(r.invoiceId || '-'),
          cleanPdfText(
            r.patientName
              ? `${r.patientName}${r.patientId ? ` (${r.patientId})` : ''}`
              : '-'
          ),
          cleanPdfText(r.paymentMethod),
          formatPdfCFA(r.amountDue),
          r.isCancelled ? 'Annule' : 'Valide',
        ]);

  autoTable(doc, {
    startY: y,
    head: [
      [
        'N° Recu',
        'Date / Heure',
        'N° Facture',
        'Patient',
        'Mode',
        'Montant',
        'Statut',
      ],
    ],
    body: receiptRows,
    theme: 'striped',
    styles: {
      fontSize: 7.2,
      cellPadding: 2,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      5: { halign: 'right', fontStyle: 'bold' },
      6: { halign: 'center' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.raw) {
        const statusVal = (data.row.raw as string[])[6];
        if (statusVal === 'Annule') {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fillColor = [254, 242, 242];
        }
      }
    },
    margin: { left: marginX, right: marginX },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
    .finalY + 6;

  if (session.openingNote || session.closingNote) {
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    if (session.openingNote) {
      doc.text(
        cleanPdfText(`Observation ouverture : ${session.openingNote}`),
        marginX,
        y
      );
      y += 4;
    }
    if (session.closingNote) {
      doc.text(
        cleanPdfText(`Observation cloture : ${session.closingNote}`),
        marginX,
        y
      );
      y += 4;
    }
  }

  // Signature lines
  if (y > 250) {
    doc.addPage();
    y = 25;
  }
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(30, 41, 59);
  doc.text(cleanPdfText('Signature de la Caissiere'), marginX + 10, y);
  doc.text(
    cleanPdfText('Visa Direction / Controle'),
    pageWidth - marginX - 48,
    y
  );
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(marginX, y + 14, marginX + 60, y + 14);
  doc.line(pageWidth - marginX - 60, y + 14, pageWidth - marginX, y + 14);

  addPageFooters(doc, config, `Journal de caisse ${session.id}`);
  doc.save(
    sanitizeFileName(`Journal_Caisse_${session.id}_${session.cashierName}`) +
      '.pdf'
  );
}

export function exportCashierHistoryJournalPdf(
  sessions: CashierSession[],
  allReceipts: CashierJournalReceipt[],
  config: DocumentHeaderConfig,
  poleLabel: string,
  cashierFilterLabel: string,
  periodLabel: string
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  let y = renderCashierPdfHeader(doc, config, {
    serviceSubtitle: `Historique & Journal des Caisses - ${poleLabel}`,
    documentTitle: 'JOURNAL DES SESSIONS DE CAISSE',
    documentDateLabel: `Periode : ${periodLabel}`,
    extraLine: `Caissiere : ${cashierFilterLabel}`,
  });

  // Compute live totals across sessions
  const enriched = sessions.map((sess) => {
    const linkedValid = allReceipts.filter(
      (r) => r.cashierSessionId === sess.id && !r.isCancelled
    );
    let totalCash = 0;
    let totalOther = 0;
    if (sess.status === 'Ouverte') {
      for (const r of linkedValid) {
        const amt = Number(r.amountDue) || 0;
        if (r.paymentMethod === 'Espèces') totalCash += amt;
        else totalOther += amt;
      }
      return {
        sess,
        count: linkedValid.length,
        totalCash,
        totalOther,
        totalCollected: totalCash + totalOther,
        variance: null as number | null,
      };
    }
    totalCash = sess.totalCash;
    totalOther =
      sess.totalMobileMoney + sess.totalCard + sess.totalBankOrCheck;
    return {
      sess,
      count: sess.receiptsCount,
      totalCash,
      totalOther,
      totalCollected: sess.totalCollected,
      variance: sess.cashVariance ?? 0,
    };
  });

  const sumFloat = enriched.reduce((s, x) => s + (x.sess.openingFloat || 0), 0);
  const sumReceipts = enriched.reduce((s, x) => s + x.count, 0);
  const sumCash = enriched.reduce((s, x) => s + x.totalCash, 0);
  const sumOther = enriched.reduce((s, x) => s + x.totalOther, 0);
  const sumTotal = enriched.reduce((s, x) => s + x.totalCollected, 0);
  const sumVariance = enriched.reduce((s, x) => s + (x.variance || 0), 0);
  const openCount = enriched.filter((x) => x.sess.status === 'Ouverte').length;

  // KPI strip
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, pageWidth - marginX * 2, 16, 1.5, 1.5, 'FD');

  const kpis = [
    {
      label: 'Sessions',
      value: `${enriched.length} (${openCount} ouverte(s))`,
    },
    { label: 'Fonds initiaux', value: formatPdfCFA(sumFloat) },
    { label: 'Recus valides', value: `${sumReceipts}` },
    { label: 'Especes', value: formatPdfCFA(sumCash) },
    { label: 'Hors especes', value: formatPdfCFA(sumOther) },
    { label: 'Total encaisse', value: formatPdfCFA(sumTotal) },
  ];
  const colW = (pageWidth - marginX * 2) / kpis.length;
  kpis.forEach((kpi, idx) => {
    const x = marginX + colW * idx + 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(cleanPdfText(kpi.label), x, y + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(idx === 5 ? 15 : 15, idx === 5 ? 118 : 23, idx === 5 ? 110 : 42);
    doc.text(cleanPdfText(kpi.value), x, y + 12);
  });
  y += 21;

  const rows =
    enriched.length === 0
      ? [['-', '-', '-', '-', '-', '-', '-', '-', '-', '-']]
      : enriched.map(({ sess, count, totalCash, totalOther, totalCollected, variance }) => [
          cleanPdfText(sess.id),
          cleanPdfText(
            `${sess.openedAt}${sess.closedAt ? `\n-> ${sess.closedAt}` : ''}`
          ),
          cleanPdfText(sess.cashierName),
          formatPdfCFA(sess.openingFloat),
          String(count),
          formatPdfCFA(totalCash),
          formatPdfCFA(totalOther),
          formatPdfCFA(totalCollected),
          variance === null
            ? '-'
            : `${variance > 0 ? '+' : ''}${formatPdfCFA(variance)}`,
          cleanPdfText(sess.status),
        ]);

  autoTable(doc, {
    startY: y,
    head: [
      [
        'Session',
        'Ouverture / Cloture',
        'Caissiere',
        'Fond initial',
        'Recus',
        'Especes',
        'Autres modes',
        'Total encaisse',
        'Ecart especes',
        'Statut',
      ],
    ],
    body: rows,
    foot: [
      [
        'TOTAUX',
        `${enriched.length} session(s)`,
        '',
        formatPdfCFA(sumFloat),
        String(sumReceipts),
        formatPdfCFA(sumCash),
        formatPdfCFA(sumOther),
        formatPdfCFA(sumTotal),
        `${sumVariance > 0 ? '+' : ''}${formatPdfCFA(sumVariance)}`,
        '',
      ],
    ],
    theme: 'striped',
    styles: {
      fontSize: 7.2,
      cellPadding: 2,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'center' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right', fontStyle: 'bold' },
      8: { halign: 'right' },
      9: { halign: 'center' },
    },
    margin: { left: marginX, right: marginX },
  });

  addPageFooters(doc, config, `Historique des caisses - ${poleLabel}`);
  doc.save(
    sanitizeFileName(
      `Historique_Caisses_${poleLabel}_${cashierFilterLabel}_${periodLabel}`
    ) + '.pdf'
  );
}
