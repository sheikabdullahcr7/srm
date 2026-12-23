"use client";

import { useEffect, useRef, useState } from "react";
import type { Html5Qrcode as Html5QrcodeInstance } from "html5-qrcode";

interface BarcodeScannerProps {
  onScan: (decodedText: string) => void;
  onClose: () => void;
}

export default function BarcodeScanner({ onScan, onClose }: BarcodeScannerProps) {
  const scannerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(true);
  const scannerInstanceRef = useRef<Html5QrcodeInstance | null>(null);
  const isRunningRef = useRef(false);

  /*
   * The parent hands over a fresh closure on every render, so these live in
   * refs and the effect below runs exactly once per mount. With `onScan` and
   * `onClose` in the dependency array, any parent re-render — a message being
   * set, an image finishing its compression, a keystroke — tore the camera down
   * and started it again, which made the viewfinder flicker.
   */
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onScanRef.current = onScan;
    onCloseRef.current = onClose;
  }, [onScan, onClose]);

  useEffect(() => {
    let mounted = true;

    const startScanner = async () => {
      if (!scannerRef.current) return;

      try {
        const { Html5Qrcode } = await import("html5-qrcode");

        if (!mounted || !scannerRef.current) return;

        const scanner = new Html5Qrcode("barcode-reader");
        scannerInstanceRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
          },
          (decodedText: string) => {
            if (!mounted) return;
            isRunningRef.current = false;
            scanner.stop().catch(() => {});
            onScanRef.current(decodedText);
            onCloseRef.current();
          },
          () => {} // Ignore per-frame decode failures
        );
        isRunningRef.current = true;
      } catch (err: unknown) {
        if (mounted) {
          const message = err instanceof Error ? err.message : "";
          setError(message || "Failed to start camera. Please check permissions.");
          setScanning(false);
        }
      }
    };

    startScanner();

    return () => {
      mounted = false;
      const scanner = scannerInstanceRef.current;
      scannerInstanceRef.current = null;
      if (!scanner) return;
      const wasRunning = isRunningRef.current;
      isRunningRef.current = false;
      // clear() throws while start() is still resolving, and stop() throws when
      // the scanner is already stopped — both are expected on a quick unmount.
      try {
        if (wasRunning) {
          scanner.stop().catch(() => {});
        }
        scanner.clear();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Scan Barcode / QR</h3>
            <p className="text-sm text-gray-500 mt-1">Point camera at IMEI barcode</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scanner viewport */}
        <div className="px-6 pb-6">
          {error ? (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-center">
              <svg className="w-10 h-10 text-red-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              <p className="text-sm text-red-600 font-medium">{error}</p>
              <button
                onClick={onClose}
                className="mt-3 px-4 py-2 bg-red-100 hover:bg-red-200 text-red-700 text-sm font-semibold rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          ) : (
            <div className="relative">
              <div
                id="barcode-reader"
                ref={scannerRef}
                className="rounded-xl overflow-hidden bg-gray-900"
                style={{ minHeight: "250px" }}
              />
              {scanning && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-48 h-48 border-2 border-red-500 rounded-lg opacity-50">
                    <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-red-500 rounded-tl-lg" />
                    <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-red-500 rounded-tr-lg" />
                    <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-red-500 rounded-bl-lg" />
                    <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-red-500 rounded-br-lg" />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Manual entry fallback */}
          <div className="mt-4 text-center">
            <p className="text-xs text-gray-400 mb-2">Or enter IMEI manually:</p>
            <button
              onClick={onClose}
              className="text-sm font-medium text-indigo-600 hover:text-indigo-700 underline"
            >
              Type IMEI instead
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
