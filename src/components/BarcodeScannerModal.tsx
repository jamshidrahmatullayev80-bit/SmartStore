import React, { useEffect, useRef, useState } from 'react';
import { Flashlight, ScanBarcode, X } from 'lucide-react';

interface BarcodeScannerModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onDetected: (barcode: string) => boolean | void;
  onTestScan?: () => void;
  testButtonLabel?: string;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  title = '60 FPS Shtrix-kod Skaner',
  subtitle = 'Shtrix-kodni ramka ichiga tuting',
  onClose,
  onDetected,
  onTestScan,
  testButtonLabel = 'Test Skan',
}) => {
  const [torchOn, setTorchOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setTorchOn(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setManualCode('');
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let lastHandledCode = '';
    let lastHandledAt = 0;

    async function startCamera() {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Brauzer kamera skanerini qo'llab-quvvatlamaydi. Shtrix-kodni pastda kiriting.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', frameRate: { ideal: 60 } },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const DetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts?: { formats: string[] }) => {
              detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
            };
          }
        ).BarcodeDetector;

        if (!DetectorCtor) {
          setCameraError(
            "Ushbu brauzerda avtomatik kamera skaneri yo'q. Shtrix-kodni pastdagi maydonga kiriting."
          );
          return;
        }

        const detector = new DetectorCtor({
          formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'upc_a', 'upc_e', 'itf'],
        });

        const tick = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0 && codes[0].rawValue) {
                const raw = codes[0].rawValue.trim();
                const now = Date.now();
                if (raw && (raw !== lastHandledCode || now - lastHandledAt > 1600)) {
                  lastHandledCode = raw;
                  lastHandledAt = now;
                  const handled = onDetectedRef.current(raw);
                  if (handled !== false) {
                    return;
                  }
                }
              }
            }
          } catch {
            // ignore frame decode errors
          }
          rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
      } catch {
        setCameraError("Kamera ruxsati berilmadi yoki kamera topilmadi.");
      }
    }

    void startCamera();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [open]);

  if (!open) return null;

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as unknown as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setCameraError("Ushbu qurilmada fonar (torch) qo'llab-quvvatlanmaydi.");
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = manualCode.trim();
    if (!code) return;
    const handled = onDetected(code);
    if (handled !== false) {
      setManualCode('');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#0f1629] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <ScanBarcode className="h-5 w-5 text-cyan-400" />
            <div>
              <h3 className="font-display text-sm font-bold text-white">{title}</h3>
              <p className="text-[11px] text-slate-400">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Yopish"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative aspect-[4/3] bg-black">
          <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-36 w-64 rounded-2xl border-2 border-cyan-400/80 shadow-[0_0_25px_rgba(34,211,238,0.4)]">
              <div className="mt-16 h-0.5 w-full animate-pulse bg-emerald-400" />
            </div>
          </div>
          {cameraError && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 p-6 text-center text-xs text-slate-300">
              {cameraError}
            </div>
          )}
        </div>

        <div className="space-y-3 p-3.5">
          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Yoki shtrix-kodni kiriting..."
              className="h-10 flex-1 rounded-xl border border-white/10 bg-slate-950 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              className="h-10 shrink-0 rounded-xl bg-cyan-500/20 border border-cyan-400/30 px-3 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
            >
              Tasdiqlash
            </button>
          </form>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={toggleTorch}
              className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition ${
                torchOn
                  ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                  : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              <Flashlight className="h-4 w-4" />
              <span>{torchOn ? 'Fonar: YOQILGAN' : 'Fonar'}</span>
            </button>
            {onTestScan && (
              <button
                type="button"
                onClick={onTestScan}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                <ScanBarcode className="h-4 w-4" />
                <span>{testButtonLabel}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
