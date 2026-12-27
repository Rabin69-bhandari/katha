
"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  ImagePlus,
  X,
  CheckCircle2,
  Printer,
  Scissors,
  Download,
  Loader2,
  Sun,
  RotateCcw,
} from "lucide-react";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const DEFAULT_BRIGHTNESS = 1;

const positions = [
  { left: "10%", top: "3%" },
  { left: "40%", top: "3%" },
  { left: "10%", top: "25%" },
  { left: "40%", top: "25%" },
];

export default function PhotoUploader() {
  const [photos, setPhotos] = useState([
    null,
    null,
    null,
    null,
  ]);

  const [brightness, setBrightness] = useState(
    DEFAULT_BRIGHTNESS
  );

  const [error, setError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  const photosRef = useRef(photos);
  photosRef.current = photos;

  const selectedCount = photos.filter(Boolean).length;

  // Clean up preview URLs when component unmounts.
  useEffect(() => {
    return () => {
      photosRef.current.forEach((photo) => {
        if (photo?.preview) {
          URL.revokeObjectURL(photo.preview);
        }
      });
    };
  }, []);

  function handlePhotoChange(index, file) {
    setError("");
    setDownloadError("");

    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Please upload JPG, PNG or WebP images.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Each photo must be smaller than 10 MB.");
      return;
    }

    const preview = URL.createObjectURL(file);

    setPhotos((currentPhotos) => {
      const updatedPhotos = [...currentPhotos];

      if (updatedPhotos[index]?.preview) {
        URL.revokeObjectURL(updatedPhotos[index].preview);
      }

      updatedPhotos[index] = { file, preview };

      return updatedPhotos;
    });
  }

  function removePhoto(index) {
    setPhotos((currentPhotos) => {
      const updatedPhotos = [...currentPhotos];

      if (updatedPhotos[index]?.preview) {
        URL.revokeObjectURL(updatedPhotos[index].preview);
      }

      updatedPhotos[index] = null;

      return updatedPhotos;
    });

    setError("");
    setDownloadError("");
  }

  function resetBrightness() {
    setBrightness(DEFAULT_BRIGHTNESS);
  }

  async function handleDownload() {
    setError("");
    setDownloadError("");

    if (selectedCount !== 4) {
      setError(
        "Please upload all four photos before downloading."
      );
      return;
    }

    try {
      setIsGenerating(true);

      // 1. Prepare secure uploads
      const prepareResponse = await fetch(
        "/api/production/upload",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contentTypes: photos.map(
              (photo) => photo.file.type
            ),
          }),
        }
      );

      const prepareResult = await prepareResponse.json();

      if (!prepareResponse.ok) {
        throw new Error(
          prepareResult.error ||
            "Unable to prepare photo uploads."
        );
      }

      // 2. Upload original photos to Supabase
      const { createClient } = await import(
        "@/lib/supabase/client"
      );

      const supabase = createClient();

      const photoPaths = [];

      for (let index = 0; index < 4; index++) {
        const photo = photos[index];
        const upload = prepareResult.uploads[index];

        const { data, error } = await supabase.storage
          .from("katha-production")
          .uploadToSignedUrl(
            upload.path,
            upload.token,
            photo.file
          );

        if (error) {
          throw new Error(
            `Photo ${index + 1} upload failed: ${error.message}`
          );
        }

        photoPaths.push(data.path);
      }

      // 3. Generate print sheet with brightness value
      const response = await fetch(
        "/api/production/generate",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            jobId: prepareResult.jobId,
            photoPaths,
            brightness,
          }),
        }
      );

      if (!response.ok) {
        const result = await response
          .json()
          .catch(() => ({}));

        throw new Error(
          result.error ||
            "Failed to generate print sheet."
        );
      }

      // 4. Download generated JPEG
      const blob = await response.blob();

      const downloadUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = downloadUrl;
      link.download = "Katha.jpg";

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(
        () => URL.revokeObjectURL(downloadUrl),
        1000
      );

    } catch (err) {
      console.error(err);

      setDownloadError(
        err.message ||
          "Something went wrong while generating the JPEG."
      );
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="space-y-8">

      {/* PHOTO UPLOAD */}

      <div className="space-y-5">

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Customer Photos
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Upload four photos for this keychain.
            </p>
          </div>

          <span className="rounded-full bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700">
            {selectedCount}/4 uploaded
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {photos.map((photo, index) => (
            <div key={index} className="space-y-2">

              <div className="relative">
                <label
                  htmlFor={`photo-${index}`}
                  className={`relative flex aspect-[2/3] cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition ${
                    photo
                      ? "border-gray-200 bg-gray-50"
                      : "border-gray-300 bg-gray-50 hover:border-gray-500 hover:bg-gray-100"
                  }`}
                >
                  {photo ? (
                    <img
                      src={photo.preview}
                      alt={`Customer photo ${index + 1}`}
                      className="h-full w-full object-contain"
                      style={{
                        filter: `brightness(${brightness})`,
                      }}
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-3 p-3 text-center">
                      <ImagePlus
                        size={30}
                        className="text-gray-400"
                      />

                      <div>
                        <p className="text-sm font-medium text-gray-700">
                          Upload Photo
                        </p>

                        <p className="mt-1 text-xs text-gray-400">
                          JPG, PNG, WebP
                        </p>
                      </div>
                    </div>
                  )}
                </label>

                <input
                  id={`photo-${index}`}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    handlePhotoChange(
                      index,
                      event.target.files?.[0]
                    );

                    event.target.value = "";
                  }}
                />

                {photo && (
                  <>
                    <div className="absolute left-2 top-2 rounded-full bg-white p-1 shadow">
                      <CheckCircle2
                        size={18}
                        className="text-green-600"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => removePhoto(index)}
                      className="absolute right-2 top-2 rounded-full bg-white p-2 shadow transition hover:bg-red-50"
                      aria-label={`Remove photo ${index + 1}`}
                    >
                      <X size={16} className="text-red-500" />
                    </button>
                  </>
                )}
              </div>

              <p className="text-center text-sm font-medium text-gray-700">
                Photo {index + 1}
              </p>

              {photo && (
                <p className="truncate text-center text-xs text-gray-400">
                  {photo.file.name}
                </p>
              )}
            </div>
          ))}
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between rounded-lg bg-gray-50 p-4">
          <div>
            <p className="text-sm font-medium text-gray-800">
              {selectedCount === 4
                ? "All photos uploaded!"
                : "Photos required"}
            </p>

            <p className="mt-1 text-xs text-gray-500">
              {selectedCount} of 4 photos selected.
              Maximum 10 MB per photo.
            </p>
          </div>

          <span className="text-sm font-semibold text-gray-700">
            {selectedCount}/4
          </span>
        </div>
      </div>


      {/* BRIGHTNESS CONTROLLER */}

      <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-5">

        <div className="flex items-center justify-between">

          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-amber-50 p-2.5">
              <Sun size={21} className="text-amber-500" />
            </div>

            <div>
              <h3 className="text-base font-semibold text-gray-900">
                Photo Brightness
              </h3>

              <p className="text-xs text-gray-500">
                Adjust all four customer photos.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={resetBrightness}
            disabled={brightness === DEFAULT_BRIGHTNESS}
            className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw size={13} />
            Reset
          </button>

        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-500">
            Brightness level
          </span>

          <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-sm font-bold text-amber-700">
            {Math.round(brightness * 100)}%
          </span>
        </div>

        <input
          type="range"
          min="0.8"
          max="1.3"
          step="0.01"
          value={brightness}
          onChange={(event) =>
            setBrightness(Number(event.target.value))
          }
          className="h-2 w-full cursor-pointer accent-amber-500"
        />

        <div className="flex justify-between text-xs text-gray-400">
          <span>80% · Darker</span>
          <span>100% · Original</span>
          <span>130% · Brighter</span>
        </div>

        <div className="rounded-lg bg-gray-50 p-3">
          <p className="text-xs text-gray-600">
            <strong>Live preview enabled.</strong> Changes are
            visible on all uploaded photos and will be applied
            by the backend during production.
          </p>
        </div>

      </div>


      {/* 4R SHEET PREVIEW */}

      <div className="border-t border-gray-200 pt-7">

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Print Sheet Preview
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Arrange customer photos and activation card on a 4R sheet.
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Printer size={17} />
            4R · 4 × 6 inches
          </div>

        </div>

        <div className="mt-6 flex flex-col items-center rounded-xl bg-gray-50 p-5">

          {/* SHEET PREVIEW */}

          <div
            className="relative w-full max-w-[360px] overflow-hidden border border-gray-300 bg-white shadow-md"
            style={{ aspectRatio: "2 / 3" }}
          >

            {positions.map((position, index) => {
              const photo = photos[index];

              return (
                <div
                  key={index}
                  className="absolute overflow-hidden border border-gray-400 bg-gray-50"
                  style={{
                    ...position,
                    width: "19.67%",
                    height: "19.67%",
                  }}
                >
                  {photo ? (
                    <img
                      src={photo.preview}
                      alt={`Print photo ${index + 1}`}
                      className="h-full w-full object-cover"
                      style={{
                        filter: `brightness(${brightness})`,
                      }}
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-1">
                      <ImagePlus
                        size={17}
                        className="text-gray-300"
                      />

                      <span className="text-[9px] text-gray-400">
                        Photo {index + 1}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}

            {/* FIRST KATHA CARD */}

            <div
              className="absolute overflow-hidden border border-dashed border-gray-400 bg-gray-50 p-2"
              style={{
                left: "5%",
                top: "47%",
                width: "90%",
                height: "25%",
              }}
            >
              <Image
                src="/images/Katha1.png"
                alt="Katha Brand Card"
                width={1200}
                height={600}
                className="h-full w-full object-fill"
              />
            </div>

            {/* SECOND KATHA CARD */}

            <div
              className="absolute overflow-hidden border border-dashed border-gray-400 bg-gray-50 p-2"
              style={{
                left: "7%",
                top: "73%",
                width: "85%",
                height: "25%",
              }}
            >
              <Image
                src="/images/Katha2.png"
                alt="Katha Activation Card Back"
                width={1200}
                height={600}
                className="h-full w-full object-fill"
              />
            </div>

          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs text-gray-500">
            <span className="flex items-center gap-1.5">
              <Scissors size={14} />
              Dashed lines indicate cutting boundaries
            </span>
          </div>

          <div className="mt-4 grid w-full max-w-[360px] grid-cols-2 gap-3">

            <div className="rounded-lg border border-gray-200 bg-white p-3">
              <p className="text-xs text-gray-500">
                Sheet size
              </p>

              <p className="mt-1 text-sm font-semibold text-gray-900">
                1200 × 1800 px
              </p>
            </div>

            <div className="rounded-lg border border-gray-200 bg-white p-3">
              <p className="text-xs text-gray-500">
                Print resolution
              </p>

              <p className="mt-1 text-sm font-semibold text-gray-900">
                300 DPI
              </p>
            </div>

          </div>


          {/* DOWNLOAD BUTTON */}

          <div className="mt-6 w-full max-w-[360px]">

            <button
              type="button"
              onClick={handleDownload}
              disabled={selectedCount !== 4 || isGenerating}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-gray-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {isGenerating ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Generating JPEG...
                </>
              ) : (
                <>
                  <Download size={18} />
                  Download Print Sheet
                </>
              )}
            </button>

            {downloadError && (
              <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
                {downloadError}
              </p>
            )}

            <p className="mt-2 text-center text-xs text-gray-400">
              Download your print-ready JPEG file.
            </p>

          </div>

        </div>

        <p className="mt-3 text-xs text-gray-400">
          The downloaded file contains your customer photos,
          Katha cards and activation code. Test final cutting
          dimensions with your photo lab.
        </p>

      </div>

    </div>
  );
}
