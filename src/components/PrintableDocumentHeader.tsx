import React from 'react';
import { DocumentHeaderConfig } from '../types/gcsante';
import {
  getAccentPalette,
  resolveDocumentLayout,
} from '../utils/documentLayoutEngine';

interface PrintableDocumentHeaderProps {
  config: DocumentHeaderConfig;
  serviceSubtitle: string;
  documentTitle: string;
  documentDateLabel: string;
  documentExtraLine?: React.ReactNode;
}

export const PrintableDocumentHeader: React.FC<PrintableDocumentHeaderProps> = ({
  config,
  serviceSubtitle,
  documentTitle,
  documentDateLabel,
  documentExtraLine,
}) => {
  const layout = resolveDocumentLayout(config);
  const palette = getAccentPalette(layout.accentTheme);
  const isTicket = layout.paperFormat === '80mm';
  const isCentered = layout.headerAlignment === 'centered' || isTicket;

  return (
    <div
      className={`pb-4 border-b-2 ${palette.borderClass} space-y-2 print-avoid-break ${
        isCentered ? 'text-center' : ''
      }`}
    >
      {config.showMinistryLine && config.ministryHeader && (
        <div
          className={`font-bold uppercase tracking-widest text-slate-600 border-b border-slate-200 pb-1.5 ${
            isTicket ? 'text-[8px]' : 'text-[10px]'
          }`}
        >
          {config.ministryHeader}
        </div>
      )}

      <div
        className={
          isCentered
            ? 'flex flex-col items-center gap-2.5'
            : 'flex flex-col sm:flex-row sm:items-start justify-between gap-4'
        }
      >
        <div
          className={
            isCentered
              ? 'flex flex-col items-center gap-1.5'
              : 'flex items-start gap-3'
          }
        >
          {config.showLogoBadge && (
            <div
              className={`${
                isTicket ? 'w-9 h-9 text-xs' : 'w-11 h-11 text-sm'
              } rounded-lg ${palette.badgeBgClass} text-white flex items-center justify-center font-bold font-mono shrink-0`}
            >
              {config.logoAcronym || 'GC'}
            </div>
          )}
          <div className={isTicket ? 'w-full' : ''}>
            <div
              className={`font-bold tracking-tight text-slate-900 ${
                isTicket ? 'text-[13px] leading-tight uppercase' : 'text-base sm:text-lg'
              }`}
            >
              {config.facilityName}
            </div>
            {config.facilitySubtitle && !isTicket && (
              <p className="font-medium text-slate-700 mt-0.5 text-xs">
                {config.facilitySubtitle}
              </p>
            )}
            <p
              className={`${palette.textClass} font-semibold mt-0.5 ${
                isTicket ? 'text-[9.5px]' : 'text-xs'
              }`}
            >
              {serviceSubtitle}
            </p>
            <div
              className={`mt-1.5 space-y-0.5 ${
                isTicket ? 'text-[9.5px] leading-snug text-slate-800' : 'text-[11px] text-slate-600'
              }`}
            >
              {config.address && (
                <p>
                  {isTicket && (
                    <span className="font-semibold text-slate-900">Adresse : </span>
                  )}
                  {config.address}
                </p>
              )}
              {(config.phoneStandard || config.phoneEmergency) && (
                isTicket ? (
                  <>
                    {config.phoneStandard && (
                      <p className="font-mono tabular-nums text-slate-800">
                        <span className="font-sans font-semibold text-slate-900">Tél : </span>
                        {config.phoneStandard}
                      </p>
                    )}
                    {config.phoneEmergency && (
                      <p className="font-mono tabular-nums text-slate-800">
                        {/urgence/i.test(config.phoneEmergency) ? (
                          config.phoneEmergency
                        ) : (
                          <>
                            <span className="font-sans font-semibold text-slate-900">Urgences : </span>
                            {config.phoneEmergency}
                          </>
                        )}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="font-mono tabular-nums text-slate-600">
                    {config.phoneStandard && `Tél : ${config.phoneStandard}`}
                    {config.phoneStandard && config.phoneEmergency && ' · '}
                    {config.phoneEmergency && config.phoneEmergency}
                  </p>
                )
              )}
              {config.email && (
                <p
                  className={`font-mono tabular-nums ${
                    isTicket ? 'text-[9px] text-slate-700 break-words' : 'text-[10px] text-slate-500'
                  }`}
                >
                  {isTicket ? (
                    <>
                      <span className="font-sans font-semibold text-slate-900">Contact : </span>
                      {config.email}
                    </>
                  ) : (
                    config.email
                  )}
                </p>
              )}
              {config.licenseNumber && (
                <p
                  className={`font-mono tabular-nums ${
                    isTicket
                      ? 'text-[9px] font-semibold text-slate-900 pt-0.5'
                      : 'text-[10.5px] font-semibold text-slate-700'
                  }`}
                >
                  {/agr[eé]ment/i.test(config.licenseNumber)
                    ? config.licenseNumber
                    : `N° Agrément : ${config.licenseNumber}`}
                </p>
              )}
            </div>
          </div>
        </div>

        <div
          className={`font-mono tabular-nums shrink-0 ${
            isCentered
              ? 'pt-2 border-t border-dashed border-slate-300 w-full text-center'
              : 'sm:text-right'
          }`}
        >
          <div
            className={`font-bold ${palette.textClass} ${
              isTicket ? 'text-xs' : 'text-sm'
            }`}
          >
            {documentTitle}
          </div>
          <p
            className={`text-slate-600 mt-0.5 ${
              isTicket ? 'text-[10px]' : 'text-xs'
            }`}
          >
            {documentDateLabel}
          </p>
          {documentExtraLine && (
            <div
              className={`text-slate-600 mt-0.5 ${
                isTicket ? 'text-[10px]' : 'text-xs'
              }`}
            >
              {documentExtraLine}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
