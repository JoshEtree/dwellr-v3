import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Building2,
  ClipboardCheck,
  Compass,
  Wrench,
} from "lucide-react";
import type { ExplorePresetFilter } from "@/data/types";
import DevPanel, { DEV_SESSION_KEY, DevPinModal } from "@/components/DevPanel";
import { DriveExportModal } from "@/components/DriveExportModal";
import { Explore } from "@/components/Explore";
import { HostelDetail } from "@/components/HostelDetail";
import { ManagerPanel } from "@/components/ManagerPanel";
import { Requests } from "@/components/Requests";
import { Saved } from "@/components/Saved";
import { type ToastItem, type ToastTone, ToastViewport } from "@/components/ui";
import { deriveRequestStatus } from "@/lib/rules";
import { StoreProvider, useStore } from "@/lib/store";

type TabId = "explore" | "saved" | "requests" | "manager" | "dev";

interface NavItem {
  id: TabId;
  label: string;
}

const BASE_NAV: NavItem[] = [
  { id: "explore", label: "Explore" },
  { id: "saved", label: "Saved" },
  { id: "requests", label: "Requests" },
  { id: "manager", label: "Manager" },
];

function DwellrShell() {
  const { state } = useStore();
  const [tab, setTab] = useState<TabId>("explore");
  const [openHostelId, setOpenHostelId] = useState<string | null>(null);
  const [presetFilter, setPresetFilter] = useState<ExplorePresetFilter | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [devUnlocked, setDevUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DEV_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [driveExportOpen, setDriveExportOpen] = useState(false);

  const managerTapTimesRef = useRef<number[]>([]);
  const mainContainerRef = useRef<HTMLDivElement | null>(null);

  const toast = useCallback((message: string, tone: ToastTone = "info") => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Support #dev hash on mount and hashchange
  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === "#dev") {
        const unlocked = sessionStorage.getItem(DEV_SESSION_KEY) === "1";
        if (unlocked) {
          setDevUnlocked(true);
          setTab("dev");
        } else {
          setPinModalOpen(true);
        }
      }
    };
    handleHash();
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);

  const selectedHostel = useMemo(
    () => state.hostels.find((h) => h.id === openHostelId) ?? null,
    [state.hostels, openHostelId]
  );

  // Set inert on background container while HostelDetail is open
  useEffect(() => {
    const el = mainContainerRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    if (!el) return;
    el.inert = Boolean(selectedHostel || driveExportOpen);
  }, [selectedHostel, driveExportOpen]);

  const toPay = useMemo(() => {
    const now = Date.now();
    return state.requests.filter((r) => deriveRequestStatus(r, now) === "confirmed").length;
  }, [state.requests]);

  const visibleNav = useMemo<NavItem[]>(() => {
    if (devUnlocked) {
      return [...BASE_NAV, { id: "dev", label: "Dev" }];
    }
    return BASE_NAV;
  }, [devUnlocked]);

  function handleNavClick(id: TabId) {
    if (id === "manager" && !devUnlocked) {
      const now = Date.now();
      const recent = managerTapTimesRef.current.filter((t) => now - t <= 1400);
      recent.push(now);
      managerTapTimesRef.current = recent;
      if (recent.length >= 5) {
        managerTapTimesRef.current = [];
        setPinModalOpen(true);
      }
    }
    setTab(id);
  }

  function renderIcon(id: TabId, active: boolean) {
    const cls = `h-5 w-5 ${active ? "text-brand" : "text-stone-500"}`;
    switch (id) {
      case "explore":
        return <Compass className={cls} />;
      case "saved":
        return <Bookmark className={cls} />;
      case "requests":
        return <ClipboardCheck className={cls} />;
      case "manager":
        return <Building2 className={cls} />;
      case "dev":
        return <Wrench className={cls} />;
    }
  }

  return (
    <div className="min-h-dvh bg-cream text-stone-900">
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />

      <div ref={mainContainerRef} className="mx-auto max-w-6xl px-4 pt-5 pb-28 sm:px-6">
        <main>
          {tab === "explore" && (
            <Explore
              presetFilter={presetFilter}
              onClearPreset={() => setPresetFilter(null)}
              onOpenHostel={(id) => setOpenHostelId(id)}
              onOpenDriveExport={() => setDriveExportOpen(true)}
              onToast={toast}
            />
          )}

          {tab === "saved" && (
            <Saved
              onOpenHostel={(id) => setOpenHostelId(id)}
              onGoExplore={() => setTab("explore")}
            />
          )}

          {tab === "requests" && (
            <Requests
              onSeeSimilar={(filter) => {
                setPresetFilter(filter);
                setTab("explore");
              }}
              onGoExplore={() => setTab("explore")}
              onToast={toast}
            />
          )}

          {tab === "manager" && <ManagerPanel onToast={toast} />}

          {tab === "dev" &&
            (devUnlocked ? (
              <DevPanel
                onLocked={() => {
                  setDevUnlocked(false);
                  setTab("manager");
                }}
                toast={toast}
              />
            ) : (
              <ManagerPanel onToast={toast} />
            ))}
        </main>
      </div>

      {/* Fixed thumb-friendly bottom navigation */}
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200/90 bg-white/95 backdrop-blur-md pb-safe"
      >
        <div
          className={`mx-auto grid max-w-3xl ${
            visibleNav.length === 5 ? "grid-cols-5" : "grid-cols-4"
          }`}
        >
          {visibleNav.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? "text-brand" : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <div className="relative">
                  {renderIcon(item.id, active)}
                  {item.id === "requests" && toPay > 0 && (
                    <span
                      aria-label={`${toPay} to pay`}
                      className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ok px-1 text-[10px] font-bold text-white tabular-nums"
                    >
                      {toPay}
                    </span>
                  )}
                </div>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {selectedHostel && (
        <HostelDetail
          hostel={selectedHostel}
          onClose={() => setOpenHostelId(null)}
          onRequestCreated={() => setTab("requests")}
          onToast={toast}
        />
      )}

      <DevPinModal
        open={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        onUnlocked={() => {
          setDevUnlocked(true);
          setTab("dev");
        }}
        toast={toast}
      />

      <DriveExportModal
        open={driveExportOpen}
        onClose={() => setDriveExportOpen(false)}
        onToast={toast}
      />
    </div>
  );
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "Unexpected rendering error" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-cream p-6 text-stone-900">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-6 text-center">
            <h1 className="font-display text-lg font-bold">Something went wrong</h1>
            <p className="text-xs text-stone-600">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.removeItem("dwellr_v3_state");
                } catch {
                  // ignore
                }
                window.location.reload();
              }}
              className="min-h-[44px] rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Reset local data & reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <StoreProvider>
        <DwellrShell />
      </StoreProvider>
    </AppErrorBoundary>
  );
}
