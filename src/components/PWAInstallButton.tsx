import React, { useState } from 'react';
import {
  Download,
  Monitor,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { InstallPlatform, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'login';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, platform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [selectedTab, setSelectedTab] = useState<Exclude<InstallPlatform, 'other'>>(
    platform === 'ios' || platform === 'windows' ? platform : 'android'
  );

  // Hide completely when already running as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setSelectedTab(
          platform === 'ios' || platform === 'windows' ? platform : 'android'
        );
      }
      return;
    }
    setSelectedTab(
      platform === 'ios' || platform === 'windows' ? platform : 'android'
    );
    setShowGuide(true);
  };

  const buttonClasses =
    variant === 'sidebar'
      ? 'w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-[11px] font-medium text-teal-100 bg-teal-900/60 hover:bg-teal-800/80 border border-teal-700/60 rounded-md transition-colors whitespace-nowrap cursor-pointer'
      : variant === 'login'
      ? 'w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={buttonClasses}
        title="Installer GCsanté sur Android, Windows ou iOS"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={variant === 'header' ? 'hidden sm:inline' : ''}>
          {isInstallable
            ? 'Installer l’application'
            : variant === 'header'
            ? 'Installer'
            : 'Installer sur Android, Windows ou iOS'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 print:hidden"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-xl text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Installer GCsanté
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Accédez à GCsanté en un clic comme une application native sur
                  téléphone, tablette ou ordinateur.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fermer"
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Platform Tabs */}
            <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setSelectedTab('android')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md transition-colors cursor-pointer ${
                  selectedTab === 'android'
                    ? 'bg-white text-teal-800 font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Android
              </button>
              <button
                type="button"
                onClick={() => setSelectedTab('windows')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md transition-colors cursor-pointer ${
                  selectedTab === 'windows'
                    ? 'bg-white text-teal-800 font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Windows
              </button>
              <button
                type="button"
                onClick={() => setSelectedTab('ios')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md transition-colors cursor-pointer ${
                  selectedTab === 'ios'
                    ? 'bg-white text-teal-800 font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Share className="w-3.5 h-3.5" />
                iOS
              </button>
            </div>

            {selectedTab === 'android' && (
              <ol className="space-y-2.5 text-xs text-slate-700 leading-relaxed list-decimal list-inside bg-slate-50 border border-slate-200 rounded-lg p-4">
                <li>
                  Ouvrez GCsanté dans <strong>Google Chrome</strong> ou{' '}
                  <strong>Microsoft Edge</strong>.
                </li>
                <li>
                  Appuyez sur le menu <strong>⋮</strong> (en haut à droite du
                  navigateur).
                </li>
                <li>
                  Sélectionnez <strong>« Installer l’application »</strong> ou{' '}
                  <strong>« Ajouter à l’écran d’accueil »</strong>.
                </li>
                <li>
                  Confirmez : l’icône <strong>GCsanté</strong> apparaît sur
                  votre écran d’accueil.
                </li>
              </ol>
            )}

            {selectedTab === 'windows' && (
              <ol className="space-y-2.5 text-xs text-slate-700 leading-relaxed list-decimal list-inside bg-slate-50 border border-slate-200 rounded-lg p-4">
                <li>
                  Ouvrez GCsanté dans <strong>Google Chrome</strong> ou{' '}
                  <strong>Microsoft Edge</strong> sur Windows 10/11.
                </li>
                <li>
                  Cliquez sur l’icône d’installation dans la barre d’adresse
                  (à droite), ou ouvrez le menu <strong>⋯ / ⋮</strong>.
                </li>
                <li>
                  Cliquez sur <strong>« Applications → Installer GCsanté »</strong>{' '}
                  (Edge) ou <strong>« Installer GCsanté »</strong> (Chrome).
                </li>
                <li>
                  L’application s’ajoute au <strong>Menu Démarrer</strong>, à la{' '}
                  <strong>barre des tâches</strong> et s’ouvre dans sa propre
                  fenêtre.
                </li>
              </ol>
            )}

            {selectedTab === 'ios' && (
              <ol className="space-y-2.5 text-xs text-slate-700 leading-relaxed list-decimal list-inside bg-slate-50 border border-slate-200 rounded-lg p-4">
                <li>
                  Ouvrez GCsanté dans <strong>Safari</strong> sur iPhone ou
                  iPad.
                </li>
                <li>
                  Appuyez sur le bouton <strong>Partager</strong> (carré avec
                  flèche vers le haut).
                </li>
                <li>
                  Faites défiler puis choisissez{' '}
                  <strong>« Sur l’écran d’accueil »</strong>.
                </li>
                <li>
                  Appuyez sur <strong>Ajouter</strong> en haut à droite pour
                  créer l’icône <strong>GCsanté</strong>.
                </li>
              </ol>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                Compris
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
