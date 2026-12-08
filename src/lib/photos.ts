import { useEffect, useState } from "react";
import type { Hostel } from "@/data/types";

const DB_NAME = "dwellr_photos_db";
const STORE_NAME = "photos";
const DB_VERSION = 1;

export interface StoredPhoto {
  id: string;
  hostelId: string;
  fullBlob: Blob;
  previewBlob: Blob;
  width: number;
  height: number;
  createdAt: number;
}

function openPhotoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("hostelId", "hostelId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB unavailable"));
  });
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode image file"));
    };
    img.src = url;
  });
}

function resizeToJpegBlob(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number
): Promise<{ blob: Blob; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const ratio = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * ratio));
    const height = Math.max(1, Math.round(img.naturalHeight * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      reject(new Error("Canvas context unavailable"));
      return;
    }
    ctx.drawImage(img, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to encode JPEG"));
          return;
        }
        resolve({ blob, width, height });
      },
      "image/jpeg",
      quality
    );
  });
}

export async function saveHostelPhotoFile(hostelId: string, file: File): Promise<StoredPhoto> {
  const img = await loadImageFromFile(file);
  const full = await resizeToJpegBlob(img, 1280, 0.8);
  const preview = await resizeToJpegBlob(img, 640, 0.78);

  const record: StoredPhoto = {
    id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    hostelId,
    fullBlob: full.blob,
    previewBlob: preview.blob,
    width: full.width,
    height: full.height,
    createdAt: Date.now(),
  };

  const db = await openPhotoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to save photo"));
  });

  return record;
}

export async function getStoredPhoto(id: string): Promise<StoredPhoto | null> {
  const db = await openPhotoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve((req.result as StoredPhoto | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error("Failed to read photo"));
  });
}

export async function deleteStoredPhoto(id: string): Promise<void> {
  const db = await openPhotoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to delete photo"));
  });
}

export interface GalleryItem {
  id: string;
  src: string;
  previewSrc: string;
  isCustom: boolean;
}

export function useHostelGallery(hostel: Hostel): GalleryItem[] {
  const [customItems, setCustomItems] = useState<GalleryItem[]>([]);
  const photoIds = Array.isArray(hostel.photoIds) ? hostel.photoIds : [];
  const defaultPhotos = Array.isArray(hostel.defaultPhotos) ? hostel.defaultPhotos : [];
  const photoIdsKey = photoIds.join(",");

  useEffect(() => {
    let active = true;
    const objectUrls: string[] = [];

    async function loadCustom() {
      if (photoIds.length === 0) {
        setCustomItems([]);
        return;
      }
      const loaded: GalleryItem[] = [];
      for (const id of photoIds) {
        try {
          const rec = await getStoredPhoto(id);
          if (!rec) continue;
          const fullUrl = URL.createObjectURL(rec.fullBlob);
          const previewUrl = URL.createObjectURL(rec.previewBlob);
          objectUrls.push(fullUrl, previewUrl);
          loaded.push({
            id,
            src: fullUrl,
            previewSrc: previewUrl,
            isCustom: true,
          });
        } catch {
          // Skip unreadable records
        }
      }
      if (active) {
        setCustomItems(loaded);
      }
    }

    loadCustom();

    return () => {
      active = false;
      for (const url of objectUrls) {
        URL.revokeObjectURL(url);
      }
    };
  }, [photoIdsKey]);

  const defaults: GalleryItem[] = defaultPhotos.map((path, idx) => ({
    id: `default-${hostel.id}-${idx}`,
    src: path,
    previewSrc: path,
    isCustom: false,
  }));

  return [...customItems, ...defaults];
}
