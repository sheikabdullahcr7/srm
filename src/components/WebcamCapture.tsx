"use client";

import { useState, useRef, useEffect, useCallback } from "react";

interface WebcamCaptureProps {
  onCapture: (dataUrl: string) => void;
  onClose: () => void;
}

interface CameraDevice {
  device: MediaDeviceInfo;
  label: string;
}

export default function WebcamCapture({ onCapture, onClose }: WebcamCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const fileFallbackRef = useRef<HTMLInputElement>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  /**
   * Enumerate cameras (asking for permission first, because labels are only
   * populated once it is granted) and return what was found so the caller can
   * open the first one.
   */
  const discoverCameras = useCallback(async (): Promise<CameraDevice[]> => {
    try {
      const tempStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      tempStream.getTracks().forEach((t) => t.stop());

      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter((d) => d.kind === "videoinput");

      if (videoDevices.length === 0) {
        setCameras([]);
        return [];
      }

      const mapped: CameraDevice[] = videoDevices.map((d, i) => ({
        device: d,
        label: d.label || `Camera ${i + 1}`,
      }));

      setCameras(mapped);
      // Keep a device the user already chose; otherwise preselect the first.
      setSelectedDeviceId((prev) => (prev && mapped.some((c) => c.device.deviceId === prev) ? prev : mapped[0].device.deviceId));
      return mapped;
    } catch {
      // Permission denied or no media devices — the caller falls back to upload
      setCameras([]);
      return [];
    }
  }, []);

  // Start camera with a specific device ID
  const startCamera = useCallback(async (deviceId?: string) => {
    stopStream();
    setLoading(true);
    setError(null);

    try {
      let stream: MediaStream;

      if (deviceId) {
        // Use specific device — no facingMode, just deviceId
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: deviceId } },
            audio: false,
          });
        } catch {
          // Fallback: try without exact
          stream = await navigator.mediaDevices.getUserMedia({
            video: { deviceId },
            audio: false,
          });
        }
      } else {
        // No specific device — try progressively simpler constraints
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          });
        } catch {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          } catch {
            throw new Error("NotAllowedError");
          }
        }
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setLoading(false);
      setError(null);

      // Re-enumerate to get labels now that we have permission
      if (cameras.length === 0) {
        discoverCameras();
      }
    } catch (err: unknown) {
      setLoading(false);
      const name = (err as { name?: string }).name;

      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setError("Camera permission was denied. Please allow camera access in your browser and try again.");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setError("No camera found. Use the upload button below to select a photo.");
      } else if (name === "NotReadableError" || name === "TrackStartError") {
        setError("Camera is in use by another app. Close other camera apps and try again.");
      } else {
        setError("Could not access camera. Use the upload button below.");
      }
    }
  }, [stopStream, cameras.length, discoverCameras]);

  /*
   * On mount, discover the cameras and open the first one.
   *
   * Starting the stream from the effect that watched `selectedDeviceId` used to
   * require a "selected" placeholder value just to stop it firing before the
   * device list arrived; opening the camera where the device is chosen (here and
   * in the two switch handlers) removes the placeholder entirely.
   */
  useEffect(() => {
    (async () => {
      const devices = await discoverCameras();
      if (devices[0]) startCamera(devices[0].device.deviceId);
    })();
    return () => { stopStream(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Only mirror for front-facing built-in cameras (not external USB)
    const selected = cameras.find((c) => c.device.deviceId === selectedDeviceId);
    const isFrontFacing = selected && /front|user|facetime|webcam/i.test(selected.label) && !/usb|external|hd camera/i.test(selected.label);
    if (isFrontFacing) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
    stopStream();
    onCapture(dataUrl);
  };

  const handleCameraSwitch = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newId = e.target.value;
    setSelectedDeviceId(newId);
    startCamera(newId);
  };

  const handleFileFallback = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopStream();
    const reader = new FileReader();
    reader.onload = (ev) => {
      onCapture(ev.target?.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const selectedLabel = cameras.find((c) => c.device.deviceId === selectedDeviceId)?.label || "Camera";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative bg-gray-900 rounded-2xl shadow-2xl max-w-lg w-full mx-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
          <h3 className="text-white font-semibold text-sm">📸 Take Photo</h3>
          <button
            onClick={() => { stopStream(); onClose(); }}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Video preview */}
        <div className="relative bg-black aspect-video">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          <canvas ref={canvasRef} className="hidden" />

          {/* Loading state */}
          {loading && !error && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/80">
              <div className="text-center">
                <svg className="animate-spin h-8 w-8 text-indigo-400 mx-auto mb-3" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <p className="text-gray-400 text-sm">Starting camera...</p>
              </div>
            </div>
          )}

          {/* Error state */}
          {error && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-6">
              <div className="text-center">
                <svg className="w-12 h-12 text-amber-400 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <p className="text-amber-300 text-sm font-medium mb-3">{error}</p>
                <div className="flex flex-col gap-2 items-center">
                  <button
                    onClick={() => { setError(null); setLoading(true); startCamera(selectedDeviceId); }}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm rounded-lg transition-colors"
                  >
                    Try Again
                  </button>
                  <button
                    onClick={() => fileFallbackRef.current?.click()}
                    className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded-lg transition-colors flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Upload Photo Instead
                  </button>
                  <input
                    ref={fileFallbackRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileFallback}
                    className="hidden"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Corner guides when camera is working */}
          {!error && !loading && (
            <>
              <div className="absolute top-3 left-3 w-8 h-8 border-t-2 border-l-2 border-white/50 rounded-tl-lg" />
              <div className="absolute top-3 right-3 w-8 h-8 border-t-2 border-r-2 border-white/50 rounded-tr-lg" />
              <div className="absolute bottom-3 left-3 w-8 h-8 border-b-2 border-l-2 border-white/50 rounded-bl-lg" />
              <div className="absolute bottom-3 right-3 w-8 h-8 border-b-2 border-r-2 border-white/50 rounded-br-lg" />
            </>
          )}
        </div>

        {/* Camera selector — only shown if multiple cameras */}
        {cameras.length > 1 && (
          <div className="px-4 pt-3 flex items-center gap-2">
            <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            <select
              value={selectedDeviceId}
              onChange={handleCameraSwitch}
              className="flex-1 bg-gray-800 text-white text-sm rounded-lg px-3 py-2 border border-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {cameras.map((c) => (
                <option key={c.device.deviceId} value={c.device.deviceId}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center justify-center gap-6 px-4 py-4 bg-gray-900">
          {/* Switch camera (only if multiple) */}
          {cameras.length > 1 ? (
            <button
              onClick={() => {
                const currentIdx = cameras.findIndex((c) => c.device.deviceId === selectedDeviceId);
                const nextIdx = (currentIdx + 1) % cameras.length;
                const nextId = cameras[nextIdx].device.deviceId;
                setSelectedDeviceId(nextId);
                startCamera(nextId);
              }}
              className="w-12 h-12 flex items-center justify-center rounded-full bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white transition-colors"
              title={`Switch camera (current: ${selectedLabel})`}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          ) : (
            <div className="w-12 h-12" />
          )}

          {/* Capture button */}
          <button
            onClick={handleCapture}
            disabled={loading || !!error}
            className="w-16 h-16 flex items-center justify-center rounded-full bg-white hover:bg-gray-200 disabled:bg-gray-600 disabled:cursor-not-allowed transition-all shadow-lg ring-4 ring-white/30"
            title="Take photo"
          >
            <div className="w-12 h-12 rounded-full border-2 border-gray-900" />
          </button>

          {/* Close */}
          <button
            onClick={() => { stopStream(); onClose(); }}
            className="w-12 h-12 flex items-center justify-center rounded-full bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white transition-colors"
            title="Cancel"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
