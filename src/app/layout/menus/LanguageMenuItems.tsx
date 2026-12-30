import React from "react";
import { useEditorStore } from "../../../features/tabs/store";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { LanguageIcon } from "../../../shared/components/LanguageIcon";
import { LANGUAGE_OPTIONS } from "../../../core/constants/languages";

export const LanguageMenuItems: React.FC = () => {
  const activeTab = useEditorStore((s) =>
    s.tabs.find((t) => t.id === s.activeTabId),
  );
  const setLanguageForActiveTab = useEditorStore(
    (s) => s.setLanguageForActiveTab,
  );

  return (
    <>
      {LANGUAGE_OPTIONS.map((l) => (
        <DropdownMenu.Item
          key={l.id}
          label={l.label}
          icon={<LanguageIcon language={l.id} />}
          selected={activeTab?.language === l.id}
          onSelect={() => setLanguageForActiveTab(l.id)}
        />
      ))}
    </>
  );
};
