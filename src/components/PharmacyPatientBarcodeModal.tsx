import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  ScanBarcode,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { Patient } from '../types/gcsante';
import { getPatientBarcode } from '../data/initialData';

interface PharmacyPatientBarcodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  patients: Patient[];
  onPatientResolved: (patient: Patient, matchedBy: 'barcode' | 'code') => void;
}

// Deterministic decorative-accurate 1D barcode bars rendered as clean SVG from any code string
export const PatientBarcodeBars: React.FC<{
  code: string;
  height?: number;
}> = ({ code, height = 28 }) => {
  const bars = useMemo(() => {
    const out: { x: number; w: number }[] = [];
    let x = 2;
    const addBar = (w: number, gap: number) => {
      out.push({ x, w });
      x += w + gap;
    };
    // Start guard
    addBar(1.5, 1.2);
    addBar(1.5, 2);
    for (let i = 0; i < code.length; i++) {
      const charVal = code.charCodeAt(i);
      const w1 = (charVal % 3) + 1;
      const g1 = ((charVal >> 2) % 2) + 1;
      const w2 = ((charVal >> 3) % 2) + 1;
      const g2 = ((charVal >> 4) % 2) + 1.2;
      addBar(w1, g1);
      addBar(w2, g2);
    }
    // End guard
    addBar(1.5, 1.2);
    addBar(1.5, 0);
    return { items: out, totalWidth: x + 2 };
  }, [code]);

  return (
    <svg
      viewBox={`0 0 ${bars.totalWidth} ${height}`}
      className="h-7 w-auto max-w-full text-slate-900"
      aria-label={`Code barre ${code}`}
    >
      {bars.items.map((bar, idx) => (
        <rect
          key={idx}
          x={bar.x}
          y={0}
          width={bar.w}
          height={height}
          fill="currentColor"
        />
      ))}
    </svg>
  );
};

interface BarcodeDetectorResult {
  rawValue: string;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<BarcodeDetectorResult[]>;
}

export const PharmacyPatientBarcodeModal: React.FC<
  PharmacyPatientBarcodeModalProps
> = ({ isOpen, onClose, patients, onPatientResolved }) => {
  const [scanInput, setScanInput] = useState<string>('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraStatus, setCameraStatus] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }
    setScanInput('');
    setScanError(null);
    setCameraStatus(null);
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
    return () => {
      clearTimeout(timer);
      stopCamera();
    };
  }, [isOpen]);

  const resolveCode = (raw: string): boolean => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setScanError('Veuillez scanner un code barre ou saisir un code patient.');
      return false;
    }
    const cleanLower = trimmed.toLowerCase();
    const digitsOnly = trimmed.replace(/\D/g, '');

    // 1. Exact barcode match
    const byBarcode = patients.find((p) => {
      const bc = getPatientBarcode(p);
      return (
        bc === trimmed ||
        (digitsOnly.length >= 6 && bc === digitsOnly) ||
        bc.toLowerCase() === cleanLower
      );
    });
    if (byBarcode) {
      stopCamera();
      onPatientResolved(byBarcode, 'barcode');
      onClose();
      return true;
    }

    // 2. Exact patient ID / code match (e.g. PAT-2026-0101 or short code 0101)
    const byCode = patients.find((p) => {
      const idLower = p.id.toLowerCase();
      const shortNum = p.id.split('-').pop()?.toLowerCase() || '';
      return (
        idLower === cleanLower ||
        (shortNum && shortNum === cleanLower) ||
        p.insuranceNumber.toLowerCase() === cleanLower
      );
    });
    if (byCode) {
      stopCamera();
      onPatientResolved(byCode, 'code');
      onClose();
      return true;
    }

    // 3. Single partial match on ID or barcode
    const partialMatches = patients.filter((p) => {
      const bc = getPatientBarcode(p);
      return (
        p.id.toLowerCase().includes(cleanLower) ||
        bc.includes(digitsOnly || cleanLower)
      );
    });
    if (partialMatches.length === 1) {
      const matched = partialMatches[0];
      const isBc =
        digitsOnly.length >= 4 && getPatientBarcode(matched).includes(digitsOnly);
      stopCamera();
      onPatientResolved(matched, isBc ? 'barcode' : 'code');
      onClose();
      return true;
    }

    setScanError(
      `Aucun dossier patient trouvé pour le code « ${trimmed} ». Vérifiez le code patient (ex. PAT-2026-0101) ou le code barre (13 chiffres).`
    );
    return false;
  };

  const handleStartCamera = async () => {
    setScanError(null);
    setCameraStatus(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus(
        'Caméra non disponible dans ce navigateur. Utilisez une douchette USB/Bluetooth ou saisissez le code ci-dessus.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {
            // ignore autoplay block
          });
        }

        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: {
              formats: string[];
            }) => BarcodeDetectorLike;
          }
        ).BarcodeDetector;

        if (!BarcodeDetectorCtor) {
          setCameraStatus(
            'Caméra active, mais la détection automatique de code barre n’est pas supportée par ce navigateur. Utilisez la douchette ou cliquez sur une carte patient ci-dessous.'
          );
          return;
        }

        const detector = new BarcodeDetectorCtor({
          formats: ['ean_13', 'code_128', 'code_39', 'qr_code'],
        });

        const scanLoop = async () => {
          if (!videoRef.current || !streamRef.current) return;
          if (videoRef.current.readyState >= 2) {
            try {
              const detected = await detector.detect(videoRef.current);
              if (detected.length > 0 && detected[0].rawValue) {
                const value = detected[0].rawValue;
                setScanInput(value);
                if (resolveCode(value)) return;
              }
            } catch {
              // ignore transient frame errors
            }
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };
        rafRef.current = requestAnimationFrame(scanLoop);
      }, 100);
    } catch {
      setCameraStatus(
        'Accès caméra refusé ou indisponible. Vous pouvez scanner directement avec une douchette USB/Bluetooth ou cliquer sur une carte patient ci-dessous.'
      );
    }
  };

  const filteredQuickPatients = useMemo(() => {
    const q = scanInput.trim().toLowerCase();
    if (!q) return patients;
    const digits = q.replace(/\D/g, '');
    return patients.filter((p) => {
      const bc = getPatientBarcode(p);
      return (
        p.id.toLowerCase().includes(q) ||
        bc.includes(digits || q) ||
        p.fullName.toLowerCase().includes(q)
      );
    });
  }, [patients, scanInput]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
              <ScanBarcode className="w-4 h-4 text-teal-700" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                Recherche patient par code patient ou code barre
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                Scannez la carte ou le bracelet patient (douchette USB / caméra)
                ou saisissez le code patient.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le lecteur code barre"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Direct Scanner / Patient Code Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              resolveCode(scanInput);
            }}
            className="space-y-2.5"
          >
            <label
              htmlFor="patient-barcode-scan-input"
              className="block text-xs font-semibold text-slate-800"
            >
              Lecture douchette code barre ou saisie du code patient
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <ScanBarcode className="w-4 h-4 text-teal-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="patient-barcode-scan-input"
                  ref={inputRef}
                  type="text"
                  value={scanInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setScanInput(val);
                    setScanError(null);
                    // Auto-resolve immediately when a full 13-digit barcode matches exactly
                    const digits = val.replace(/\D/g, '');
                    if (digits.length === 13) {
                      const exact = patients.find(
                        (p) => getPatientBarcode(p) === digits
                      );
                      if (exact) {
                        stopCamera();
                        onPatientResolved(exact, 'barcode');
                        onClose();
                      }
                    }
                  }}
                  placeholder="Scannez (ex. 2002026001018) ou tapez PAT-2026-0101..."
                  className="w-full pl-9 pr-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                Identifier
              </button>

              <button
                type="button"
                onClick={cameraActive ? stopCamera : handleStartCamera}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraActive
                    ? 'text-red-700 bg-red-50 border-red-200 hover:bg-red-100'
                    : 'text-slate-800 bg-white border-slate-300 hover:bg-slate-50'
                }`}
              >
                {cameraActive ? (
                  <>
                    <CameraOff className="w-3.5 h-3.5" />
                    Arrêter caméra
                  </>
                ) : (
                  <>
                    <Camera className="w-3.5 h-3.5 text-teal-700" />
                    Caméra
                  </>
                )}
              </button>
            </div>

            {scanError && (
              <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{scanError}</span>
              </div>
            )}

            {cameraStatus && (
              <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                {cameraStatus}
              </div>
            )}
          </form>

          {/* Live Camera Viewport (only when active) */}
          {cameraActive && (
            <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-950 aspect-video max-h-56 w-full flex items-center justify-center">
              <video
                ref={videoRef}
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-10 top-1/2 -translate-y-1/2 h-0.5 bg-teal-400/80 pointer-events-none" />
              <span className="absolute bottom-2.5 left-3 text-[11px] font-medium text-white bg-slate-900/75 px-2.5 py-1 rounded-md">
                Présentez le code barre patient face à la caméra
              </span>
            </div>
          )}

          {/* Quick Reference / Simulated Scan Cards for Registered Patients */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">
                Cartes patients enregistrées ({filteredQuickPatients.length})
              </span>
              <span className="text-[11px] text-slate-500">
                Cliquez sur une carte pour simuler le scan du code barre
              </span>
            </div>

            {filteredQuickPatients.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 border border-slate-200 rounded-lg">
                Aucun patient ne correspond à « {scanInput} ».
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredQuickPatients.map((patient) => {
                  const barcode = getPatientBarcode(patient);
                  return (
                    <button
                      key={patient.id}
                      type="button"
                      onClick={() => {
                        stopCamera();
                        onPatientResolved(patient, 'barcode');
                        onClose();
                      }}
                      className="text-left p-3.5 bg-white border border-slate-200 hover:border-teal-600 hover:bg-teal-50/40 rounded-lg transition-colors cursor-pointer space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {patient.fullName}
                          </div>
                          <div className="text-[11px] font-mono font-semibold text-teal-800">
                            {patient.id}
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500 shrink-0">
                          Couv. {patient.coverageRate}%
                        </span>
                      </div>

                      <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <PatientBarcodeBars code={barcode} height={24} />
                          <div className="text-[11px] font-mono tabular-nums text-slate-600 mt-0.5 tracking-wider">
                            {barcode}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 shrink-0">
                          <UserCheck className="w-3.5 h-3.5" />
                          Scanner
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 text-xs text-slate-600 shrink-0">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            <span>Compatible douchette code barre USB / Bluetooth (Entrée auto)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
