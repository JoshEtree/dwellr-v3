import React, { useRef, useState } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import type { Hostel } from "@/data/types";
import { deleteStoredPhoto, saveHostelPhotoFile, useHostelGallery } from "@/lib/photos";

interface PhotoManagerProps {
  hostel: Hostel;
  onPhotoAdded: (photoId: string) => void;
  onPhotoRemoved: (photoId: string) => void;
  onToast: (message: string, tone?: "ok" | "err" | "info") => void;
}

export function PhotoManager({
  hostel,
  onPhotoAdded,
  onPhotoRemoved,
  onToast,
}: PhotoManagerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const gallery = useHostelGallery(hostel);

  async function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setUploading(true);
    let added = 0;
    try {
      for (const file of files) {
        if (!file.type.startsWith("image/")) continue;
        const stored = await saveHostelPhotoFile(hostel.id, file);
        onPhotoAdded(stored.id);
        added += 1;
      }
      if (added > 0) {
        onToast(`Saved ${added} compressed photo${added > 1 ? "s" : ""}`, "ok");
      } else {
        onToast("Please choose a valid image file", "err");
      }
    } catch {
      onToast("Could not process selected photo", "err");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleRemoveCustom(photoId: string) {
    try {
      await deleteStoredPhoto(photoId);
    } catch {
      // Remove reference even if IndexedDB entry was already cleared
    }
    onPhotoRemoved(photoId);
    onToast("Photo removed", "info");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-stone-900">Hostel Photos</h4>
          <p className="text-xs text-stone-500">
            Resized on-device to 1280px JPEG (0.8) + 640px preview and stored in IndexedDB.
          </p>
        </div>

        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFilesSelected}
            className="sr-only"
            id={`photo-upload-${hostel.id}`}
          />
          <label
            htmlFor={`photo-upload-${hostel.id}`}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            {uploading ? <Upload className="h-4 w-4 animate-bounce" /> : <ImagePlus className="h-4 w-4" />}
            <span>{uploading ? "Processing..." : "Add photos"}</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {gallery.map((item, idx) => (
          <div
            key={item.id}
            className="group relative overflow-hidden rounded-xl border border-stone-200 bg-stone-100"
          >
            <img
              src={item.previewSrc}
              alt={`${hostel.name} view ${idx + 1}`}
              referrerPolicy="no-referrer"
              className="aspect-[4/3] w-full object-cover"
            />
            <div className="flex items-center justify-between bg-white px-2.5 py-2 text-xs text-stone-600">
              <span>{item.isCustom ? "Uploaded" : "Default photo"}</span>
              {item.isCustom && (
                <button
                  type="button"
                  onClick={() => handleRemoveCustom(item.id)}
                  aria-label={`Remove uploaded photo ${idx + 1}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 transition-colors hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
