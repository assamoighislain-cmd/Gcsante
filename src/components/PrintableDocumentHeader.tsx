import React from 'react';
import { DocumentHeaderConfig } from '../types/gcsante';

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
  return (
    <div className="pb-4 border-b-2 border-slate-900 space-y-2">
      {config.showMinistryLine && config.ministryHeader && (
        <div className="text-[10px] font-bold uppercase tracking-widest text-slate-600 border-b border-slate-200 pb-1.5">
          {config.ministryHeader}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          {config.showLogoBadge && (
            <div className="w-11 h-11 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold font-mono text-sm shrink-0">
              {config.logoAcronym || 'GC'}
            </div>
          )}
          <div>
            <div className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
              {config.facilityName}
            </div>
            {config.facilitySubtitle && (
              <p className="text-xs font-medium text-slate-700 mt-0.5">
                {config.facilitySubtitle}
              </p>
            )}
            <p className="text-xs text-teal-800 font-semibold mt-0.5">
              {serviceSubtitle}
            </p>
            <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
              {config.address && <p>{config.address}</p>}
              <p className="font-mono tabular-nums text-slate-600">
                {config.phoneStandard && `Tél : ${config.phoneStandard}`}
                {config.phoneStandard && config.phoneEmergency && ' · '}
                {config.phoneEmergency && config.phoneEmergency}
              </p>
              {(config.email || config.licenseNumber) && (
                <p className="font-mono tabular-nums text-[10px] text-slate-500">
                  {config.email}
                  {config.email && config.licenseNumber && ' · '}
                  {config.licenseNumber}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="sm:text-right font-mono tabular-nums shrink-0">
          <div className="text-sm font-bold text-slate-900">
            {documentTitle}
          </div>
          <p className="text-xs text-slate-600 mt-0.5">{documentDateLabel}</p>
          {documentExtraLine && (
            <div className="text-xs text-slate-600 mt-0.5">
              {documentExtraLine}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
