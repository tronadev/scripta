import { stripLegacyRawBuffer } from "../../../core/encoding";
import type { WorkspaceSession } from "../../../core/types/workspace.types";
import {
  decryptData,
  decryptWithDek,
  isEncryptedPayload,
  isVaultEncryptedBlob,
  isVaultKeyConfig,
  unwrapVaultDek,
  type EncryptedPayload,
} from "../../../core/utils/cryptoUtils";
import {
  CANONICAL_FILE_SUFFIX,
  isCloudWorkspaceEnvelope,
  type CloudWorkspaceEnvelope,
  type SerializedWorkspaceContent,
} from "./envelope";

export interface ParsedLegacyFileInfo {
  displayName: string;
  workspaceId: string;
  tabCount?: number;
  updatedAt?: number;
  isCanonicalV2: boolean;
}

/**
 * Parses metadata from either canonical v2 filenames (`{id}.scripta.json`)
 * or legacy v1 filenames (`{Title}__{N}tabs__{Timestamp}__{ID}.{json|enc}`).
 */
export function parseRemoteFileInfo(fileName: string): ParsedLegacyFileInfo {
  if (fileName.endsWith(CANONICAL_FILE_SUFFIX)) {
    const id = fileName.slice(0, -CANONICAL_FILE_SUFFIX.length);
    return {
      displayName: id,
      workspaceId: id,
      isCanonicalV2: true,
    };
  }

  const withoutExt = fileName.replace(/\.(json|enc)$/i, "");
  const parts = withoutExt.split("__");

  // Pattern: {Title}__{N}tabs__{Timestamp}__{ID}
  if (parts.length >= 4) {
    const titlePart = parts.slice(0, parts.length - 3).join("__");
    const tabPart = parts[parts.length - 3];
    const timePart = parts[parts.length - 2];
    const idPart = parts[parts.length - 1];

    const tabMatch = tabPart.match(/^(\d+)tabs$/i);
    const tabCount = tabMatch ? parseInt(tabMatch[1], 10) : undefined;
    const parsedTime = parseInt(timePart, 10);
    const updatedAt =
      !isNaN(parsedTime) && parsedTime > 1_000_000_000_000
        ? parsedTime
        : undefined;

    return {
      displayName: titlePart.replace(/_/g, " "),
      workspaceId: idPart,
      tabCount,
      updatedAt,
      isCanonicalV2: false,
    };
  }

  // Pattern: {Title}__{N}tabs__{ID}
  if (parts.length === 3) {
    const titlePart = parts[0];
    const tabPart = parts[1];
    const idPart = parts[2];
    const tabMatch = tabPart.match(/^(\d+)tabs$/i);
    const tabCount = tabMatch ? parseInt(tabMatch[1], 10) : undefined;

    return {
      displayName: titlePart.replace(/_/g, " "),
      workspaceId: idPart,
      tabCount,
      isCanonicalV2: false,
    };
  }

  // Pattern: {Title}__{ID}
  if (parts.length === 2) {
    return {
      displayName: parts[0].replace(/_/g, " "),
      workspaceId: parts[1],
      isCanonicalV2: false,
    };
  }

  // Older format with single underscore before UUID
  const uuidRegex =
    /([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i;
  const match = withoutExt.match(uuidRegex);
  if (match) {
    const id = match[1];
    const title = withoutExt.replace(`_${id}`, "").replace(/_/g, " ");
    return {
      displayName: title || "Workspace",
      workspaceId: id,
      isCanonicalV2: false,
    };
  }

  return {
    displayName: withoutExt,
    workspaceId: withoutExt,
    isCanonicalV2: false,
  };
}

export type ParsedCloudPayload =
  | { kind: "v2-envelope"; envelope: CloudWorkspaceEnvelope }
  | { kind: "v1-encrypted"; payload: EncryptedPayload }
  | { kind: "v1-raw"; workspace: WorkspaceSession };

/**
 * Parses raw JSON text from cloud storage into a typed payload variant,
 * supporting both v2 Envelope and legacy v1 raw/encrypted formats.
 */
export function parseCloudPayload(rawContent: string): ParsedCloudPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    throw new Error("Invalid or corrupted workspace file format.");
  }

  if (isCloudWorkspaceEnvelope(parsed)) {
    return { kind: "v2-envelope", envelope: parsed };
  }

  if (isEncryptedPayload(parsed)) {
    return { kind: "v1-encrypted", payload: parsed };
  }

  const candidate = parsed as Partial<WorkspaceSession>;
  if (
    candidate &&
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    Array.isArray(candidate.tabs)
  ) {
    return { kind: "v1-raw", workspace: candidate as WorkspaceSession };
  }

  throw new Error(
    "The file does not contain a valid Scripta Workspace structure.",
  );
}

export interface ExtractWorkspaceOptions {
  password?: string;
  recoveryKey?: string;
  dek?: CryptoKey;
}

export interface ExtractedWorkspaceResult {
  workspace: WorkspaceSession;
  /** Decrypted content in memory (populated for v2 encrypted vaults & plaintext envelopes) */
  decryptedContent?: SerializedWorkspaceContent;
  dek?: CryptoKey;
  schemaVersion: 1 | 2;
  contentHash?: string;
}

/**
 * Migrates and decrypts any supported cloud payload into a WorkspaceSession.
 * For v2 Encrypted Workspaces, preserves `vault` + `encryptedPayload` and
 * returns the unwrapped `dek` so the caller can cache it in RAM Keyring.
 */
export async function extractWorkspaceFromParsed(
  parsed: ParsedCloudPayload,
  options: ExtractWorkspaceOptions = {},
): Promise<ExtractedWorkspaceResult> {
  if (parsed.kind === "v1-raw") {
    return {
      workspace: {
        ...parsed.workspace,
        tabs: parsed.workspace.tabs.map((t) => stripLegacyRawBuffer(t)),
        localRevision: parsed.workspace.localRevision ?? 1,
        tabCount: parsed.workspace.tabs.length,
      },
      schemaVersion: 1,
    };
  }

  if (parsed.kind === "v1-encrypted") {
    if (!options.password) {
      throw new Error(
        "This workspace is encrypted. Please provide the Master Password.",
      );
    }
    const decryptedString = await decryptData(parsed.payload, options.password);
    const workspaceData = JSON.parse(decryptedString) as WorkspaceSession;
    if (
      !workspaceData.id ||
      !workspaceData.name ||
      !Array.isArray(workspaceData.tabs)
    ) {
      throw new Error(
        "The file does not contain a valid Scripta Workspace structure.",
      );
    }
    return {
      workspace: {
        ...workspaceData,
        tabs: workspaceData.tabs.map((t) => stripLegacyRawBuffer(t)),
        localRevision: workspaceData.localRevision ?? 1,
        tabCount: workspaceData.tabs.length,
      },
      schemaVersion: 1,
    };
  }

  // v2 Envelope
  const { envelope } = parsed;
  if (!envelope.isEncrypted) {
    const content = envelope.payload as SerializedWorkspaceContent;
    if (!content || !Array.isArray(content.tabs)) {
      throw new Error(
        "The cloud envelope does not contain valid workspace tabs.",
      );
    }
    const cleanTabs = content.tabs.map((t) => stripLegacyRawBuffer(t));
    const decryptedContent: SerializedWorkspaceContent = {
      description: content.description,
      activeTabId: content.activeTabId,
      tabs: cleanTabs,
      tabGroups: content.tabGroups ?? [],
    };
    return {
      workspace: {
        id: envelope.workspaceId,
        name: envelope.name,
        description: content.description,
        createdAt: envelope.updatedAt,
        updatedAt: envelope.updatedAt,
        localRevision: envelope.localRevision ?? 1,
        activeTabId: content.activeTabId,
        tabs: cleanTabs,
        tabGroups: content.tabGroups ?? [],
        tabCount: cleanTabs.length,
      },
      decryptedContent,
      schemaVersion: 2,
      contentHash: envelope.contentHash,
    };
  }

  // v2 Encrypted Vault Envelope
  if (!envelope.vault || !isVaultKeyConfig(envelope.vault)) {
    throw new Error("Encrypted workspace envelope is missing vault key metadata.");
  }
  if (!isVaultEncryptedBlob(envelope.payload)) {
    throw new Error("Encrypted workspace envelope payload is corrupted.");
  }

  let dek = options.dek;
  if (!dek) {
    if (options.recoveryKey) {
      dek = await unwrapVaultDek(
        envelope.vault,
        options.recoveryKey,
        "recovery",
      );
    } else if (options.password) {
      dek = await unwrapVaultDek(envelope.vault, options.password, "password");
    } else {
      throw new Error(
        "This workspace is encrypted. Please provide the Master Password or Recovery Key.",
      );
    }
  }

  // Verify DEK decrypts payload cleanly before accepting restore
  const decryptedJson = await decryptWithDek(envelope.payload, dek);
  const content = JSON.parse(decryptedJson) as SerializedWorkspaceContent;
  const cleanTabs = Array.isArray(content.tabs)
    ? content.tabs.map((t) => stripLegacyRawBuffer(t))
    : [];
  const decryptedContent: SerializedWorkspaceContent = {
    description: content.description,
    activeTabId: content.activeTabId ?? null,
    tabs: cleanTabs,
    tabGroups: content.tabGroups ?? [],
  };
  const tabCount = Array.isArray(content.tabs)
    ? cleanTabs.length
    : envelope.tabCount;

  return {
    workspace: {
      id: envelope.workspaceId,
      name: envelope.name,
      description: undefined,
      createdAt: envelope.updatedAt,
      updatedAt: envelope.updatedAt,
      localRevision: envelope.localRevision ?? 1,
      vault: envelope.vault,
      encryptedPayload: envelope.payload,
      activeTabId: null,
      tabs: [],
      tabGroups: [],
      tabCount,
    },
    decryptedContent,
    dek,
    schemaVersion: 2,
    contentHash: envelope.contentHash,
  };
}
