import type { FileTab } from "../../../core/types/file.types";
import { detectLanguageFromFilename } from "../../../core/utils/fileDetection";
import { generateUUID } from "../../../core/utils/uuid";
import {
  decodeFileBytes,
  encodeText,
  getEncodingDescriptor,
  setRawBuffer,
} from "../../../core/encoding";
import type { SupportedEncoding } from "../../../core/types/file.types";
import { triggerFileDownload } from "../../../core/utils/downloadUtils";
import { dialog } from "../../../shared/dialog/dialogStore";

type FileSystemFileHandleWithPermissions = FileSystemFileHandle & {
  queryPermission: (options: {
    mode?: "read" | "readwrite";
  }) => Promise<PermissionState>;
  requestPermission: (options: {
    mode?: "read" | "readwrite";
  }) => Promise<PermissionState>;
};

interface WindowWithFilePicker extends Window {
  showOpenFilePicker?: (options: {
    multiple?: boolean;
    excludeAcceptAllOption?: boolean;
  }) => Promise<FileSystemFileHandle[]>;
  showSaveFilePicker?: (options: {
    suggestedName?: string;
  }) => Promise<FileSystemFileHandle>;
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException || err instanceof Error) &&
    err.name === "AbortError"
  );
}

export const isFileSystemAccessSupported =
  typeof window !== "undefined" && "showOpenFilePicker" in window;

// @TODO: Revisit the single Download File fallback in Toolbar/FileMenu once more
// browsers (e.g. Firefox, Safari) support the native File System Access API
// (`showSaveFilePicker`).
export function canUseSaveFilePicker(): boolean {
  return typeof window !== "undefined" && "showSaveFilePicker" in window;
}

export async function createFileTabFromHandle(
  handle: FileSystemFileHandle,
): Promise<FileTab | null> {
  try {
    const hasPermission = await verifyPermission(handle, false);
    if (!hasPermission) {
      return null;
    }

    const file: File = await handle.getFile();
    const isImage =
      file.type.startsWith("image/") && !file.name.endsWith(".svg");

    const tabId = generateUUID();
    let content = "";
    let imageDataUrl: string | undefined;
    let detectedEncoding: SupportedEncoding = "UTF-8";
    let lineEnding: "LF" | "CRLF" = "LF";

    if (isImage) {
      imageDataUrl = await readFileAsDataURL(file);
      content = `/* Image viewer: ${file.name} (${file.type}) */`;
    } else {
      const arrayBuf = await file.arrayBuffer();
      const decoded = decodeFileBytes(new Uint8Array(arrayBuf));
      detectedEncoding = decoded.encoding;
      content = decoded.content;
      lineEnding = decoded.lineEnding;
      setRawBuffer(tabId, decoded.rawBytes);
    }

    const { language, previewType } = detectLanguageFromFilename(file.name);

    return {
      id: tabId,
      name: file.name,
      content,
      savedContent: content,
      language,
      fileHandle: handle,
      isModified: false,
      encoding: detectedEncoding,
      savedEncoding: detectedEncoding,
      lineEnding,
      previewType: isImage ? "image" : previewType,
      imageDataUrl,
      fileLastModified: file.lastModified,
    };
  } catch (err: unknown) {
    if (isAbortError(err)) return null;
    console.error("Error reading file from handle:", err);
    return null;
  }
}

export async function openLocalFile(): Promise<FileTab | null> {
  if (isFileSystemAccessSupported) {
    try {
      const pickerWindow = window as WindowWithFilePicker;
      if (pickerWindow.showOpenFilePicker) {
        const [handle] = await pickerWindow.showOpenFilePicker({
          multiple: false,
          excludeAcceptAllOption: false,
        });

        return await createFileTabFromHandle(handle);
      }
    } catch (err: unknown) {
      if (isAbortError(err)) return null; // Người dùng hủy chọn
      console.error("Error opening file via File System Access API:", err);
    }
  }

  // Fallback qua file input truyền thống
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.style.display = "none";

    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }

      const tabId = generateUUID();
      const isImage =
        file.type.startsWith("image/") && !file.name.endsWith(".svg");
      let content = "";
      let imageDataUrl: string | undefined;
      let detectedEncoding: SupportedEncoding = "UTF-8";
      let lineEnding: "LF" | "CRLF" = "LF";

      if (isImage) {
        imageDataUrl = await readFileAsDataURL(file);
        content = `/* Image viewer: ${file.name} (${file.type}) */`;
      } else {
        const arrayBuf = await file.arrayBuffer();
        const decoded = decodeFileBytes(new Uint8Array(arrayBuf));
        content = decoded.content;
        detectedEncoding = decoded.encoding;
        lineEnding = decoded.lineEnding;
        setRawBuffer(tabId, decoded.rawBytes);
      }

      const { language, previewType } = detectLanguageFromFilename(file.name);

      resolve({
        id: tabId,
        name: file.name,
        content,
        savedContent: content,
        language,
        isModified: false,
        encoding: detectedEncoding,
        savedEncoding: detectedEncoding,
        lineEnding,
        previewType: isImage ? "image" : previewType,
        imageDataUrl,
        fileLastModified: file.lastModified,
      });
      document.body.removeChild(input);
    };

    input.oncancel = () => {
      resolve(null);
      document.body.removeChild(input);
    };

    document.body.appendChild(input);
    input.click();
  });
}

async function verifyPermission(
  fileHandle: FileSystemFileHandle,
  readWrite: boolean,
): Promise<boolean> {
  const options: { mode?: "read" | "readwrite" } = {};
  if (readWrite) {
    options.mode = "readwrite";
  }
  const handleWithPerms = fileHandle as FileSystemFileHandleWithPermissions;
  // Check if permission was already granted
  if ((await handleWithPerms.queryPermission(options)) === "granted") {
    return true;
  }
  // Request permission to the file
  if ((await handleWithPerms.requestPermission(options)) === "granted") {
    return true;
  }
  return false;
}

async function resolveEncodingForSave(
  tab: FileTab,
): Promise<{ encoding: SupportedEncoding; bytes: Uint8Array } | null> {
  const requested = tab.encoding || "UTF-8";
  const desc = getEncodingDescriptor(requested);

  if (!desc.canEncode) {
    const confirmed = await dialog.confirm({
      title: "Save as UTF-8?",
      message: `Saving in "${desc.label}" is not supported by the browser. Save "${tab.name}" as UTF-8 instead?`,
      confirmText: "Save as UTF-8",
      cancelText: "Cancel",
      variant: "warning",
    });
    if (!confirmed) return null;
    const encoded = encodeText(tab.content, "UTF-8");
    return { encoding: "UTF-8", bytes: encoded.bytes };
  }

  const encoded = encodeText(tab.content, desc.id);
  return { encoding: desc.id, bytes: encoded.bytes };
}

export async function saveExistingFile(tab: FileTab): Promise<FileTab> {
  const resolved = await resolveEncodingForSave(tab);
  if (!resolved) return tab;
  const { encoding: targetEncoding, bytes: encodedBytes } = resolved;

  if (tab.fileHandle && isFileSystemAccessSupported) {
    try {
      const hasPermission = await verifyPermission(tab.fileHandle, true);
      if (hasPermission) {
        const writable = await tab.fileHandle.createWritable();
        await writable.write(new Uint8Array(encodedBytes));
        await writable.close();

        setRawBuffer(tab.id, encodedBytes);
        const now = Date.now();
        return {
          ...tab,
          encoding: targetEncoding,
          savedEncoding: targetEncoding,
          savedContent: tab.content,
          isModified: false,
          lastSavedAt: now,
          fileLastModified: now,
        };
      }
    } catch (err: unknown) {
      if (isAbortError(err)) {
        // User canceled permission prompt
        return tab;
      }
      console.warn("Direct file save failed, falling back to Save As:", err);
    }
  }

  return writeFileAsWithResolvedEncoding(tab, targetEncoding, encodedBytes);
}

async function writeFileAsWithResolvedEncoding(
  originalTab: FileTab,
  targetEncoding: SupportedEncoding,
  encodedBytes: Uint8Array,
): Promise<FileTab> {
  if (canUseSaveFilePicker()) {
    try {
      const pickerWindow = window as WindowWithFilePicker;
      if (pickerWindow.showSaveFilePicker) {
        const handle = await pickerWindow.showSaveFilePicker({
          suggestedName: originalTab.name,
        });

        const writable = await handle.createWritable();
        await writable.write(new Uint8Array(encodedBytes));
        await writable.close();

        setRawBuffer(originalTab.id, encodedBytes);
        const newName = handle.name || originalTab.name;
        const { language, previewType } = detectLanguageFromFilename(newName);
        const now = Date.now();

        return {
          ...originalTab,
          name: newName,
          encoding: targetEncoding,
          savedEncoding: targetEncoding,
          savedContent: originalTab.content,
          fileHandle: handle,
          isModified: false,
          language,
          previewType,
          lastSavedAt: now,
          fileLastModified: now,
        };
      }
    } catch (err: unknown) {
      if (isAbortError(err)) return originalTab;
      console.error("Save As error:", err);
    }
  }

  // Fallback: download via anchor
  const blob = new Blob([new Uint8Array(encodedBytes)], {
    type: "text/plain",
  });
  triggerFileDownload(blob, originalTab.name);

  setRawBuffer(originalTab.id, encodedBytes);
  const now = Date.now();
  return {
    ...originalTab,
    encoding: targetEncoding,
    savedEncoding: targetEncoding,
    savedContent: originalTab.content,
    isModified: false,
    lastSavedAt: now,
    fileLastModified: now,
  };
}

export async function saveFileAs(tab: FileTab): Promise<FileTab> {
  const resolved = await resolveEncodingForSave(tab);
  if (!resolved) return tab;
  return writeFileAsWithResolvedEncoding(tab, resolved.encoding, resolved.bytes);
}

export function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
