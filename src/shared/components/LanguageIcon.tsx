import React from "react";
import { getFileIconConfig } from "../../core/constants/fileTypeIcons";
import type { SupportedLanguage } from "../../core/types/file.types";
import { useSettingsStore } from "../../features/settings/store/settingsStore";

interface LanguageIconProps {
  language: SupportedLanguage;
  className?: string;
}

export const LanguageIcon: React.FC<LanguageIconProps> = ({
  language,
  className = "w-3.5 h-3.5",
}) => {
  const tabIconTheme = useSettingsStore((s) => s.settings.tabIconTheme);
  const { path, color } = getFileIconConfig(
    language,
    undefined,
    undefined,
    tabIconTheme,
  );

  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      style={{ color }}
    >
      <path d={path} />
    </svg>
  );
};
