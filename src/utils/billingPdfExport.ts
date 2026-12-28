import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DocumentHeaderConfig,
  Invoice,
  PharmacyInvoice,
} from '../types/gcsante';

export interface BillingPdfFilterSummary {
  statusLabel: string;
  periodLabel: string;
  searchQuery?: string;
  extraFilterLabel?: string;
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

function renderBillingPdfHeader(
  doc: jsPDF,
  config: DocumentHeaderConfig,
  options: {
    serviceSubtitle: string;
    documentTitle: string;
    filterSummary: BillingPdfFilterSummary;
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
  doc.text(cleanPdfText(options.serviceSubtitle), leftX, leftY);
  leftY += 3.2;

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

  // Right document metadata
  let rightY = blockStartY + 2.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(cleanPdfText(options.documentTitle), pageWidth - marginX, rightY, {
    align: 'right',
  });
  rightY += 4.3;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    cleanPdfText(`Periode : ${options.filterSummary.periodLabel}`),
    pageWidth - marginX,
    rightY,
    { align: 'right' }
  );
  rightY += 3.6;

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.text(
    cleanPdfText(`Statut : ${options.filterSummary.statusLabel}`),
    pageWidth - marginX,
    rightY,
    { align: 'right' }
  );
  rightY += 3.6;

  if (options.filterSummary.extraFilterLabel) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(
      cleanPdfText(options.filterSummary.extraFilterLabel),
      pageWidth - marginX,
      rightY,
      { align: 'right' }
    );
    rightY += 3.5;
  }
  if (options.filterSummary.searchQuery) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(
      cleanPdfText(`Recherche : "${options.filterSummary.searchQuery}"`),
      pageWidth - marginX,
      rightY,
      { align: 'right' }
    );
    rightY += 3.5;
  }

  y = Math.max(leftY, rightY) + 2;
  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, pageWidth - marginX, y);
  return y + 5;
}

function addPageFooters(
  doc: jsPDF,
  config: DocumentHeaderConfig,
  label: string
) {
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
    doc.text(footerLeft.slice(0, 130), 14, pageHeight - 7.5);
    doc.text(`Page ${i} / ${pageCount}`, pageWidth - 14, pageHeight - 7.5, {
      align: 'right',
    });
  }
}

function drawKpiStrip(
  doc: jsPDF,
  y: number,
  kpis: { label: string; value: string; accent?: 'teal' | 'red' | 'slate' }[]
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, pageWidth - marginX * 2, 16, 1.5, 1.5, 'FD');

  const colW = (pageWidth - marginX * 2) / kpis.length;
  kpis.forEach((kpi, idx) => {
    const x = marginX + colW * idx + 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(cleanPdfText(kpi.label), x, y + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    if (kpi.accent === 'teal') doc.setTextColor(15, 118, 110);
    else if (kpi.accent === 'red') doc.setTextColor(185, 28, 28);
    else doc.setTextColor(15, 23, 42);
    doc.text(cleanPdfText(kpi.value), x, y + 12);
  });
  return y + 21;
}

export function exportBureauEntreeInvoicesPdf(
  invoices: Invoice[],
  config: DocumentHeaderConfig,
  filterSummary: BillingPdfFilterSummary
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  const marginX = 14;

  let y = renderBillingPdfHeader(doc, config, {
    serviceSubtitle: "Journal de Facturation - Bureau d'entree",
    documentTitle: 'JOURNAL DES FACTURES (ACTES MEDICAUX)',
    filterSummary,
  });

  const valid = invoices.filter((i) => i.status !== 'Annulée');
  const cancelled = invoices.filter((i) => i.status === 'Annulée');
  const sumSubtotal = valid.reduce((s, i) => s + (Number(i.subtotal) || 0), 0);
  const sumInsurance = valid.reduce(
    (s, i) => s + (Number(i.insuranceAmount) || 0),
    0
  );
  const sumPatientPayable = valid.reduce(
    (s, i) => s + (Number(i.patientPayable) || 0),
    0
  );
  const sumCancelled = cancelled.reduce(
    (s, i) => s + (Number(i.subtotal) || 0),
    0
  );

  y = drawKpiStrip(doc, y, [
    { label: 'Factures affichees', value: `${invoices.length} (${valid.length} valides)` },
    { label: 'Total brut (hors annulees)', value: formatPdfCFA(sumSubtotal) },
    { label: 'Part assurance', value: formatPdfCFA(sumInsurance) },
    {
      label: 'Net patient (hors annulees)',
      value: formatPdfCFA(sumPatientPayable),
      accent: 'teal',
    },
    {
      label: `Annulees (${cancelled.length})`,
      value: formatPdfCFA(sumCancelled),
      accent: cancelled.length > 0 ? 'red' : 'slate',
    },
  ]);

  const rows =
    invoices.length === 0
      ? [['-', '-', '-', '-', 'Aucune facture', '-', '-', '-', '-']]
      : invoices.map((inv) => [
          cleanPdfText(inv.id),
          cleanPdfText(inv.createdAt),
          cleanPdfText(`${inv.patientName} (${inv.patientId})`),
          cleanPdfText(inv.doctorName || '-'),
          cleanPdfText(
            inv.items.map((it) => `${it.quantity}x ${it.label}`).join(', ')
          ),
          formatPdfCFA(inv.subtotal),
          formatPdfCFA(inv.insuranceAmount),
          formatPdfCFA(inv.patientPayable),
          cleanPdfText(
            inv.status === 'Payée'
              ? `Payee (${inv.receiptId || ''})`
              : inv.status === 'Annulée'
              ? `Annulee${
                  inv.cancellationReason ? ` - ${inv.cancellationReason}` : ''
                }`
              : 'En attente'
          ),
        ]);

  autoTable(doc, {
    startY: y,
    head: [
      [
        'N° Facture',
        'Date',
        'Patient',
        'Praticien',
        'Actes factures',
        'Brut',
        'Assurance',
        'Net Patient',
        'Statut',
      ],
    ],
    body: rows,
    foot: [
      [
        'TOTAUX NETS',
        `${valid.length} valide(s)`,
        '',
        '',
        `${cancelled.length} annulee(s) exclue(s)`,
        formatPdfCFA(sumSubtotal),
        formatPdfCFA(sumInsurance),
        formatPdfCFA(sumPatientPayable),
        '',
      ],
    ],
    theme: 'striped',
    styles: { fontSize: 6.9, cellPadding: 1.9, textColor: [30, 41, 59] },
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
      4: { cellWidth: 66 },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.raw) {
        const statusText = String((data.row.raw as string[])[8] || '');
        if (statusText.startsWith('Annulee')) {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fillColor = [254, 242, 242];
        }
      }
    },
    margin: { left: marginX, right: marginX },
  });

  addPageFooters(doc, config, "Journal de facturation - Bureau d'entree");
  doc.save(
    sanitizeFileName(
      `Journal_Facturation_BE_${filterSummary.periodLabel}_${filterSummary.statusLabel}`
    ) + '.pdf'
  );
}

export function exportPharmacyInvoicesPdf(
  invoices: PharmacyInvoice[],
  config: DocumentHeaderConfig,
  filterSummary: BillingPdfFilterSummary
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  const marginX = 14;

  let y = renderBillingPdfHeader(doc, config, {
    serviceSubtitle: 'Journal de Facturation - Pharmacie',
    documentTitle: 'JOURNAL DES FACTURES PHARMACIE',
    filterSummary,
  });

  const valid = invoices.filter((i) => i.status !== 'Annulée');
  const cancelled = invoices.filter((i) => i.status === 'Annulée');
  const sumSubtotal = valid.reduce((s, i) => s + (Number(i.subtotal) || 0), 0);
  const sumInsurance = valid.reduce(
    (s, i) => s + (Number(i.insuranceAmount) || 0),
    0
  );
  const sumPatientPayable = valid.reduce(
    (s, i) => s + (Number(i.patientPayable) || 0),
    0
  );
  const sumCancelled = cancelled.reduce(
    (s, i) => s + (Number(i.subtotal) || 0),
    0
  );

  y = drawKpiStrip(doc, y, [
    { label: 'Factures affichees', value: `${invoices.length} (${valid.length} valides)` },
    { label: 'Total brut (hors annulees)', value: formatPdfCFA(sumSubtotal) },
    { label: 'Part assurance', value: formatPdfCFA(sumInsurance) },
    {
      label: 'Net patient (hors annulees)',
      value: formatPdfCFA(sumPatientPayable),
      accent: 'teal',
    },
    {
      label: `Annulees (${cancelled.length})`,
      value: formatPdfCFA(sumCancelled),
      accent: cancelled.length > 0 ? 'red' : 'slate',
    },
  ]);

  const rows =
    invoices.length === 0
      ? [['-', '-', '-', '-', 'Aucune facture', '-', '-', '-', '-']]
      : invoices.map((inv) => [
          cleanPdfText(inv.id),
          cleanPdfText(inv.createdAt),
          cleanPdfText(`${inv.patientName} (${inv.patientId})`),
          cleanPdfText(inv.prescriberName || '-'),
          cleanPdfText(
            inv.items
              .map((it) => `${it.quantity}x ${it.medicationName}`)
              .join(', ')
          ),
          formatPdfCFA(inv.subtotal),
          formatPdfCFA(inv.insuranceAmount),
          formatPdfCFA(inv.patientPayable),
          cleanPdfText(
            inv.status === 'Payée & Délivrée'
              ? `Payee (${inv.pharmacyReceiptId || ''})`
              : inv.status === 'Annulée'
              ? `Annulee${
                  inv.cancellationReason ? ` - ${inv.cancellationReason}` : ''
                }`
              : inv.status === 'Non validée'
              ? 'Non validee'
              : 'En attente'
          ),
        ]);

  autoTable(doc, {
    startY: y,
    head: [
      [
        'N° Facture',
        'Date',
        'Patient',
        'Prescripteur',
        'Medicaments',
        'Brut',
        'Assurance',
        'Net Patient',
        'Statut',
      ],
    ],
    body: rows,
    foot: [
      [
        'TOTAUX NETS',
        `${valid.length} valide(s)`,
        '',
        '',
        `${cancelled.length} annulee(s) exclue(s)`,
        formatPdfCFA(sumSubtotal),
        formatPdfCFA(sumInsurance),
        formatPdfCFA(sumPatientPayable),
        '',
      ],
    ],
    theme: 'striped',
    styles: { fontSize: 6.9, cellPadding: 1.9, textColor: [30, 41, 59] },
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
      4: { cellWidth: 66 },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.raw) {
        const statusText = String((data.row.raw as string[])[8] || '');
        if (statusText.startsWith('Annulee')) {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fillColor = [254, 242, 242];
        }
      }
    },
    margin: { left: marginX, right: marginX },
  });

  addPageFooters(doc, config, 'Journal de facturation - Pharmacie');
  doc.save(
    sanitizeFileName(
      `Journal_Facturation_Pharmacie_${filterSummary.periodLabel}_${filterSummary.statusLabel}`
    ) + '.pdf'
  );
}
