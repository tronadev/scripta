import type {
  FileTab,
  SupportedEncoding,
} from "../../../core/types/file.types";
import { decodeFileBytes } from "../../../core/encoding";

export type FileWatcherEvent =
  | { type: "UNCHANGED" }
  | { type: "DELETED"; filename: string }
  | {
      type: "MODIFIED_EXTERNALLY";
      filename: string;
      diskLastModified: number;
      newContent: string;
      newEncoding: SupportedEncoding;
      newRawBytes: Uint8Array;
    };

export async function checkExternalFileChanges(
  tab: FileTab,
): Promise<FileWatcherEvent> {
  // Chỉ kiểm tra những tab đã gắn với fileHandle thực tế trên ổ cứng
  if (!tab.fileHandle) {
    return { type: "UNCHANGED" };
  }

  try {
    const file = await tab.fileHandle.getFile();
    const diskLastModified = file.lastModified;

    // Nếu timestamp trên đĩa mới hơn lần lưu/mở gần nhất của app
    const knownModifiedTime = tab.fileLastModified || tab.lastSavedAt || 0;

    // Nếu có sự chênh lệch thời gian (> 1000ms để tránh sai số flush của OS)
    if (knownModifiedTime > 0 && diskLastModified - knownModifiedTime > 1000) {
      const isImage =
        file.type.startsWith("image/") && !file.name.endsWith(".svg");
      if (!isImage) {
        const arrayBuf = await file.arrayBuffer();
        const decoded = decodeFileBytes(new Uint8Array(arrayBuf), tab.encoding);
        // Nếu nội dung hoặc encoding trên đĩa khác với bản đã lưu trong app
        if (
          decoded.content !== tab.savedContent ||
          decoded.encoding !== (tab.savedEncoding ?? tab.encoding)
        ) {
          return {
            type: "MODIFIED_EXTERNALLY",
            filename: tab.name,
            diskLastModified,
            newContent: decoded.content,
            newEncoding: decoded.encoding,
            newRawBytes: decoded.rawBytes,
          };
        }
      }
    }

    return { type: "UNCHANGED" };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "NotFoundError") {
      return {
        type: "DELETED",
        filename: tab.name,
      };
    }
    if (
      typeof err === "object" &&
      err !== null &&
      "name" in err &&
      (err as { name: string }).name === "NotFoundError"
    ) {
      return {
        type: "DELETED",
        filename: tab.name,
      };
    }
    // Nếu lỗi permission hoặc abort thì bỏ qua
    return { type: "UNCHANGED" };
  }
}
