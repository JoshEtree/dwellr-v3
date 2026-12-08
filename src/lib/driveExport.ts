export const ZIP_FILE_NAME = "Dwellr.v4.zip";

export async function buildDwellrV4ZipBlob(): Promise<Blob> {
  return new Blob([], { type: "application/zip" });
}

export async function findExistingDriveZip(): Promise<null> {
  return null;
}

export async function uploadZipToGoogleDrive(): Promise<void> {
  throw new Error("Google Drive export is only available inside Google AI Studio.");
}
