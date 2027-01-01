import React from "react";
import { Code2, Folder, Play, Star } from "lucide-react";
import { useScriptStore } from "../../../features/scripts/store/scriptStore";
import { useScriptRunner } from "../../../features/scripts/hooks/useScriptRunner";
import { useUiStore } from "../../store/uiStore";
import type { UserScript } from "../../../features/scripts/types/script.types";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";

export const ScriptsMenuItems: React.FC = () => {
  const scripts = useScriptStore((s) => s.scripts);
  const folders = useScriptStore((s) => s.folders);
  const openModal = useUiStore((s) => s.openModal);
  const openScriptRunner = useUiStore((s) => s.openScriptRunner);
  const showScriptNotification = useUiStore((s) => s.showScriptNotification);
  const { runScript } = useScriptRunner();

  const pinnedScripts = scripts.filter((s) => s.pinned);
  const folderIds = new Set(folders.map((f) => f.id));

  const scriptsByFolder = folders
    .map((folder) => ({
      folder,
      items: scripts.filter((s) => s.folderId === folder.id),
    }))
    .filter((entry) => entry.items.length > 0);

  const standalone = scripts.filter(
    (s) => !s.folderId || !folderIds.has(s.folderId),
  );

  const handleSelectScript = async (sc: UserScript) => {
    if (sc.inputs.length > 0) {
      openScriptRunner(sc);
      return;
    }

    const res = await runScript(sc, {});
    if (res.success) {
      showScriptNotification({
        variant: "success",
        message: `Ran "${sc.name}" (${res.durationMs}ms)${
          res.mutationMode === "replace-selection"
            ? " — Replaced selection (Ctrl+Z to undo)"
            : res.mutationMode === "replace-tab"
              ? " — Updated tab (Ctrl+Z to undo)"
              : ""
        }`,
      });
    } else {
      openScriptRunner(sc, res);
    }
  };

  return (
    <>
      <DropdownMenu.Item
        label="Script Manager..."
        icon={<Code2 className="w-3.5 h-3.5" />}
        commandId="scripts.manager"
        onSelect={() => openModal("scriptManager")}
      />

      {pinnedScripts.length > 0 && (
        <>
          <DropdownMenu.Separator />
          <div className="px-3 py-1 text-[0.625rem] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
            Pinned
          </div>
          {pinnedScripts.map((sc) => (
            <DropdownMenu.Item
              key={`pin-${sc.id}`}
              label={sc.name}
              icon={
                <Star className="w-3 h-3 text-[var(--accent-yellow)] fill-current" />
              }
              onSelect={() => void handleSelectScript(sc)}
            />
          ))}
        </>
      )}

      {scripts.length > 0 && (
        <>
          <DropdownMenu.Separator />
          <div className="px-3 py-1 text-[0.625rem] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
            Available Scripts
          </div>
          {scriptsByFolder.map(({ folder, items }) => (
            <DropdownMenu.Sub
              key={folder.id}
              label={folder.name}
              icon={
                <Folder className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />
              }
            >
              {items.map((sc) => (
                <DropdownMenu.Item
                  key={sc.id}
                  label={sc.name}
                  icon={<Play className="w-3 h-3 text-[var(--accent)]" />}
                  onSelect={() => void handleSelectScript(sc)}
                />
              ))}
            </DropdownMenu.Sub>
          ))}
          {standalone.map((sc) => (
            <DropdownMenu.Item
              key={sc.id}
              label={sc.name}
              icon={<Play className="w-3 h-3 text-[var(--accent)]" />}
              onSelect={() => void handleSelectScript(sc)}
            />
          ))}
        </>
      )}
    </>
  );
};

interface ScriptsMenuProps {
  triggerClass: string;
}

export const ScriptsMenu: React.FC<ScriptsMenuProps> = ({ triggerClass }) => (
  <DropdownMenu
    mobilePresentation="sheet"
    mobileTitle="Scripts"
    trigger={<span className={triggerClass}>Scripts</span>}
  >
    <ScriptsMenuItems />
  </DropdownMenu>
);
