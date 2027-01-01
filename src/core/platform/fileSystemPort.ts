import type { FileTab } from "../types/file.types";
import {
  openLocalFile,
  saveExistingFile,
  saveFileAs,
} from "../../features/file-system/data/fileSystemApi";

/**
 * Platform-agnostic file system port (DIP).
 * Default implementation wraps the Web File System Access API + Blob fallbacks.
 * Future Desktop adapters (e.g. Tauri / Electron) can satisfy this exact contract.
 */
export interface IFileSystemPort {
  openFile(): Promise<FileTab | null>;
  saveFile(tab: FileTab): Promise<FileTab>;
  saveFileAs(tab: FileTab): Promise<FileTab>;
}

export const webFileSystemPort: IFileSystemPort = {
  openFile: openLocalFile,
  saveFile: saveExistingFile,
  saveFileAs,
};
