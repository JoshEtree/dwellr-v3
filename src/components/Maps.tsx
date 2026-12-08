import React, { useState } from "react";
import { Crosshair, ExternalLink, MapPin } from "lucide-react";
import type { Hostel } from "@/data/types";

interface HostelMapProps {
  lat: number;
  lng: number;
  label: string;
  heightClass?: string;
}

export function googleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function HostelMap({
  lat,
  lng,
  label,
  heightClass = "h-52",
}: HostelMapProps) {
  const embedUrl = `https://maps.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}&z=16&output=embed`;

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
      <div className={`relative w-full ${heightClass}`}>
        <iframe
          title={`Map showing ${label}`}
          src={embedUrl}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="h-full w-full border-0"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-white px-3.5 py-2.5 text-xs text-stone-600">
        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
          <MapPin className="h-3.5 w-3.5 text-brand" />
          {lat.toFixed(4)}, {lng.toFixed(4)}
        </span>
        <a
          href={googleMapsUrl(lat, lng)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[36px] items-center gap-1.5 font-medium text-brand hover:underline"
        >
          <span>Open in Google Maps</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}

interface LocationEditorProps {
  hostel: Hostel;
  onSave: (patch: {
    address: string;
    landmark: string;
    walkMinutesToGctu: number;
    lat: number;
    lng: number;
  }) => void;
  onToast: (message: string, tone?: "ok" | "err" | "info") => void;
}

export function LocationEditor({ hostel, onSave, onToast }: LocationEditorProps) {
  const [address, setAddress] = useState(hostel.address);
  const [landmark, setLandmark] = useState(hostel.landmark);
  const [walkMins, setWalkMins] = useState(String(hostel.walkMinutesToGctu));
  const [latStr, setLatStr] = useState(String(hostel.lat));
  const [lngStr, setLngStr] = useState(String(hostel.lng));
  const [locating, setLocating] = useState(false);

  // Sync form fields when switching hostels
  React.useEffect(() => {
    setAddress(hostel.address);
    setLandmark(hostel.landmark);
    setWalkMins(String(hostel.walkMinutesToGctu));
    setLatStr(String(hostel.lat));
    setLngStr(String(hostel.lng));
  }, [hostel.id, hostel.address, hostel.landmark, hostel.walkMinutesToGctu, hostel.lat, hostel.lng]);

  function handleUseGps() {
    if (!("geolocation" in navigator)) {
      onToast("Geolocation is not supported in this browser", "err");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatStr(pos.coords.latitude.toFixed(6));
        setLngStr(pos.coords.longitude.toFixed(6));
        setLocating(false);
        onToast("Captured GPS coordinates", "ok");
      },
      () => {
        setLocating(false);
        onToast("Could not read device location", "err");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const lat = Number(latStr);
    const lng = Number(lngStr);
    const walk = Math.max(1, Math.round(Number(walkMins) || 10));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      onToast("Enter valid numeric latitude and longitude", "err");
      return;
    }
    onSave({
      address: address.trim() || hostel.address,
      landmark: landmark.trim() || hostel.landmark,
      walkMinutesToGctu: walk,
      lat,
      lng,
    });
    onToast("Location pin updated", "ok");
  }

  const parsedLat = Number(latStr);
  const parsedLng = Number(lngStr);
  const validCoords = Number.isFinite(parsedLat) && Number.isFinite(parsedLng);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-stone-900">Location & Walking Distance</h4>
          <p className="text-xs text-stone-500">
            Update pin coordinates for GCTU students around {hostel.area}.
          </p>
        </div>
        <button
          type="button"
          onClick={handleUseGps}
          disabled={locating}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-60"
        >
          <Crosshair className="h-4 w-4 text-brand" />
          <span>{locating ? "Locating..." : "Use device GPS"}</span>
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-stone-700">Street address</span>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-900"
            required
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-stone-700">Nearby landmark</span>
          <input
            type="text"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-900"
            required
          />
        </label>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-stone-700">Walk to GCTU (mins)</span>
          <input
            type="number"
            min={1}
            max={60}
            value={walkMins}
            onChange={(e) => setWalkMins(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-3 font-mono text-sm text-stone-900 tabular-nums"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-stone-700">Latitude</span>
          <input
            type="text"
            inputMode="decimal"
            value={latStr}
            onChange={(e) => setLatStr(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-3 font-mono text-sm text-stone-900 tabular-nums"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-stone-700">Longitude</span>
          <input
            type="text"
            inputMode="decimal"
            value={lngStr}
            onChange={(e) => setLngStr(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-3 font-mono text-sm text-stone-900 tabular-nums"
          />
        </label>
      </div>

      {validCoords && <HostelMap lat={parsedLat} lng={parsedLng} label={hostel.name} heightClass="h-44" />}

      <div className="flex justify-end">
        <button
          type="submit"
          className="min-h-[44px] rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
        >
          Save location
        </button>
      </div>
    </form>
  );
}
