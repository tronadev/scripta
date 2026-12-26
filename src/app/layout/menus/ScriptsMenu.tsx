import React from "react";
import { Code2, Folder, Play } from "lucide-react";
import { useScriptStore } from "../../../features/scripts/store/scriptStore";
import { useUiStore } from "../../store/uiStore";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";

interface ScriptsMenuProps {
  triggerClass: string;
}

export const ScriptsMenu: React.FC<ScriptsMenuProps> = ({ triggerClass }) => {
  const scripts = useScriptStore((s) => s.scripts);
  const openModal = useUiStore((s) => s.openModal);
  const openScriptRunner = useUiStore((s) => s.openScriptRunner);

  const groups: Record<string, typeof scripts> = {};
  const standalone: typeof scripts = [];

  for (const sc of scripts) {
    if (sc.group && sc.group.trim()) {
      const grp = sc.group.trim();
      if (!groups[grp]) groups[grp] = [];
      groups[grp].push(sc);
    } else {
      standalone.push(sc);
    }
  }

  return (
    <DropdownMenu
      topDialogOnMobile
      trigger={<span className={triggerClass}>Scripts</span>}
    >
      <DropdownMenu.Item
        label="Script Manager..."
        icon={<Code2 className="w-3.5 h-3.5" />}
        commandId="scripts.manager"
        onSelect={() => openModal("scriptManager")}
      />
      {scripts.length > 0 && (
        <>
          <DropdownMenu.Separator />
          <div className="px-3 py-1 text-[0.625rem] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
            Available Scripts
          </div>
          {Object.entries(groups).map(([grpName, groupScripts]) => (
            <DropdownMenu.Sub
              key={grpName}
              label={grpName}
              icon={
                <Folder className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />
              }
            >
              {groupScripts.map((sc) => (
                <DropdownMenu.Item
                  key={sc.id}
                  label={sc.name}
                  icon={<Play className="w-3 h-3 text-[var(--accent)]" />}
                  onSelect={() => openScriptRunner(sc)}
                />
              ))}
            </DropdownMenu.Sub>
          ))}
          {standalone.map((sc) => (
            <DropdownMenu.Item
              key={sc.id}
              label={sc.name}
              icon={<Play className="w-3 h-3 text-[var(--accent)]" />}
              onSelect={() => openScriptRunner(sc)}
            />
          ))}
        </>
      )}
    </DropdownMenu>
  );
};
