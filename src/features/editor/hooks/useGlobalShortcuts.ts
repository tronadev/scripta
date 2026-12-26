import { useEffect } from "react";
import { COMMANDS, matchesKeybinding } from "../../../core/commands/registry";
import { commandBus } from "../../../core/commands/commandBus";
import { useKeybindingStore } from "../../../core/commands/keybindingStore";
import type { CommandId } from "../../../core/commands/types";

export function useGlobalShortcuts(): void {
  const getKeybinding = useKeybindingStore((s) => s.getKeybinding);

  useEffect(() => {
    const commandIds = Object.keys(COMMANDS) as CommandId[];

    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid firing shortcuts when user is typing inside text inputs / textareas (unless Alt modifier is used)
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");

      for (const id of commandIds) {
        const kb = getKeybinding(id);
        if (kb && matchesKeybinding(e, kb)) {
          if (isInputFocused && !kb.alt) {
            continue;
          }
          if (!commandBus.has(id)) {
            continue;
          }
          e.preventDefault();
          e.stopPropagation();
          void commandBus.execute(id);
          return;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [getKeybinding]);
}
