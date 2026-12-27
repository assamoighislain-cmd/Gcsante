import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DocumentHeaderConfig,
  GoodsReceipt,
  InsuranceBordereau,
  InsuranceProvider,
  MonthlyStockClosing,
  ServiceDotation,
  StockInventory,
  StockTransfer,
} from '../types/gcsante';

/**
 * Normalize Unicode punctuation and narrow non-breaking spaces so standard PDF
 * fonts render French labels and FCFA numbers cleanly without glyph artifacts.
 */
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

interface PdfHeaderOptions {
  serviceSubtitle: string;
  documentTitle: string;
  documentDateLabel: string;
  documentExtraLine?: string;
}

function renderInstitutionalHeader(
  doc: jsPDF,
  config: DocumentHeaderConfig,
  options: PdfHeaderOptions
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  let y = 13;

  // Optional Ministry top line
  if (config.showMinistryLine && config.ministryHeader) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105); // slate-600
    const ministryLines = doc.splitTextToSize(
      cleanPdfText(config.ministryHeader),
      pageWidth - marginX * 2
    );
    doc.text(ministryLines, marginX, y);
    y += ministryLines.length * 3.5 + 1.5;

    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.25);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 4.5;
  }

  const blockStartY = y;
  let leftX = marginX;

  // Optional Logo Acronym Badge
  if (config.showLogoBadge) {
    doc.setFillColor(15, 23, 42); // slate-900
    doc.roundedRect(marginX, blockStartY - 1, 11, 11, 1.8, 1.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(255, 255, 255);
    doc.text(
      cleanPdfText((config.logoAcronym || 'GC').slice(0, 4)),
      marginX + 5.5,
      blockStartY + 5.7,
      { align: 'center' }
    );
    leftX = marginX + 14;
  }

  // Right-aligned Document Title Box (max width 68mm)
  const rightMaxWidth = 68;
  const rightX = pageWidth - marginX;
  let rightY = blockStartY + 2;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(
    cleanPdfText(options.documentTitle),
    rightMaxWidth
  );
  doc.text(titleLines, rightX, rightY, { align: 'right' });
  rightY += titleLines.length * 4.2 + 0.8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(cleanPdfText(options.documentDateLabel), rightX, rightY, {
    align: 'right',
  });
  rightY += 4;

  if (options.documentExtraLine) {
    const extraLines = doc.splitTextToSize(
      cleanPdfText(options.documentExtraLine),
      rightMaxWidth
    );
    doc.text(extraLines, rightX, rightY, { align: 'right' });
    rightY += extraLines.length * 3.8;
  }

  // Left Facility Details
  const leftMaxWidth = pageWidth - leftX - rightMaxWidth - 18;
  let leftY = blockStartY + 2.2;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  const nameLines = doc.splitTextToSize(
    cleanPdfText(config.facilityName),
    leftMaxWidth
  );
  doc.text(nameLines, leftX, leftY);
  leftY += nameLines.length * 4.6;

  if (config.facilitySubtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(51, 65, 85);
    const subLines = doc.splitTextToSize(
      cleanPdfText(config.facilitySubtitle),
      leftMaxWidth
    );
    doc.text(subLines, leftX, leftY);
    leftY += subLines.length * 3.6 + 0.5;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 118, 110); // teal-700
  const serviceLines = doc.splitTextToSize(
    cleanPdfText(options.serviceSubtitle),
    leftMaxWidth
  );
  doc.text(serviceLines, leftX, leftY);
  leftY += serviceLines.length * 3.6 + 1;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(100, 116, 139); // slate-500

  if (config.address) {
    const addrLines = doc.splitTextToSize(
      cleanPdfText(config.address),
      leftMaxWidth
    );
    doc.text(addrLines, leftX, leftY);
    leftY += addrLines.length * 3.4;
  }

  const phones = [
    config.phoneStandard ? `Tél : ${config.phoneStandard}` : '',
    config.phoneEmergency || '',
  ]
    .filter(Boolean)
    .join(' · ');
  if (phones) {
    doc.text(cleanPdfText(phones), leftX, leftY);
    leftY += 3.4;
  }

  const metaLine = [config.email, config.licenseNumber]
    .filter(Boolean)
    .join(' · ');
  if (metaLine) {
    doc.text(cleanPdfText(metaLine), leftX, leftY);
    leftY += 3.4;
  }

  const headerBottomY = Math.max(leftY, rightY, blockStartY + 13) + 2;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(marginX, headerBottomY, pageWidth - marginX, headerBottomY);

  return headerBottomY + 6;
}

function renderSignaturesAndFooter(
  doc: jsPDF,
  config: DocumentHeaderConfig,
  afterTableY: number,
  signatures: { title: string; subtitle: string }[]
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;

  let sigY = afterTableY + 14;
  if (sigY + 28 > pageHeight - 16) {
    doc.addPage();
    sigY = 24;
  }

  const colCount = signatures.length;
  const gap = 8;
  const colWidth = (pageWidth - marginX * 2 - gap * (colCount - 1)) / colCount;

  signatures.forEach((sig, idx) => {
    const x = marginX + idx * (colWidth + gap);
    doc.setDrawColor(148, 163, 184); // slate-400
    doc.setLineWidth(0.3);
    doc.line(x, sigY, x + colWidth, sigY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(cleanPdfText(sig.title), x, sigY + 4.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(cleanPdfText(sig.subtitle), x, sigY + 8.5);
  });

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const footerY = pageHeight - 11;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, footerY - 3.5, pageWidth - marginX, footerY - 3.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);

    if (config.footerLegalNote) {
      const noteText = cleanPdfText(config.footerLegalNote);
      const clipped =
        noteText.length > 105 ? `${noteText.slice(0, 102)}...` : noteText;
      doc.text(clipped, marginX, footerY);
    }

    doc.text(`Page ${p} / ${totalPages}`, pageWidth - marginX, footerY, {
      align: 'right',
    });
  }
}

export function exportStockTransferPdf(
  transfer: StockTransfer,
  config: DocumentHeaderConfig
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  let y = renderInstitutionalHeader(doc, config, {
    serviceSubtitle:
      config.pharmacyCashierHeaderNote ||
      'Pharmacie Hospitalière · Transferts Inter-Dépôts',
    documentTitle: `BON DE MOUVEMENT N° ${transfer.id}`,
    documentDateLabel: `Date : ${transfer.transferDate}`,
    documentExtraLine: transfer.reference
      ? `Réf. interne : ${transfer.reference}`
      : undefined,
  });

  // Transfer Metadata Box
  const boxWidth = pageWidth - marginX * 2;
  const halfWidth = boxWidth / 2 - 4;
  doc.setFillColor(248, 250, 252); // slate-50
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, boxWidth, 27, 2, 2, 'FD');

  const leftColX = marginX + 4;
  const rightColX = marginX + boxWidth / 2 + 2;

  // Row 1: Source & Destination
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Dépôt source (Origine)', leftColX, y + 5.5);
  doc.text('Dépôt destination', rightColX, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(
    doc.splitTextToSize(cleanPdfText(transfer.sourceLocation), halfWidth)[0] ||
      '',
    leftColX,
    y + 10
  );
  doc.setTextColor(15, 118, 110); // teal-700
  doc.text(
    doc.splitTextToSize(
      cleanPdfText(transfer.destinationLocation),
      halfWidth
    )[0] || '',
    rightColX,
    y + 10
  );

  // Row 2: Reason & Initiated By
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Motif du mouvement', leftColX, y + 17);
  doc.text('Établi par', rightColX, y + 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);
  doc.text(
    doc.splitTextToSize(cleanPdfText(transfer.reason), halfWidth)[0] || '',
    leftColX,
    y + 21.5
  );
  doc.text(
    doc.splitTextToSize(cleanPdfText(transfer.initiatedBy), halfWidth)[0] || '',
    rightColX,
    y + 21.5
  );

  y += 33;

  // Medications Table
  const tableRows = transfer.items.map((item, index) => {
    const lineValue = item.quantityTransferred * (item.purchasePrice || 0);
    return [
      String(index + 1),
      `${cleanPdfText(item.medicationName)}\n${cleanPdfText(item.dci)} · ${cleanPdfText(item.codeCip)}`,
      `${cleanPdfText(item.batchNumber)}\nExp. ${cleanPdfText(item.expiryDate)}`,
      String(item.quantityTransferred),
      formatPdfCFA(item.purchasePrice || 0),
      formatPdfCFA(lineValue),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      [
        '#',
        'Médicament & DCI',
        'Lot & Péremption',
        'Qté',
        'P.U. Achat',
        'Valeur Achat',
      ],
    ],
    body: tableRows,
    foot: [
      [
        '',
        `Total mouvement (${transfer.items.length} médicament${transfer.items.length > 1 ? 's' : ''})`,
        '',
        String(transfer.totalQuantity),
        '',
        formatPdfCFA(transfer.totalPurchaseValue),
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 3,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42], // slate-900
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    footStyles: {
      fillColor: [241, 245, 249], // slate-100
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8.4,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { cellWidth: 68 },
      2: { cellWidth: 34 },
      3: { halign: 'right', cellWidth: 16, fontStyle: 'bold' },
      4: { halign: 'right', cellWidth: 27 },
      5: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || y + 40;

  renderSignaturesAndFooter(doc, config, finalY, [
    { title: 'Dépôt Source', subtitle: 'Signature & Cachet' },
    { title: 'Dépôt Destination', subtitle: 'Réception & Contrôle' },
    { title: 'Visa Pharmacie / Gérance', subtitle: 'Validation finale' },
  ]);

  doc.save(`Bon_Mouvement_${sanitizeFileName(transfer.id)}.pdf`);
}

export function exportGoodsReceiptPdf(
  receipt: GoodsReceipt,
  config: DocumentHeaderConfig
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  let y = renderInstitutionalHeader(doc, config, {
    serviceSubtitle:
      'Pharmacie Hospitalière · Approvisionnement & Réception Stocks',
    documentTitle: `BON DE RÉCEPTION N° ${receipt.id}`,
    documentDateLabel: `Date : ${receipt.receiptDate}`,
    documentExtraLine:
      receipt.status === 'En attente de validation'
        ? `STATUT : EN ATTENTE · BL : ${receipt.deliveryNoteRef}`
        : `BL Fournisseur : ${receipt.deliveryNoteRef}`,
  });

  const boxWidth = pageWidth - marginX * 2;
  if (receipt.status === 'En attente de validation') {
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(252, 211, 77);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y, boxWidth, 10, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(180, 83, 9);
    doc.text(
      cleanPdfText(
        'EN ATTENTE DE VALIDATION - AUCUN MOUVEMENT DE STOCK EFFECTUÉ'
      ),
      pageWidth / 2,
      y + 6.4,
      { align: 'center' }
    );
    y += 14;
  }

  const halfWidth = boxWidth / 2 - 4;
  const hasNotes = Boolean(receipt.notes && receipt.notes.trim().length > 0);
  const boxHeight = hasNotes ? 35 : 27;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, boxWidth, boxHeight, 2, 2, 'FD');

  const leftColX = marginX + 4;
  const rightColX = marginX + boxWidth / 2 + 2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Fournisseur / Grossiste', leftColX, y + 5.5);
  doc.text('Dépôt principal de réception', rightColX, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(
    doc.splitTextToSize(cleanPdfText(receipt.supplierName), halfWidth)[0] || '',
    leftColX,
    y + 10
  );
  doc.setTextColor(15, 118, 110);
  doc.text(
    doc.splitTextToSize(cleanPdfText(receipt.storageLocation), halfWidth)[0] ||
      '',
    rightColX,
    y + 10
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Référence BL Fournisseur', leftColX, y + 17);
  doc.text('Réceptionné par', rightColX, y + 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);
  doc.text(
    cleanPdfText(`${receipt.deliveryNoteRef} (${receipt.supplierId})`),
    leftColX,
    y + 21.5
  );
  doc.text(
    doc.splitTextToSize(cleanPdfText(receipt.receivedBy), halfWidth)[0] || '',
    rightColX,
    y + 21.5
  );

  if (hasNotes) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Observations :', leftColX, y + 28.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      doc.splitTextToSize(cleanPdfText(receipt.notes), boxWidth - 32)[0] || '',
      leftColX + 22,
      y + 28.5
    );
  }

  y += boxHeight + 6;

  const totalUnits = receipt.items.reduce(
    (sum, it) => sum + it.quantityReceived,
    0
  );

  const tableRows = receipt.items.map((item, idx) => [
    String(idx + 1),
    `${cleanPdfText(item.medicationName)}\n${cleanPdfText(item.dci)} · ${cleanPdfText(item.codeCip)}`,
    `${cleanPdfText(item.batchNumber)}\nExp. ${cleanPdfText(item.expiryDate)}`,
    cleanPdfText(item.storageLocation),
    String(item.quantityReceived),
    formatPdfCFA(item.purchasePrice),
    formatPdfCFA(item.lineTotal),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      [
        '#',
        'Médicament & DCI',
        'Lot & Exp.',
        'Dépôt',
        'Qté',
        'P.U. Achat',
        'Total Achat',
      ],
    ],
    body: tableRows,
    foot: [
      [
        '',
        `Total réception (${receipt.items.length} ligne${receipt.items.length > 1 ? 's' : ''})`,
        '',
        '',
        String(totalUnits),
        '',
        formatPdfCFA(receipt.totalPurchaseAmount),
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      cellPadding: 2.6,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.8,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8.2,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { cellWidth: 52 },
      2: { cellWidth: 28 },
      3: { cellWidth: 32 },
      4: { halign: 'right', cellWidth: 13, fontStyle: 'bold' },
      5: { halign: 'right', cellWidth: 24 },
      6: { halign: 'right', cellWidth: 25, fontStyle: 'bold' },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || y + 40;

  renderSignaturesAndFooter(doc, config, finalY, [
    { title: 'Livreur / Fournisseur', subtitle: 'Remise & Signature' },
    { title: 'Agent Réceptionnaire', subtitle: 'Contrôle & Entrée Stock' },
    { title: 'Visa Pharmacie / Gérance', subtitle: 'Validation finale' },
  ]);

  doc.save(`Bon_Reception_${sanitizeFileName(receipt.id)}.pdf`);
}

export function exportStockInventoryPdf(
  inventory: StockInventory,
  config: DocumentHeaderConfig
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  let y = renderInstitutionalHeader(doc, config, {
    serviceSubtitle:
      'Pharmacie Hospitalière · Procès-Verbal d’Inventaire du Stock',
    documentTitle: `PV D’INVENTAIRE N° ${inventory.id}`,
    documentDateLabel: `Date : ${inventory.inventoryDate}`,
    documentExtraLine: inventory.status,
  });

  const boxWidth = pageWidth - marginX * 2;
  const halfWidth = boxWidth / 2 - 4;
  const hasNotes = Boolean(inventory.notes && inventory.notes.trim().length > 0);
  const boxHeight = hasNotes ? 35 : 27;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, boxWidth, boxHeight, 2, 2, 'FD');

  const leftColX = marginX + 4;
  const rightColX = marginX + boxWidth / 2 + 2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Périmètre / Dépôt inventorié', leftColX, y + 5.5);
  doc.text('Réalisé par', rightColX, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 118, 110);
  doc.text(
    doc.splitTextToSize(cleanPdfText(inventory.storageLocation), halfWidth)[0] ||
      '',
    leftColX,
    y + 10
  );
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.text(
    doc.splitTextToSize(cleanPdfText(inventory.conductedBy), halfWidth)[0] ||
      '',
    rightColX,
    y + 10
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Synthèse des comptages', leftColX, y + 17);
  doc.text('Impact valorisé des écarts', rightColX, y + 17);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);
  doc.text(
    cleanPdfText(
      `${inventory.totalLinesCounted} lot(s) · ${inventory.linesWithVariance} écart(s) · Net : ${inventory.totalVarianceUnits > 0 ? '+' : ''}${inventory.totalVarianceUnits} u.`
    ),
    leftColX,
    y + 21.5
  );

  if (inventory.totalVarianceValue < 0) {
    doc.setTextColor(185, 28, 28); // red-700
  } else if (inventory.totalVarianceValue > 0) {
    doc.setTextColor(4, 120, 87); // emerald-700
  } else {
    doc.setTextColor(30, 41, 59);
  }
  const signedTotalVal =
    inventory.totalVarianceValue > 0
      ? `+${formatPdfCFA(inventory.totalVarianceValue)}`
      : formatPdfCFA(inventory.totalVarianceValue);
  doc.text(signedTotalVal, rightColX, y + 21.5);

  if (hasNotes) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Observations :', leftColX, y + 28.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      doc.splitTextToSize(cleanPdfText(inventory.notes), boxWidth - 32)[0] ||
        '',
      leftColX + 22,
      y + 28.5
    );
  }

  y += boxHeight + 6;

  const tableRows = inventory.items.map((item, idx) => {
    const signedVar =
      item.variance > 0 ? `+${item.variance}` : String(item.variance);
    const signedVal =
      item.varianceValue > 0
        ? `+${formatPdfCFA(item.varianceValue)}`
        : formatPdfCFA(item.varianceValue);
    const medLines = [
      cleanPdfText(item.medicationName),
      `${cleanPdfText(item.dci)} · ${cleanPdfText(item.codeCip)}`,
    ];
    if (item.note) {
      medLines.push(`Note : ${cleanPdfText(item.note)}`);
    }
    return [
      String(idx + 1),
      medLines.join('\n'),
      `${cleanPdfText(item.batchNumber)}\nExp. ${cleanPdfText(item.expiryDate)}`,
      String(item.theoreticalQuantity),
      String(item.physicalQuantity),
      signedVar,
      formatPdfCFA(item.purchasePrice || 0),
      signedVal,
    ];
  });

  const signedNetUnits =
    inventory.totalVarianceUnits > 0
      ? `+${inventory.totalVarianceUnits}`
      : String(inventory.totalVarianceUnits);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      [
        '#',
        'Médicament & DCI',
        'Lot & Exp.',
        'Théor.',
        'Phys.',
        'Écart',
        'P.U. Achat',
        'Val. Écart',
      ],
    ],
    body: tableRows,
    foot: [
      [
        '',
        `Total inventaire (${inventory.totalLinesCounted} lot${inventory.totalLinesCounted > 1 ? 's' : ''})`,
        '',
        String(inventory.totalTheoreticalUnits),
        String(inventory.totalPhysicalUnits),
        signedNetUnits,
        '',
        signedTotalVal,
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 2.4,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 7.8,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { cellWidth: 56 },
      2: { cellWidth: 27 },
      3: { halign: 'right', cellWidth: 14 },
      4: { halign: 'right', cellWidth: 14, fontStyle: 'bold' },
      5: { halign: 'right', cellWidth: 14, fontStyle: 'bold' },
      6: { halign: 'right', cellWidth: 24 },
      7: { halign: 'right', cellWidth: 25, fontStyle: 'bold' },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || y + 40;

  renderSignaturesAndFooter(doc, config, finalY, [
    { title: 'Agent Inventaire', subtitle: 'Comptage & Signature' },
    { title: 'Responsable Pharmacie', subtitle: 'Contrôle des écarts' },
    { title: 'Visa Gérance / Direction', subtitle: 'Approbation & Régularisation' },
  ]);

  doc.save(`PV_Inventaire_${sanitizeFileName(inventory.id)}.pdf`);
}

export function exportMonthlyStockClosingPdf(
  closing: MonthlyStockClosing,
  config: DocumentHeaderConfig
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  let y = renderInstitutionalHeader(doc, config, {
    serviceSubtitle:
      'Pharmacie Hospitalière · Clôture Mensuelle & Report de Stock',
    documentTitle: `CLÔTURE STOCK — ${closing.monthLabel.toUpperCase()}`,
    documentDateLabel: `Réf. ${closing.id} · Clôturé le ${closing.closedAt}`,
    documentExtraLine: `Report Stock Initial -> ${closing.nextMonthLabel}`,
  });

  const boxWidth = pageWidth - marginX * 2;
  const thirdWidth = boxWidth / 3 - 4;
  const hasNotes = Boolean(closing.notes && closing.notes.trim().length > 0);
  const boxHeight = hasNotes ? 34 : 26;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, boxWidth, boxHeight, 2, 2, 'FD');

  const col1X = marginX + 4;
  const col2X = marginX + boxWidth / 3 + 2;
  const col3X = marginX + (boxWidth * 2) / 3 + 2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Période clôturée', col1X, y + 5.5);
  doc.text('Report automatique (Stock Initial suivant)', col2X, y + 5.5);
  doc.text('Clôturé par', col3X, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(cleanPdfText(closing.monthLabel), col1X, y + 10.2);

  doc.setTextColor(15, 118, 110);
  doc.text(
    cleanPdfText(`${closing.nextMonthLabel} (${closing.totalFinalUnits} u.)`),
    col2X,
    y + 10.2
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);
  doc.text(
    doc.splitTextToSize(cleanPdfText(closing.closedBy), thirdWidth)[0] || '',
    col3X,
    y + 10.2
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Stock Initial (Report M-1)', col1X, y + 16.8);
  doc.text('Flux, Pertes & Ruptures du mois', col2X, y + 16.8);
  doc.text('Stock Final (= Stock Initial M+1)', col3X, y + 16.8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.4);
  doc.setTextColor(30, 41, 59);
  doc.text(
    cleanPdfText(
      `${closing.totalInitialUnits} u. · ${formatPdfCFA(closing.totalInitialValue)}`
    ),
    col1X,
    y + 21.5
  );
  const signedAdj =
    closing.totalAdjustmentUnits > 0
      ? `+${closing.totalAdjustmentUnits}`
      : String(closing.totalAdjustmentUnits);
  const totalLossUnits = closing.totalLossUnits || 0;
  const totalStockoutDays = closing.totalStockoutDays || 0;
  const itemsWithStockout = closing.itemsWithStockout || 0;
  doc.text(
    cleanPdfText(
      `+${closing.totalEntriesUnits} / -${closing.totalExitsUnits} / Ajust. ${signedAdj} / Pertes -${totalLossUnits} / Rupt. ${totalStockoutDays} j (${itemsWithStockout} lot)`
    ),
    col2X,
    y + 21.5
  );
  doc.setTextColor(15, 118, 110);
  doc.text(
    cleanPdfText(
      `${closing.totalFinalUnits} u. · ${formatPdfCFA(closing.totalFinalValue)}`
    ),
    col3X,
    y + 21.5
  );

  if (hasNotes) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Observations :', col1X, y + 28.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      doc.splitTextToSize(cleanPdfText(closing.notes), boxWidth - 32)[0] || '',
      col1X + 22,
      y + 28.5
    );
  }

  y += boxHeight + 6;

  const tableRows = closing.items.map((item, idx) => {
    const signedAdjItem =
      item.inventoryAdjustment > 0
        ? `+${item.inventoryAdjustment}`
        : String(item.inventoryAdjustment);
    const lossQty = item.lossQty || 0;
    const stockoutDays = item.stockoutDays || 0;
    const medCellLines = [
      cleanPdfText(item.medicationName),
      `${cleanPdfText(item.dci)} · ${cleanPdfText(item.codeCip)}`,
    ];
    if (lossQty > 0 && item.lossReason) {
      medCellLines.push(`Perte : ${cleanPdfText(item.lossReason)}`);
    }
    return [
      String(idx + 1),
      medCellLines.join('\n'),
      `${cleanPdfText(item.batchNumber)}\n${cleanPdfText(item.storageLocation)}`,
      String(item.initialStock),
      item.entriesQty > 0 ? `+${item.entriesQty}` : '0',
      item.exitsQty > 0 ? `-${item.exitsQty}` : '0',
      signedAdjItem,
      lossQty > 0 ? `-${lossQty}` : '0',
      stockoutDays > 0 ? `${stockoutDays} j` : '0',
      String(item.finalStock),
      formatPdfCFA(item.purchasePrice),
      formatPdfCFA(item.finalStockValue),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      [
        '#',
        'Médicament & DCI',
        'Lot & Dépôt',
        'S. Init.',
        'Entr.',
        'Sort.',
        'Ajust.',
        'Pertes',
        'J. rupt.',
        'S. Final',
        'P.U. Achat',
        'Val. Finale',
      ],
    ],
    body: tableRows,
    foot: [
      [
        '',
        `Total clôture (${closing.items.length} lot${closing.items.length > 1 ? 's' : ''}) — Reporté en Stock Initial de ${cleanPdfText(closing.nextMonthLabel)}`,
        '',
        String(closing.totalInitialUnits),
        `+${closing.totalEntriesUnits}`,
        `-${closing.totalExitsUnits}`,
        signedAdj,
        totalLossUnits > 0 ? `-${totalLossUnits}` : '0',
        totalStockoutDays > 0 ? `${totalStockoutDays} j` : '0',
        String(closing.totalFinalUnits),
        '',
        formatPdfCFA(closing.totalFinalValue),
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.2,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.2,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 7 },
      1: { cellWidth: 53 },
      2: { cellWidth: 44 },
      3: { halign: 'right', cellWidth: 15 },
      4: { halign: 'right', cellWidth: 14 },
      5: { halign: 'right', cellWidth: 14 },
      6: { halign: 'right', cellWidth: 14 },
      7: { halign: 'right', cellWidth: 15, textColor: [185, 28, 28], fontStyle: 'bold' },
      8: { halign: 'right', cellWidth: 15, textColor: [180, 83, 9], fontStyle: 'bold' },
      9: { halign: 'right', cellWidth: 17, fontStyle: 'bold' },
      10: { halign: 'right', cellWidth: 24 },
      11: { halign: 'right', cellWidth: 27, fontStyle: 'bold' },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || y + 40;

  renderSignaturesAndFooter(doc, config, finalY, [
    { title: 'PGP · Gérant du Stock', subtitle: 'Clôture & Report mensuel' },
    { title: 'Pharmacien Responsable', subtitle: 'Contrôle des soldes & pertes' },
    { title: 'Visa Gérance / Direction', subtitle: 'Validation de fin de mois' },
  ]);

  doc.save(`Cloture_Stock_${sanitizeFileName(closing.monthKey)}.pdf`);
}

export interface MovementJournalPdfRow {
  timestamp: string;
  reference: string;
  movementTypeLabel: string;
  medicationName: string;
  batchNumber: string;
  storageLocation: string;
  initialStock: number;
  qtyIn: number;
  qtyOut: number;
  finalStock: number;
  detail: string;
}

export function exportMovementJournalPdf(
  params: {
    dateFrom: string;
    dateTo: string;
    storageLocationLabel: string;
    movementTypeFilterLabel: string;
    rows: MovementJournalPdfRow[];
    totalIn: number;
    totalOut: number;
    generatedBy: string;
  },
  config: DocumentHeaderConfig
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  let y = renderInstitutionalHeader(doc, config, {
    serviceSubtitle:
      'Pharmacie Hospitalière · Journal Chronologique des Mouvements de Stock',
    documentTitle: 'JOURNAL DES MOUVEMENTS DE STOCK',
    documentDateLabel: `Période : ${params.dateFrom || 'Début'} au ${
      params.dateTo || 'Fin'
    }`,
    documentExtraLine: `Dépôt : ${params.storageLocationLabel}`,
  });

  const boxWidth = pageWidth - marginX * 2;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, boxWidth, 16, 2, 2, 'FD');

  const colW = boxWidth / 4;
  const drawSummaryCell = (
    idx: number,
    label: string,
    value: string,
    rgb: [number, number, number] = [15, 23, 42]
  ) => {
    const x = marginX + 4 + idx * colW;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(cleanPdfText(label), x, y + 5.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(rgb[0], rgb[1], rgb[2]);
    doc.text(
      doc.splitTextToSize(cleanPdfText(value), colW - 6)[0] || '',
      x,
      y + 11.5
    );
  };

  drawSummaryCell(0, 'Lieu de stockage', params.storageLocationLabel);
  drawSummaryCell(1, 'Filtre type', params.movementTypeFilterLabel);
  drawSummaryCell(
    2,
    'Entrées / Sorties période',
    `+${params.totalIn} u.  /  -${params.totalOut} u.`,
    [15, 118, 110]
  );
  const netDelta = params.totalIn - params.totalOut;
  drawSummaryCell(
    3,
    'Opérations & Variation nette',
    `${params.rows.length} mvt · ${netDelta > 0 ? '+' : ''}${netDelta} u.`,
    netDelta < 0 ? [180, 83, 9] : [15, 23, 42]
  );

  y += 21;

  const body = params.rows.map((r) => [
    `${cleanPdfText(r.timestamp)}\n${cleanPdfText(r.reference)}`,
    cleanPdfText(r.movementTypeLabel),
    `${cleanPdfText(r.medicationName)}\n${cleanPdfText(r.batchNumber)} · ${cleanPdfText(r.storageLocation)}`,
    String(r.initialStock),
    r.qtyIn > 0 ? `+${r.qtyIn}` : '0',
    r.qtyOut > 0 ? `-${r.qtyOut}` : '0',
    String(r.finalStock),
    cleanPdfText(r.detail),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      [
        'Date & Réf.',
        'Type mouvement',
        'Médicament, Lot & Dépôt',
        'Stock init.',
        'Qté entrée',
        'Qté sortie',
        'Stock final',
        'Détail / Tiers',
      ],
    ],
    body,
    foot: [
      [
        `Total (${params.rows.length} mvt)`,
        '',
        '',
        '',
        `+${params.totalIn}`,
        `-${params.totalOut}`,
        `${netDelta > 0 ? '+' : ''}${netDelta} net`,
        '',
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.4,
      cellPadding: 2.3,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 7.8,
    },
    columnStyles: {
      0: { cellWidth: 31 },
      1: { cellWidth: 34, fontStyle: 'bold' },
      2: { cellWidth: 66 },
      3: { halign: 'right', cellWidth: 19 },
      4: { halign: 'right', cellWidth: 19, textColor: [4, 120, 87], fontStyle: 'bold' },
      5: { halign: 'right', cellWidth: 19, textColor: [180, 83, 9], fontStyle: 'bold' },
      6: { halign: 'right', cellWidth: 20, textColor: [15, 118, 110], fontStyle: 'bold' },
      7: { cellWidth: 61 },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || y + 40;

  renderSignaturesAndFooter(doc, config, finalY, [
    { title: 'Édité par', subtitle: params.generatedBy },
    { title: 'PGP · Gérant du Stock', subtitle: 'Contrôle des mouvements' },
    { title: 'Visa Pharmacie / Gérance', subtitle: 'Validation' },
  ]);

  doc.save(
    `Journal_Mouvements_${sanitizeFileName(params.dateFrom || 'debut')}_${sanitizeFileName(
      params.dateTo || 'fin'
    )}.pdf`
  );
}

export interface SoldMedicationSummaryPdfRow {
  medicationName: string;
  dci: string;
  codeCip: string;
  storageLocationsLabel: string;
  salesCount: number;
  quantitySold: number;
  avgPurchasePrice: number;
  avgUnitPrice: number;
  totalRevenue: number;
  totalPurchaseCost: number;
  grossMargin: number;
  marginRate: number;
}

export function exportSoldMedicationsSummaryPdf(
  params: {
    dateFrom: string;
    dateTo: string;
    storageLocationLabel: string;
    scopeLabel: string;
    rows: SoldMedicationSummaryPdfRow[];
    totalQuantitySold: number;
    totalRevenue: number;
    totalPurchaseCost: number;
    totalGrossMargin: number;
    generatedBy: string;
  },
  config: DocumentHeaderConfig
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  let y = renderInstitutionalHeader(doc, config, {
    serviceSubtitle:
      'Pharmacie Hospitalière · Synthèse Analytique des Médicaments Vendus',
    documentTitle: 'SYNTHÈSE DES MÉDICAMENTS VENDUS',
    documentDateLabel: `Période : ${params.dateFrom || 'Début'} au ${
      params.dateTo || 'Fin'
    }`,
    documentExtraLine: `Dépôt : ${params.storageLocationLabel}`,
  });

  const boxWidth = pageWidth - marginX * 2;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, boxWidth, 16, 2, 2, 'FD');

  const colW = boxWidth / 4;
  const overallMarginPct =
    params.totalRevenue > 0
      ? ((params.totalGrossMargin / params.totalRevenue) * 100).toFixed(1)
      : '0.0';

  const drawCell = (
    idx: number,
    label: string,
    value: string,
    rgb: [number, number, number] = [15, 23, 42]
  ) => {
    const x = marginX + 4 + idx * colW;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(cleanPdfText(label), x, y + 5.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(rgb[0], rgb[1], rgb[2]);
    doc.text(
      doc.splitTextToSize(cleanPdfText(value), colW - 6)[0] || '',
      x,
      y + 11.5
    );
  };

  drawCell(0, 'Périmètre & Dépôt', `${params.scopeLabel} · ${params.storageLocationLabel}`);
  drawCell(
    1,
    'Volume vendu',
    `${params.totalQuantitySold} u. (${params.rows.length} réf.)`
  );
  drawCell(
    2,
    'Chiffre d’affaires / Coût achat',
    `${formatPdfCFA(params.totalRevenue)} / ${formatPdfCFA(params.totalPurchaseCost)}`,
    [15, 118, 110]
  );
  drawCell(
    3,
    'Marge brute réalisée',
    `${formatPdfCFA(params.totalGrossMargin)} (${overallMarginPct}%)`,
    [4, 120, 87]
  );

  y += 21;

  const body = params.rows.map((r, idx) => [
    String(idx + 1),
    `${cleanPdfText(r.medicationName)}\n${cleanPdfText(r.dci)} · ${cleanPdfText(r.codeCip)}`,
    cleanPdfText(r.storageLocationsLabel),
    String(r.salesCount),
    String(r.quantitySold),
    formatPdfCFA(r.avgPurchasePrice),
    formatPdfCFA(r.avgUnitPrice),
    formatPdfCFA(r.totalRevenue),
    formatPdfCFA(r.totalPurchaseCost),
    `${formatPdfCFA(r.grossMargin)}\n(${r.marginRate.toFixed(1)}%)`,
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      [
        '#',
        'Médicament & DCI',
        'Lieu(x) de stockage',
        'Ventes',
        'Qté',
        'P.U. Achat',
        'P.U. Vente',
        'CA Ventes',
        'Coût Achat',
        'Marge Brute',
      ],
    ],
    body,
    foot: [
      [
        '',
        `Total synthèse (${params.rows.length} spécialité${params.rows.length > 1 ? 's' : ''})`,
        '',
        '',
        String(params.totalQuantitySold),
        '',
        '',
        formatPdfCFA(params.totalRevenue),
        formatPdfCFA(params.totalPurchaseCost),
        `${formatPdfCFA(params.totalGrossMargin)} (${overallMarginPct}%)`,
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.4,
      cellPadding: 2.3,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.4,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 7.7,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { cellWidth: 55 },
      2: { cellWidth: 44 },
      3: { halign: 'right', cellWidth: 14 },
      4: { halign: 'right', cellWidth: 15, fontStyle: 'bold' },
      5: { halign: 'right', cellWidth: 24 },
      6: { halign: 'right', cellWidth: 24 },
      7: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
      8: { halign: 'right', cellWidth: 27 },
      9: { halign: 'right', cellWidth: 30, textColor: [4, 120, 87], fontStyle: 'bold' },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || y + 40;

  renderSignaturesAndFooter(doc, config, finalY, [
    { title: 'Édité par', subtitle: params.generatedBy },
    { title: 'Pharmacien Responsable', subtitle: 'Contrôle des ventes' },
    { title: 'Visa Gérance / Comptabilité', subtitle: 'Validation' },
  ]);

  doc.save(
    `Synthese_Ventes_Pharmacie_${sanitizeFileName(
      params.dateFrom || 'debut'
    )}_${sanitizeFileName(params.dateTo || 'fin')}.pdf`
  );
}

export function exportInsuranceBordereauPdf(
  bordereau: InsuranceBordereau,
  config: DocumentHeaderConfig,
  providerMeta?: InsuranceProvider
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  let y = renderInstitutionalHeader(doc, config, {
    serviceSubtitle: 'Service Pharmacie — Recouvrement Assurances',
    documentTitle: `BORDEREAU ${bordereau.id}`,
    documentDateLabel: `Émis le ${bordereau.createdAt}`,
    documentExtraLine: `Statut : ${bordereau.status}`,
  });

  // Insurer & Period summary box
  const boxHeight = 25;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, pageWidth - marginX * 2, boxHeight, 1.8, 1.8, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 118, 110);
  doc.text('MAISON D\'ASSURANCE / TIERS PAYANT', marginX + 4, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  const insurerTitle = providerMeta?.code
    ? `${bordereau.insuranceProviderName} (${providerMeta.code})`
    : bordereau.insuranceProviderName;
  doc.text(cleanPdfText(insurerTitle), marginX + 4, y + 11.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const contacts = [
    providerMeta?.phone ? `Tél : ${providerMeta.phone}` : '',
    providerMeta?.email || '',
  ]
    .filter(Boolean)
    .join(' · ');
  if (contacts) {
    doc.text(cleanPdfText(contacts), marginX + 4, y + 16.5);
  }
  doc.text(
    cleanPdfText(
      `Période couverte : du ${bordereau.periodStart} au ${bordereau.periodEnd}`
    ),
    marginX + 4,
    y + 21.5
  );

  // Right side totals inside box
  const rx = pageWidth - marginX - 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    cleanPdfText(`Nb factures : ${bordereau.items.length}`),
    rx,
    y + 6.5,
    { align: 'right' }
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    cleanPdfText(`À recouvrer : ${formatPdfCFA(bordereau.totalInsuranceAmount)}`),
    rx,
    y + 12.5,
    { align: 'right' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(4, 120, 87);
  doc.text(
    cleanPdfText(`Déjà réglé : ${formatPdfCFA(bordereau.amountPaid)}`),
    rx,
    y + 17.5,
    { align: 'right' }
  );
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(
    bordereau.balanceDue > 0 ? 180 : 4,
    bordereau.balanceDue > 0 ? 83 : 120,
    bordereau.balanceDue > 0 ? 9 : 87
  );
  doc.text(
    cleanPdfText(`Reste dû : ${formatPdfCFA(bordereau.balanceDue)}`),
    rx,
    y + 22,
    { align: 'right' }
  );

  y += boxHeight + 6;

  // Main invoice breakdown table
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      [
        '#',
        'N° Facture',
        'Date',
        'Patient',
        'N° Assuré',
        'Total Ord.',
        'Taux',
        'Part Assurance',
      ],
    ],
    body: bordereau.items.map((item, idx) => [
      String(idx + 1),
      cleanPdfText(item.pharmacyInvoiceId),
      cleanPdfText(item.invoiceDate.slice(0, 10)),
      cleanPdfText(`${item.patientName} (${item.patientId})`),
      cleanPdfText(item.insuranceNumber || '—'),
      formatPdfCFA(item.subtotal),
      `${item.coverageRate}%`,
      formatPdfCFA(item.insuranceAmount),
    ]),
    foot: [
      [
        '',
        '',
        '',
        cleanPdfText(`TOTAL (${bordereau.items.length} factures)`),
        '',
        formatPdfCFA(bordereau.totalInvoiceAmount),
        '',
        formatPdfCFA(bordereau.totalInsuranceAmount),
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 2,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.4,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 7.6,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 7 },
      1: { cellWidth: 25, fontStyle: 'bold' },
      2: { cellWidth: 19 },
      3: { cellWidth: 44 },
      4: { cellWidth: 24 },
      5: { halign: 'right', cellWidth: 24 },
      6: { halign: 'center', cellWidth: 11 },
      7: { halign: 'right', cellWidth: 28, fontStyle: 'bold', textColor: [15, 118, 110] },
    },
  });

  let finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || y + 40;

  if (bordereau.notes) {
    finalY += 5;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const noteLines = doc.splitTextToSize(
      cleanPdfText(`Observations : ${bordereau.notes}`),
      pageWidth - marginX * 2
    );
    doc.text(noteLines, marginX, finalY);
    finalY += noteLines.length * 3.8;
  }

  // Payments history table (if any settlements recorded)
  if (bordereau.payments.length > 0) {
    finalY += 7;
    if (finalY + 26 > doc.internal.pageSize.getHeight() - 20) {
      doc.addPage();
      finalY = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(15, 23, 42);
    doc.text(
      cleanPdfText('HISTORIQUE DES RÈGLEMENTS REÇUS'),
      marginX,
      finalY
    );
    finalY += 2.5;

    autoTable(doc, {
      startY: finalY,
      margin: { left: marginX, right: marginX },
      head: [['Date', 'Mode', 'Référence', 'Enregistré par', 'Montant réglé']],
      body: bordereau.payments.map((p) => [
        cleanPdfText(p.date),
        cleanPdfText(p.method),
        cleanPdfText(p.reference || '—'),
        cleanPdfText(p.recordedBy),
        formatPdfCFA(p.amount),
      ]),
      foot: [
        [
          '',
          '',
          '',
          cleanPdfText('TOTAL RÉGLÉ / RESTE DÛ'),
          cleanPdfText(
            `${formatPdfCFA(bordereau.amountPaid)} (Reste : ${formatPdfCFA(
              bordereau.balanceDue
            )})`
          ),
        ],
      ],
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.5,
        cellPadding: 2,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      footStyles: {
        fillColor: [236, 253, 245],
        textColor: [4, 120, 87],
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 24 },
        1: { cellWidth: 28 },
        2: { cellWidth: 40 },
        3: { cellWidth: 44 },
        4: { halign: 'right', cellWidth: 46, fontStyle: 'bold' },
      },
    });

    finalY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY || finalY + 24;
  }

  renderSignaturesAndFooter(doc, config, finalY, [
    { title: 'Service Facturation Pharmacie', subtitle: bordereau.createdBy },
    { title: 'Direction / Comptabilité', subtitle: 'Suivi recouvrement' },
    { title: 'Accusé Maison d\'Assurance', subtitle: 'Cachet & signature' },
  ]);

  doc.save(
    `Bordereau_Assurance_${sanitizeFileName(
      bordereau.insuranceProviderName
    )}_${sanitizeFileName(bordereau.id)}.pdf`
  );
}

export function exportServiceDotationPdf(
  dotation: ServiceDotation,
  config: DocumentHeaderConfig
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  let y = renderInstitutionalHeader(doc, config, {
    serviceSubtitle:
      config.pharmacyCashierHeaderNote ||
      'Pharmacie Hospitalière · Dotation aux Services',
    documentTitle: `BON DE DOTATION N° ${dotation.id}`,
    documentDateLabel: `Date : ${dotation.dotationDate}${
      dotation.dotationTime ? ` ${dotation.dotationTime}` : ''
    }`,
    documentExtraLine:
      dotation.status === 'Annulée' ? 'STATUT : ANNULÉE' : `Période : ${dotation.periodLabel}`,
  });

  if (dotation.status === 'Annulée') {
    doc.setFillColor(254, 242, 242); // rose-50
    doc.setDrawColor(252, 165, 165); // rose-300
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y, pageWidth - marginX * 2, 10, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(190, 18, 60); // rose-700
    doc.text(
      cleanPdfText(
        `DOTATION ANNULÉE${dotation.cancelledAt ? ` LE ${dotation.cancelledAt}` : ''}${
          dotation.cancelledBy ? ` PAR ${dotation.cancelledBy}` : ''
        } - QUANTITÉS RESTITUÉES AU STOCK`
      ),
      pageWidth / 2,
      y + 6.4,
      { align: 'center' }
    );
    y += 14;
  }

  // Metadata Box
  const boxWidth = pageWidth - marginX * 2;
  const halfWidth = boxWidth / 2 - 4;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, boxWidth, 27, 2, 2, 'FD');

  const leftColX = marginX + 4;
  const rightColX = marginX + boxWidth / 2 + 2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Service bénéficiaire', leftColX, y + 5.5);
  doc.text('Dépôt source (Origine)', rightColX, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 118, 110);
  doc.text(
    doc.splitTextToSize(cleanPdfText(dotation.serviceName), halfWidth)[0] || '',
    leftColX,
    y + 10.2
  );
  doc.setTextColor(15, 23, 42);
  doc.text(
    doc.splitTextToSize(cleanPdfText(dotation.sourceLocation), halfWidth)[0] || '',
    rightColX,
    y + 10.2
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Demandeur (Service)', leftColX, y + 17);
  doc.text('Délivré par (Pharmacie)', rightColX, y + 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);
  doc.text(
    doc.splitTextToSize(cleanPdfText(dotation.requestedBy || '-'), halfWidth)[0] || '-',
    leftColX,
    y + 21.5
  );
  doc.text(
    doc.splitTextToSize(cleanPdfText(dotation.deliveredBy), halfWidth)[0] || '',
    rightColX,
    y + 21.5
  );

  y += 33;

  const tableRows = dotation.items.map((item, idx) => [
    String(idx + 1),
    `${cleanPdfText(item.medicationName)}\n${cleanPdfText(item.dci)} · ${cleanPdfText(item.formDosage)}`,
    `${cleanPdfText(item.batchNumber)}\nExp. ${cleanPdfText(item.expiryDate)}`,
    String(item.quantity),
    formatPdfCFA(item.purchasePrice || 0),
    formatPdfCFA(item.quantity * (item.purchasePrice || 0)),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      ['#', 'Médicament & DCI', 'Lot & Péremption', 'Qté', 'P.U. Achat', 'Total'],
    ],
    body: tableRows,
    foot: [
      [
        '',
        cleanPdfText(
          `Total dotation (${dotation.items.length} médicament${
            dotation.items.length > 1 ? 's' : ''
          })`
        ),
        '',
        String(dotation.totalQuantity),
        '',
        formatPdfCFA(dotation.totalPurchaseValue),
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 3,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8.4,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { cellWidth: 68 },
      2: { cellWidth: 34 },
      3: { halign: 'right', cellWidth: 16, fontStyle: 'bold' },
      4: { halign: 'right', cellWidth: 27 },
      5: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
    },
  });

  let finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || y + 40;

  if (dotation.notes) {
    finalY += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text('Observations :', marginX, finalY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    const noteLines = doc.splitTextToSize(
      cleanPdfText(dotation.notes),
      boxWidth - 26
    );
    doc.text(noteLines, marginX + 24, finalY);
    finalY += noteLines.length * 4;
  }

  renderSignaturesAndFooter(doc, config, finalY, [
    {
      title: 'Visa Pharmacie (Délivrant)',
      subtitle: dotation.deliveredBy || 'Signature & Cachet',
    },
    {
      title: `Visa Service (${dotation.serviceName})`,
      subtitle: dotation.requestedBy || 'Responsable / Major',
    },
    {
      title: 'Direction / Gérance',
      subtitle: 'Contrôle & Archivage',
    },
  ]);

  doc.save(`Bon_Dotation_${sanitizeFileName(dotation.id)}.pdf`);
}

export interface ServiceDotationSummaryServiceRow {
  serviceName: string;
  dotationCount: number;
  totalUnits: number;
  totalPurchaseValue: number;
  totalSaleValue: number;
  lastDate: string;
}

export interface ServiceDotationSummaryMedicationRow {
  codeCip: string;
  medicationName: string;
  formDosage: string;
  totalUnits: number;
  totalPurchaseValue: number;
  servicesLabel: string;
}

export function exportServiceDotationsSummaryPdf(
  params: {
    mode: 'bons' | 'services' | 'medicaments';
    periodLabel: string;
    serviceFilterLabel: string;
    depotFilterLabel: string;
    totalBons: number;
    totalUnits: number;
    totalPurchaseValue: number;
    totalSaleValue: number;
    bons: ServiceDotation[];
    byService: ServiceDotationSummaryServiceRow[];
    byMedication: ServiceDotationSummaryMedicationRow[];
  },
  config: DocumentHeaderConfig
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const marginX = 14;
  const pageWidth = doc.internal.pageSize.getWidth();

  const titleByMode =
    params.mode === 'services'
      ? 'SYNTHÈSE DOTATIONS PAR SERVICE'
      : params.mode === 'medicaments'
      ? 'SYNTHÈSE DOTATIONS PAR MÉDICAMENT'
      : 'JOURNAL DES DOTATIONS SERVICES';

  let y = renderInstitutionalHeader(doc, config, {
    serviceSubtitle:
      config.pharmacyCashierHeaderNote ||
      'Pharmacie Hospitalière · Suivi des Dotations Services',
    documentTitle: titleByMode,
    documentDateLabel: `Période : ${params.periodLabel}`,
    documentExtraLine: `Service : ${params.serviceFilterLabel} · Dépôt : ${params.depotFilterLabel}`,
  });

  // KPI strip
  const boxWidth = pageWidth - marginX * 2;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, boxWidth, 16, 2, 2, 'FD');

  const kpis = [
    { label: 'Bons validés', value: String(params.totalBons) },
    { label: 'Unités dotées', value: String(params.totalUnits) },
    { label: 'Valeur achat', value: formatPdfCFA(params.totalPurchaseValue) },
    { label: 'Valeur vente', value: formatPdfCFA(params.totalSaleValue) },
  ];
  const colW = boxWidth / kpis.length;
  kpis.forEach((k, idx) => {
    const cx = marginX + colW * idx + 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(cleanPdfText(k.label), cx, y + 5.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(cleanPdfText(k.value), cx, y + 11.5);
  });

  y += 22;

  if (params.mode === 'services') {
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [
        [
          'Service',
          'Nb Bons',
          'Unités',
          'Dernière date',
          'Valeur Achat',
          'Valeur Vente',
        ],
      ],
      body: params.byService.map((row) => [
        cleanPdfText(row.serviceName),
        String(row.dotationCount),
        String(row.totalUnits),
        cleanPdfText(row.lastDate),
        formatPdfCFA(row.totalPurchaseValue),
        formatPdfCFA(row.totalSaleValue),
      ]),
      foot: [
        [
          'TOTAL GÉNÉRAL',
          String(params.totalBons),
          String(params.totalUnits),
          '',
          formatPdfCFA(params.totalPurchaseValue),
          formatPdfCFA(params.totalSaleValue),
        ],
      ],
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 2.8, textColor: [30, 41, 59] },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right', fontStyle: 'bold' },
        4: { halign: 'right' },
        5: { halign: 'right' },
      },
    });
  } else if (params.mode === 'medicaments') {
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [
        ['Code / Médicament', 'Services bénéficiaires', 'Unités', 'Valeur Achat'],
      ],
      body: params.byMedication.map((row) => [
        cleanPdfText(`${row.medicationName} (${row.formDosage})\n${row.codeCip}`),
        cleanPdfText(row.servicesLabel),
        String(row.totalUnits),
        formatPdfCFA(row.totalPurchaseValue),
      ]),
      foot: [
        [
          `TOTAL (${params.byMedication.length} références)`,
          '',
          String(params.totalUnits),
          formatPdfCFA(params.totalPurchaseValue),
        ],
      ],
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 2.8, textColor: [30, 41, 59] },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      columnStyles: {
        2: { halign: 'right', fontStyle: 'bold' },
        3: { halign: 'right' },
      },
    });
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['N° Bon', 'Date', 'Service', 'Dépôt', 'Statut', 'Qté', 'Valeur Achat']],
      body: params.bons.map((d) => [
        cleanPdfText(d.id),
        cleanPdfText(d.dotationDate),
        cleanPdfText(d.serviceName),
        cleanPdfText(d.sourceLocation),
        cleanPdfText(d.status),
        String(d.totalQuantity),
        formatPdfCFA(d.totalPurchaseValue),
      ]),
      foot: [
        [
          'TOTAL (Validées)',
          '',
          '',
          '',
          `${params.totalBons} bon(s)`,
          String(params.totalUnits),
          formatPdfCFA(params.totalPurchaseValue),
        ],
      ],
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 7.8, cellPadding: 2.5, textColor: [30, 41, 59] },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      columnStyles: {
        5: { halign: 'right', fontStyle: 'bold' },
        6: { halign: 'right' },
      },
    });
  }

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || y + 40;

  renderSignaturesAndFooter(doc, config, finalY, [
    { title: 'Responsable Pharmacie', subtitle: 'Vérification & Signature' },
    { title: 'Direction / Gérance', subtitle: 'Visa & Archivage' },
  ]);

  doc.save(
    `Dotations_Services_${sanitizeFileName(params.mode)}_${sanitizeFileName(
      params.periodLabel
    )}.pdf`
  );
}
