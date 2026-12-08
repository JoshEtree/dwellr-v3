import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FolderArchive,
  LogOut,
  UploadCloud,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import { Button } from "@/components/ui";
import {
  getAccessToken,
  getCurrentAuthUser,
  googleSignIn,
  initAuth,
  logout,
} from "@/lib/driveAuth";
import {
  buildDwellrV4ZipBlob,
  type DriveFileResult,
  findExistingDriveZip,
  uploadZipToGoogleDrive,
  ZIP_FILE_NAME,
} from "@/lib/driveExport";
import { useStore } from "@/lib/store";

interface DriveExportModalProps {
  open: boolean;
  onClose: () => void;
  onToast: (message: string, tone?: "ok" | "err" | "info") => void;
}

export function DriveExportModal({ open, onClose, onToast }: DriveExportModalProps) {
  const { state } = useStore();
  const [user, setUser] = useState<User | null>(() => getCurrentAuthUser());
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getAccessToken());
  const [signingIn, setSigningIn] = useState(false);

  const [preparing, setPreparing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [zipPreview, setZipPreview] = useState<{ blob: Blob; fileCount: number } | null>(null);
  const [existingDriveFile, setExistingDriveFile] = useState<DriveFileResult | null>(null);
  const [confirmStep, setConfirmStep] = useState<"idle" | "confirming">("idle");
  const [uploadedFile, setUploadedFile] = useState<DriveFileResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const unsub = initAuth(
      (authedUser) => {
        setUser(authedUser);
        setNeedsAuth(false);
      },
      (signedOutOrNoTokenUser) => {
        setUser(signedOutOrNoTokenUser);
        setNeedsAuth(true);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!open) return;
    setError("");
    setConfirmStep("idle");
    setUploadedFile(null);

    let active = true;
    setPreparing(true);
    buildDwellrV4ZipBlob(state)
      .then((res) => {
        if (active) setZipPreview(res);
      })
      .catch(() => {
        if (active) setError("Could not build Dwellr.v4.zip archive.");
      })
      .finally(() => {
        if (active) setPreparing(false);
      });

    return () => {
      active = false;
    };
  }, [open, state]);

  if (!open) return null;

  async function handleGoogleSignIn() {
    setSigningIn(true);
    setError("");
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setNeedsAuth(false);
      onToast(`Signed in as ${result.user.email ?? "Google user"}`, "ok");
    } catch {
      setError("Google sign-in was cancelled or blocked. Please try again.");
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    await logout();
    setUser(null);
    setNeedsAuth(true);
    setConfirmStep("idle");
    setExistingDriveFile(null);
    onToast("Signed out of Google Drive", "info");
  }

  async function handleBeginDriveSave() {
    const token = getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setError("Please sign in with Google to save to Google Drive.");
      return;
    }
    setError("");
    try {
      const existing = await findExistingDriveZip(token, ZIP_FILE_NAME);
      setExistingDriveFile(existing);
      setConfirmStep("confirming");
    } catch {
      setExistingDriveFile(null);
      setConfirmStep("confirming");
    }
  }

  async function handleConfirmDriveUpload(overwrite: boolean) {
    const token = getAccessToken();
    if (!token || !zipPreview) {
      setNeedsAuth(true);
      return;
    }

    setUploading(true);
    setError("");
    try {
      const saved = await uploadZipToGoogleDrive({
        accessToken: token,
        blob: zipPreview.blob,
        fileName: ZIP_FILE_NAME,
        overwriteFileId: overwrite ? existingDriveFile?.id : undefined,
      });
      setUploadedFile(saved);
      setConfirmStep("idle");
      onToast(`Saved ${saved.name} to Google Drive`, "ok");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save Dwellr.v4.zip to Google Drive."
      );
    } finally {
      setUploading(false);
    }
  }

  function handleLocalDownload() {
    if (!zipPreview) return;
    const url = URL.createObjectURL(zipPreview.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = ZIP_FILE_NAME;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onToast(`Downloaded ${ZIP_FILE_NAME}`, "ok");
  }

  const sizeKb = zipPreview ? Math.max(1, Math.round(zipPreview.blob.size / 1024)) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Save Dwellr.v4 as zip to Google Drive"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="w-full max-w-lg rounded-t-3xl border border-stone-200 bg-white p-5 shadow-2xl sm:rounded-3xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-brand">
              <FolderArchive className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-stone-900">
                Save Dwellr.v4 to Google Drive
              </h2>
              <p className="text-xs text-stone-500">
                Bundle updated source, reviews, photos, and booking state into {ZIP_FILE_NAME}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Archive details */}
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-xs text-stone-700 space-y-1 tabular-nums">
          <div className="flex justify-between">
            <span>File name</span>
            <span className="font-mono font-semibold text-stone-900">{ZIP_FILE_NAME}</span>
          </div>
          <div className="flex justify-between">
            <span>Contents</span>
            <span>
              {preparing
                ? "Packaging files..."
                : zipPreview
                  ? `${zipPreview.fileCount} files (${sizeKb.toLocaleString()} KB)`
                  : "Pending"}
            </span>
          </div>
        </div>

        {/* Auth section */}
        {needsAuth ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
            <p className="text-xs text-stone-600">
              Sign in with your Google account to save{" "}
              <code className="font-mono font-semibold">{ZIP_FILE_NAME}</code> directly into your
              Google Drive.
            </p>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="gsi-material-button w-full"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: "block" }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {signingIn ? "Connecting Google Drive..." : "Sign in with Google"}
                </span>
              </div>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs">
            <div className="min-w-0">
              <div className="font-medium text-stone-900 truncate">
                {user?.displayName || "Google Account"}
              </div>
              <div className="text-stone-500 truncate">{user?.email}</div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        )}

        {/* Explicit user confirmation before Drive write/overwrite */}
        {confirmStep === "confirming" && !needsAuth && (
          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 space-y-3 text-xs text-stone-800">
            <p className="font-semibold text-stone-900">
              {existingDriveFile
                ? `Replace existing "${ZIP_FILE_NAME}" in your Google Drive or save a new copy?`
                : `Upload "${ZIP_FILE_NAME}" (${sizeKb.toLocaleString()} KB) to your Google Drive?`}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setConfirmStep("idle")}
                disabled={uploading}
              >
                Cancel
              </Button>
              {existingDriveFile ? (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleConfirmDriveUpload(false)}
                    disabled={uploading}
                  >
                    Save as new copy
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => handleConfirmDriveUpload(true)}
                    disabled={uploading}
                  >
                    {uploading ? "Uploading..." : "Replace existing"}
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => handleConfirmDriveUpload(false)}
                  disabled={uploading}
                >
                  {uploading ? "Uploading..." : "Confirm & Save to Drive"}
                </Button>
              )}
            </div>
          </div>
        )}

        {uploadedFile && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" />
              <span>Saved {uploadedFile.name} to Google Drive</span>
            </div>
            {uploadedFile.webViewLink && (
              <a
                href={uploadedFile.webViewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
              >
                <span>Open in Drive</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="space-y-1.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
          >
            <p className="font-medium">{error.replace("DRIVE_API_DISABLED: ", "")}</p>
            {error.startsWith("DRIVE_API_DISABLED:") && (
              <a
                href="https://console.cloud.google.com/apis/library/drive.googleapis.com?project=gen-lang-client-0904306708"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
              >
                <span>Enable Google Drive API in Google Cloud Console</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
          <Button
            variant="secondary"
            onClick={handleLocalDownload}
            disabled={preparing || !zipPreview}
          >
            <Download className="h-4 w-4" />
            <span>Download .zip</span>
          </Button>

          {!needsAuth && confirmStep === "idle" && (
            <Button
              variant="primary"
              onClick={handleBeginDriveSave}
              disabled={preparing || !zipPreview || uploading}
            >
              <UploadCloud className="h-4 w-4" />
              <span>Save to Google Drive</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
