import { describe, it, expect } from "vitest";
import {
  createVaultKeyConfig,
  encryptData,
  encryptWithDek,
} from "../../../../core/utils/cryptoUtils";
import {
  extractWorkspaceFromParsed,
  parseCloudPayload,
  parseRemoteFileInfo,
} from "../payloadMigrator";
import type { CloudWorkspaceEnvelope } from "../envelope";

describe("payloadMigrator", () => {
  it("parses canonical v2 and all legacy v1 filename formats", () => {
    const uuid = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

    expect(parseRemoteFileInfo(`${uuid}.scripta.json`)).toMatchObject({
      workspaceId: uuid,
      isCanonicalV2: true,
    });
    expect(
      parseRemoteFileInfo(`Alpha_Doc__3tabs__1710000000000__${uuid}.json`),
    ).toMatchObject({
      displayName: "Alpha Doc",
      workspaceId: uuid,
      tabCount: 3,
      updatedAt: 1710000000000,
      isCanonicalV2: false,
    });
    expect(parseRemoteFileInfo("Beta__2tabs__id-beta.enc")).toMatchObject({
      displayName: "Beta",
      workspaceId: "id-beta",
      tabCount: 2,
    });
    expect(parseRemoteFileInfo("Gamma__id-gamma.json")).toMatchObject({
      displayName: "Gamma",
      workspaceId: "id-gamma",
    });
    expect(parseRemoteFileInfo(`Legacy_Ws_${uuid}.json`)).toMatchObject({
      displayName: "Legacy Ws",
      workspaceId: uuid,
    });
  });

  it("extracts legacy v1 raw and v1 encrypted workspaces", async () => {
    const rawWs = {
      id: "ws-raw",
      name: "Raw WS",
      createdAt: 1,
      updatedAt: 2,
      activeTabId: "t1",
      tabs: [
        {
          id: "t1",
          name: "a.md",
          content: "hi",
          savedContent: "hi",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
          rawBuffer: { 0: 72, 1: 73 },
        },
      ],
    };

    const parsedRaw = parseCloudPayload(JSON.stringify(rawWs));
    expect(parsedRaw.kind).toBe("v1-raw");
    const extRaw = await extractWorkspaceFromParsed(parsedRaw);
    expect(extRaw.schemaVersion).toBe(1);
    expect(extRaw.workspace.id).toBe("ws-raw");
    expect("rawBuffer" in extRaw.workspace.tabs[0]).toBe(false);

    const encPayload = await encryptData(JSON.stringify(rawWs), "legacy-pass");
    const parsedEnc = parseCloudPayload(JSON.stringify(encPayload));
    expect(parsedEnc.kind).toBe("v1-encrypted");
    await expect(extractWorkspaceFromParsed(parsedEnc)).rejects.toThrow(
      /encrypted/i,
    );
    const extEnc = await extractWorkspaceFromParsed(parsedEnc, {
      password: "legacy-pass",
    });
    expect(extEnc.workspace.name).toBe("Raw WS");
  });

  it("extracts v2 encrypted vault envelope with either password or recovery key", async () => {
    const { dek, config, recoveryKey } = await createVaultKeyConfig(
      "vault-pass-1",
      { includeRecoveryKey: true, iterations: 1000 },
    );
    const encryptedBlob = await encryptWithDek(
      JSON.stringify({
        description: "Private",
        activeTabId: "t1",
        tabs: [
          {
            id: "t1",
            name: "secret.md",
            content: "classified",
            savedContent: "classified",
            language: "markdown",
            isModified: false,
            encoding: "UTF-8",
            lineEnding: "LF",
          },
        ],
        tabGroups: [],
      }),
      dek,
    );

    const envelope: CloudWorkspaceEnvelope = {
      schemaVersion: 2,
      workspaceId: "ws-vault",
      name: "My Vault",
      tabCount: 1,
      updatedAt: 1710000000000,
      localRevision: 7,
      contentHash: "abc123",
      isEncrypted: true,
      vault: config,
      payload: encryptedBlob,
    };

    const parsed = parseCloudPayload(JSON.stringify(envelope));
    expect(parsed.kind).toBe("v2-envelope");

    const byPass = await extractWorkspaceFromParsed(parsed, {
      password: "vault-pass-1",
    });
    expect(byPass.schemaVersion).toBe(2);
    expect(byPass.dek).toBeDefined();
    expect(byPass.workspace.tabs).toEqual([]);
    expect(byPass.workspace.tabCount).toBe(1);
    expect(byPass.workspace.vault).toBeDefined();

    const byRecovery = await extractWorkspaceFromParsed(parsed, {
      recoveryKey,
    });
    expect(byRecovery.dek).toBeDefined();
    expect(byRecovery.workspace.name).toBe("My Vault");
  });
});
