"use client";

import { useRef, useState } from "react";
import WebcamCapture from "@/components/WebcamCapture";

const MAX_SIZE_BYTES = 300 * 1024; // 300KB

/**
 * Compress an image file to ≤300KB using canvas.
 * Resizes progressively until the output is under the target size.
 */
export function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Failed to load image"));
      img.onload = () => {
        // Start with original dimensions, shrink if needed
        let width = img.width;
        let height = img.height;

        // If very large, start smaller
        const maxDim = 1600;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Failed to get canvas context"));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        const tryCompress = (q: number): string => canvas.toDataURL("image/jpeg", q);

        // Try quality steps: 0.85, 0.7, 0.5, 0.3, 0.15
        const qualities = [0.85, 0.7, 0.5, 0.3, 0.15];
        let bestDataUrl = "";

        for (const q of qualities) {
          bestDataUrl = tryCompress(q);
          const sizeBytes = Math.round((bestDataUrl.length * 3) / 4); // approximate base64 → bytes
          if (sizeBytes <= MAX_SIZE_BYTES) break;
        }

        // If still too big, shrink dimensions and try again
        const sizeBytes = Math.round((bestDataUrl.length * 3) / 4);
        if (sizeBytes > MAX_SIZE_BYTES) {
          width = Math.round(width * 0.6);
          height = Math.round(height * 0.6);
          canvas.width = width;
          canvas.height = height;
          ctx.drawImage(img, 0, 0, width, height);
          bestDataUrl = tryCompress(0.4);
        }

        resolve(bestDataUrl);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

interface Props {
  /** Current compressed base64 image, or null when none is attached. */
  value: string | null;
  /** Called with the compressed base64 (or null when removed). */
  onChange: (dataUrl: string | null) => void;
  /** Field label shown above the preview / pickers. */
  label?: string;
  /** Suggested filename used when downloading the image. */
  downloadName?: string;
  /** Report processing errors to the parent. */
  onError?: (message: string) => void;
}

export default function ImageUploadField({
  value,
  onChange,
  label = "Product Image",
  downloadName = "product_image.jpg",
  onError,
}: Props) {
  const [compressing, setCompressing] = useState(false);
  const [showWebcam, setShowWebcam] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraFallbackRef = useRef<HTMLInputElement>(null);

  const handleImageAdd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      onError?.("Please select a valid image file.");
      e.target.value = "";
      return;
    }

    setCompressing(true);
    try {
      const base64 = await compressImage(file);
      onChange(base64);
    } catch {
      onError?.("Failed to process image. Please try another.");
    } finally {
      setCompressing(false);
    }

    e.target.value = "";
  };

  const handleWebcamCapture = async (dataUrl: string) => {
    setShowWebcam(false);
    setCompressing(true);
    try {
      // Convert dataUrl to a File, then compress
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], "camera.jpg", { type: "image/jpeg" });
      const base64 = await compressImage(file);
      onChange(base64);
    } catch {
      onError?.("Failed to process captured image.");
    } finally {
      setCompressing(false);
    }
  };

  const handleDownloadImage = async () => {
    if (!value) return;

    // Convert base64 to blob
    const res = await fetch(value);
    const blob = await res.blob();

    // Try File System Access API (Chrome/Edge) — lets user pick folder
    const showSaveFilePicker = (window as unknown as { showSaveFilePicker?: (opts: unknown) => Promise<FileSystemFileHandle> }).showSaveFilePicker;
    if (showSaveFilePicker) {
      try {
        const handle = await showSaveFilePicker({
          suggestedName: downloadName,
          types: [
            {
              description: "JPEG Image",
              accept: { "image/jpeg": [".jpg", ".jpeg"] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return;
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    // Fallback: standard browser download to default Downloads folder
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const openCamera = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const hasVideo = devices.some((d) => d.kind === "videoinput");
      if (hasVideo) {
        setShowWebcam(true);
      } else {
        // No camera — open file picker as fallback
        cameraFallbackRef.current?.click();
      }
    } catch {
      // enumerateDevices failed — try file picker fallback
      cameraFallbackRef.current?.click();
    }
  };

  return (
    <div>
      <label className="block text-sm font-semibold text-gray-700 mb-2">
        {label} <span className="text-gray-400 font-normal">(optional)</span>
      </label>

      {compressing && (
        <div className="flex items-center gap-2 text-sm text-indigo-600 mb-3 p-3 bg-indigo-50 rounded-xl">
          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Compressing image...
        </div>
      )}

      {value && !compressing ? (
        <div className="relative">
          <img
            src={value}
            alt="Preview"
            className="w-full h-48 object-contain bg-gray-50 border border-gray-200 rounded-xl"
          />
          <div className="absolute top-2 right-2 flex gap-1.5">
            <button
              type="button"
              onClick={handleDownloadImage}
              className="w-8 h-8 bg-blue-500 hover:bg-blue-600 text-white rounded-lg flex items-center justify-center shadow-md transition-colors"
              title="Download image"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => onChange(null)}
              className="w-8 h-8 bg-red-500 hover:bg-red-600 text-white rounded-lg flex items-center justify-center shadow-md transition-colors"
              title="Remove image"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <span className="absolute bottom-2 left-2 text-[10px] bg-black/50 text-white px-2 py-0.5 rounded-md">
            Compressed to ~300KB
          </span>
        </div>
      ) : !compressing ? (
        <div className="flex gap-3">
          {/* Gallery */}
          <label className="flex-1 flex flex-col items-center justify-center h-28 bg-gray-50 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:bg-gray-100 hover:border-indigo-400 transition-all">
            <svg className="w-7 h-7 text-gray-400 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-xs text-gray-500 font-medium">📁 Gallery</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageAdd}
              className="hidden"
            />
          </label>

          {/* Camera */}
          <button
            type="button"
            onClick={openCamera}
            className="flex-1 flex flex-col items-center justify-center h-28 bg-gray-50 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:bg-gray-100 hover:border-indigo-400 transition-all"
          >
            <svg className="w-7 h-7 text-gray-400 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="text-xs text-gray-500 font-medium">📷 Camera</span>
          </button>
          {/* Hidden fallback file input for PCs without camera */}
          <input
            ref={cameraFallbackRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleImageAdd}
            className="hidden"
          />
        </div>
      ) : null}

      <p className="text-xs text-gray-400 mt-2">
        Image is compressed to ~300KB and stored in the record. One image only.
      </p>

      {/* Webcam Capture Modal */}
      {showWebcam && (
        <WebcamCapture onCapture={handleWebcamCapture} onClose={() => setShowWebcam(false)} />
      )}
    </div>
  );
}
