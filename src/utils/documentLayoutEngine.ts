import {
  DocumentAccentTheme,
  DocumentHeaderConfig,
  DocumentLayoutConfig,
} from '../types/gcsante';

export const DEFAULT_DOCUMENT_LAYOUT: DocumentLayoutConfig = {
  paperFormat: 'A4',
  orientation: 'portrait',
  marginTopMm: 12,
  marginRightMm: 12,
  marginBottomMm: 12,
  marginLeftMm: 12,
  fontScale: 100,
  accentTheme: 'teal',
  headerAlignment: 'split',
  showBorderFrame: true,
  showPageNumber: true,
};

export interface AccentPalette {
  id: DocumentAccentTheme;
  label: string;
  hex: string;
  badgeBgClass: string;
  textClass: string;
  borderClass: string;
  swatchClass: string;
}

export const ACCENT_PALETTES: Record<DocumentAccentTheme, AccentPalette> = {
  teal: {
    id: 'teal',
    label: 'Sarcelle GCsanté',
    hex: '#0f766e',
    badgeBgClass: 'bg-teal-900',
    textClass: 'text-teal-800',
    borderClass: 'border-teal-800',
    swatchClass: 'bg-teal-700',
  },
  blue: {
    id: 'blue',
    label: 'Bleu Médical',
    hex: '#1d4ed8',
    badgeBgClass: 'bg-blue-900',
    textClass: 'text-blue-800',
    borderClass: 'border-blue-800',
    swatchClass: 'bg-blue-700',
  },
  slate: {
    id: 'slate',
    label: 'Ardoise Sobre',
    hex: '#0f172a',
    badgeBgClass: 'bg-slate-900',
    textClass: 'text-slate-800',
    borderClass: 'border-slate-900',
    swatchClass: 'bg-slate-800',
  },
  emerald: {
    id: 'emerald',
    label: 'Émeraude Clinique',
    hex: '#047857',
    badgeBgClass: 'bg-emerald-900',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-800',
    swatchClass: 'bg-emerald-700',
  },
};

function clampMargin(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(35, Math.round(num)));
}

export function resolveDocumentLayout(
  config?: DocumentHeaderConfig | null
): DocumentLayoutConfig {
  const raw = config?.layout;
  const paperFormat =
    raw?.paperFormat === 'A5' || raw?.paperFormat === '80mm'
      ? raw.paperFormat
      : 'A4';
  const orientation =
    paperFormat === '80mm'
      ? 'portrait'
      : raw?.orientation === 'landscape'
      ? 'landscape'
      : 'portrait';
  const fontScale =
    raw?.fontScale === 90 || raw?.fontScale === 110 ? raw.fontScale : 100;
  const accentTheme =
    raw?.accentTheme === 'blue' ||
    raw?.accentTheme === 'slate' ||
    raw?.accentTheme === 'emerald'
      ? raw.accentTheme
      : 'teal';
  const headerAlignment =
    raw?.headerAlignment === 'centered' ? 'centered' : 'split';

  return {
    paperFormat,
    orientation,
    marginTopMm: clampMargin(
      raw?.marginTopMm,
      paperFormat === '80mm' ? 4 : DEFAULT_DOCUMENT_LAYOUT.marginTopMm
    ),
    marginRightMm: clampMargin(
      raw?.marginRightMm,
      paperFormat === '80mm' ? 3 : DEFAULT_DOCUMENT_LAYOUT.marginRightMm
    ),
    marginBottomMm: clampMargin(
      raw?.marginBottomMm,
      paperFormat === '80mm' ? 4 : DEFAULT_DOCUMENT_LAYOUT.marginBottomMm
    ),
    marginLeftMm: clampMargin(
      raw?.marginLeftMm,
      paperFormat === '80mm' ? 3 : DEFAULT_DOCUMENT_LAYOUT.marginLeftMm
    ),
    fontScale,
    accentTheme,
    headerAlignment,
    showBorderFrame:
      typeof raw?.showBorderFrame === 'boolean'
        ? raw.showBorderFrame
        : DEFAULT_DOCUMENT_LAYOUT.showBorderFrame,
    showPageNumber:
      typeof raw?.showPageNumber === 'boolean'
        ? raw.showPageNumber
        : DEFAULT_DOCUMENT_LAYOUT.showPageNumber,
  };
}

export function getAccentPalette(theme: DocumentAccentTheme): AccentPalette {
  return ACCENT_PALETTES[theme] || ACCENT_PALETTES.teal;
}

export function getPreviewSurfaceClass(layout: DocumentLayoutConfig): string {
  const frameClass = layout.showBorderFrame
    ? 'border border-slate-300 shadow-xs'
    : 'border border-dashed border-slate-200';
  const scaleClass =
    layout.fontScale === 90
      ? 'text-[11px] leading-snug'
      : layout.fontScale === 110
      ? 'text-[13px] leading-relaxed'
      : 'text-xs leading-normal';

  if (layout.paperFormat === '80mm') {
    return `max-w-[320px] mx-auto p-4 rounded-lg ${frameClass} ${scaleClass}`;
  }
  if (layout.paperFormat === 'A5') {
    return layout.orientation === 'landscape'
      ? `max-w-[680px] mx-auto p-6 rounded-xl ${frameClass} ${scaleClass}`
      : `max-w-[520px] mx-auto p-6 rounded-xl ${frameClass} ${scaleClass}`;
  }
  return layout.orientation === 'landscape'
    ? `w-full p-6 rounded-xl ${frameClass} ${scaleClass}`
    : `w-full p-7 sm:p-8 rounded-xl ${frameClass} ${scaleClass}`;
}

export function getLayoutSummaryLabel(layout: DocumentLayoutConfig): string {
  const format =
    layout.paperFormat === '80mm'
      ? 'Ticket 80 mm'
      : `${layout.paperFormat} ${
          layout.orientation === 'landscape' ? 'Paysage' : 'Portrait'
        }`;
  return `${format} · Marges ${layout.marginTopMm}/${layout.marginRightMm}/${layout.marginBottomMm}/${layout.marginLeftMm} mm · Texte ${layout.fontScale}%`;
}

const STYLE_ELEMENT_ID = 'gcsante-dynamic-page-layout';

export function buildPrintLayoutCss(layout: DocumentLayoutConfig): string {
  const palette = getAccentPalette(layout.accentTheme);
  const pageSize =
    layout.paperFormat === '80mm'
      ? '80mm auto'
      : `${layout.paperFormat} ${layout.orientation}`;
  const margins = `${layout.marginTopMm}mm ${layout.marginRightMm}mm ${layout.marginBottomMm}mm ${layout.marginLeftMm}mm`;
  const fontScaleRatio = (layout.fontScale / 100).toFixed(2);
  const pageNumberRule =
    layout.showPageNumber && layout.paperFormat !== '80mm'
      ? `
      @bottom-right {
        content: "Page " counter(page) " / " counter(pages);
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 8.5pt;
        color: #64748b;
      }`
      : '';

  const printWidthRule =
    layout.paperFormat === '80mm'
      ? 'max-width: 74mm !important; margin: 0 auto !important;'
      : 'width: 100% !important; max-width: 100% !important;';

  const borderFrameRule = layout.showBorderFrame
    ? `border: 1px solid #cbd5e1 !important; padding: ${
        layout.paperFormat === '80mm' ? '3mm' : '6mm'
      } !important;`
    : 'border: none !important; padding: 0 !important;';

  return `
    :root {
      --doc-accent: ${palette.hex};
      --doc-font-scale: ${fontScaleRatio};
    }

    @page {
      size: ${pageSize};
      margin: ${margins};
      ${pageNumberRule}
    }

    @media print {
      html, body {
        background: #ffffff !important;
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        height: auto !important;
        overflow: visible !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      #printable-document {
        ${printWidthRule}
        ${borderFrameRule}
        border-radius: 0 !important;
        box-shadow: none !important;
        font-size: calc(1rem * var(--doc-font-scale)) !important;
      }

      #printable-document thead {
        display: table-header-group;
      }

      #printable-document tr,
      #printable-document .print-avoid-break {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
      }
    }
  `;
}

export function applyPrintLayoutRules(layout: DocumentLayoutConfig): void {
  if (typeof document === 'undefined') return;
  let styleEl = document.getElementById(
    STYLE_ELEMENT_ID
  ) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ELEMENT_ID;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = buildPrintLayoutCss(layout);
}

export function printDocumentWithLayout(config?: DocumentHeaderConfig): void {
  applyPrintLayoutRules(resolveDocumentLayout(config));
  window.print();
}

export function printThermalTicket80mm(
  restoreConfig?: DocumentHeaderConfig
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const baseLayout = resolveDocumentLayout(restoreConfig);
  const ticketLayout: DocumentLayoutConfig = {
    ...baseLayout,
    paperFormat: '80mm',
    orientation: 'portrait',
    marginTopMm: 2,
    marginRightMm: 2,
    marginBottomMm: 3,
    marginLeftMm: 2,
    headerAlignment: 'centered',
    showBorderFrame: false,
    showPageNumber: false,
  };

  applyPrintLayoutRules(ticketLayout);

  const restore = () => {
    applyPrintLayoutRules(baseLayout);
    window.removeEventListener('afterprint', restore);
  };
  window.addEventListener('afterprint', restore);

  window.print();
  // Fallback restore in case afterprint does not fire in some embedded browsers
  setTimeout(restore, 1500);
}
