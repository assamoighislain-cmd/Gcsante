import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Loader2,
  LogIn,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react';

export type DataSyncStatus =
  | 'idle'
  | 'loading'
  | 'saving'
  | 'synced'
  | 'offline'
  | 'local_only'
  | 'error';

export interface DataSyncState {
  status: DataSyncStatus;
  errorMessage?: string;
  lastSyncedAt?: string;
  pendingKeysCount?: number;
}

interface SyncStatusBadgeProps {
  syncState: DataSyncState;
  isRealtimeConnected?: boolean;
  onClick: () => void;
}

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({
  syncState,
  isRealtimeConnected = false,
  onClick,
}) => {
  if (syncState.status === 'idle') return null;

  if (syncState.status === 'loading') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 bg-slate-100 rounded-lg whitespace-nowrap shrink-0"
        title="Chargement des données depuis le serveur"
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        <span className="hidden xl:inline">Connexion…</span>
      </span>
    );
  }

  if (syncState.status === 'saving') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg whitespace-nowrap shrink-0"
        title="Enregistrement en cours vers la base de données"
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        <span className="hidden xl:inline">Sauvegarde…</span>
      </span>
    );
  }

  if (syncState.status === 'offline') {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Mode hors ligne actif — modifications sauvegardées localement et mises en file d’attente"
      >
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">
          Hors ligne
          {syncState.pendingKeysCount && syncState.pendingKeysCount > 0
            ? ` (${syncState.pendingKeysCount})`
            : ''}
        </span>
      </button>
    );
  }

  if (syncState.status === 'synced') {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title={
          isRealtimeConnected
            ? syncState.lastSyncedAt
              ? `Synchronisation temps réel active (dernière mise à jour : ${syncState.lastSyncedAt})`
              : 'Synchronisation temps réel active'
            : syncState.lastSyncedAt
            ? `Base synchronisée à ${syncState.lastSyncedAt}`
            : 'Base de données synchronisée'
        }
      >
        {isRealtimeConnected ? (
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className="hidden xl:inline">
          {isRealtimeConnected ? 'Temps réel' : 'Synchronisé'}
          {syncState.lastSyncedAt ? ` (${syncState.lastSyncedAt})` : ''}
        </span>
      </button>
    );
  }

  if (syncState.status === 'local_only') {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Base serveur non configurée — données enregistrées uniquement dans ce navigateur"
      >
        <CloudOff className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">Stockage local</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-red-800 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      title={syncState.errorMessage || 'Échec de synchronisation'}
    >
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
      <span className="hidden sm:inline">Échec synchro</span>
    </button>
  );
};

interface SyncStatusBannerProps {
  syncState: DataSyncState;
  showDetails: boolean;
  isOfflineSession?: boolean;
  isOnline?: boolean;
  onRetry: () => void;
  onReconnectLogin?: () => void;
  onDismiss: () => void;
}

export const SyncStatusBanner: React.FC<SyncStatusBannerProps> = ({
  syncState,
  showDetails,
  isOfflineSession = false,
  isOnline = true,
  onRetry,
  onReconnectLogin,
  onDismiss,
}) => {
  if (syncState.status === 'offline') {
    const canReconnectNow = isOfflineSession && isOnline && onReconnectLogin;
    if (!showDetails && !canReconnectNow) {
      return null;
    }
    return (
      <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950 no-print">
        <div className="flex items-start sm:items-center gap-2 min-w-0">
          <WifiOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
          <span className="leading-snug">
            {canReconnectNow ? (
              <>
                <strong className="font-semibold">
                  Connexion réseau détectée :
                </strong>{' '}
                reconnectez-vous pour synchroniser vos données locales avec le
                serveur
                {syncState.pendingKeysCount && syncState.pendingKeysCount > 0
                  ? ` (${syncState.pendingKeysCount} section(s) modifiée(s) hors ligne)`
                  : ''}
                .
              </>
            ) : (
              <>
                <strong className="font-semibold">Mode hors ligne actif :</strong>{' '}
                vous pouvez continuer à travailler normalement. Vos modifications
                sont enregistrées sur cet appareil et seront synchronisées
                automatiquement au retour de la connexion
                {syncState.pendingKeysCount && syncState.pendingKeysCount > 0
                  ? ` (${syncState.pendingKeysCount} section(s) en attente)`
                  : ''}
                .
              </>
            )}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {canReconnectNow ? (
            <button
              type="button"
              onClick={onReconnectLogin}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors cursor-pointer"
            >
              <LogIn className="w-3 h-3 shrink-0" />
              Se reconnecter & synchroniser
            </button>
          ) : (
            <button
              type="button"
              onClick={onDismiss}
              className="p-1 text-amber-700 hover:text-amber-950 rounded-md cursor-pointer"
              title="Masquer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  if (syncState.status === 'error') {
    return (
      <div className="bg-red-50 border-b border-red-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-red-900 no-print">
        <div className="flex items-start sm:items-center gap-2 min-w-0">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5 sm:mt-0" />
          <span className="leading-snug">
            <strong className="font-semibold">
              Synchronisation interrompue :
            </strong>{' '}
            {syncState.errorMessage ||
              'Impossible d’enregistrer vos modifications dans la base de données.'}
            {syncState.pendingKeysCount && syncState.pendingKeysCount > 0
              ? ` (${syncState.pendingKeysCount} section(s) en attente, conservée(s) localement)`
              : ''}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3 shrink-0" />
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  if (syncState.status === 'local_only' && showDetails) {
    return (
      <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950 no-print">
        <div className="flex items-start sm:items-center gap-2 min-w-0">
          <CloudOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
          <span className="leading-snug">
            <strong className="font-semibold">Mode stockage local :</strong> la
            base Supabase n’est pas configurée côté serveur. Vos modifications
            sont enregistrées uniquement dans ce navigateur et ne seront pas
            synchronisées entre appareils.
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-md transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3 shrink-0" />
            Revérifier
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="p-1 text-amber-700 hover:text-amber-950 rounded-md cursor-pointer"
            title="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return null;
};
