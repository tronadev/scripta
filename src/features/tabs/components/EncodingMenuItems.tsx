import React from "react";
import { Binary } from "lucide-react";
import { useEditorStore } from "../store";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import {
  CHARACTER_SET_ENCODINGS,
  COMMON_ENCODINGS,
  ENCODABLE_ENCODINGS,
  hasRawBuffer,
} from "../../../core/encoding";

export const EncodingMenuItems: React.FC = () => {
  const activeTab = useEditorStore((s) =>
    s.tabs.find((t) => t.id === s.activeTabId),
  );
  const setEncodingForActiveTab = useEditorStore(
    (s) => s.setEncodingForActiveTab,
  );
  const convertEncodingForActiveTab = useEditorStore(
    (s) => s.convertEncodingForActiveTab,
  );

  const isUnavailable = !activeTab || Boolean(activeTab.imageDataUrl);
  const isLocked = Boolean(activeTab?.isLocked);
  const canModify = !isUnavailable && !isLocked;
  const hasOriginalBytes = Boolean(
    activeTab && (hasRawBuffer(activeTab.id) || activeTab.fileHandle),
  );
  const canReopen = canModify && hasOriginalBytes;

  const reopenDisabledTitle = isUnavailable
    ? "Encoding is not available for this tab"
    : isLocked
      ? "Unlock this file to change its encoding"
      : !hasOriginalBytes
        ? "Original file bytes are only available for files opened in this session"
        : undefined;

  const convertDisabledTitle = isUnavailable
    ? "Encoding is not available for this tab"
    : isLocked
      ? "Unlock this file to convert its encoding"
      : undefined;

  return (
    <>
      <DropdownMenu.Label>Reopen with Encoding</DropdownMenu.Label>

      {COMMON_ENCODINGS.map((enc) => (
        <DropdownMenu.Item
          key={enc.id}
          label={enc.label}
          checked={activeTab?.encoding === enc.id}
          disabled={!canReopen}
          title={reopenDisabledTitle}
          onSelect={() => {
            void setEncodingForActiveTab(enc.id);
          }}
        />
      ))}

      <DropdownMenu.Sub
        label="Character sets"
        icon={<Binary className="w-3.5 h-3.5" />}
        disabled={!canReopen}
        alignGutter
      >
        {CHARACTER_SET_ENCODINGS.map((enc) => (
          <DropdownMenu.Item
            key={enc.id}
            label={enc.label}
            checked={activeTab?.encoding === enc.id}
            disabled={!canReopen}
            title={
              reopenDisabledTitle ??
              (enc.canEncode
                ? undefined
                : "Decode-only (saving will prompt to convert to UTF-8)")
            }
            onSelect={() => {
              void setEncodingForActiveTab(enc.id);
            }}
          />
        ))}
      </DropdownMenu.Sub>

      <DropdownMenu.Separator />

      <DropdownMenu.Label>Convert Encoding</DropdownMenu.Label>

      {ENCODABLE_ENCODINGS.map((enc) => {
        const isCurrent = activeTab?.encoding === enc.id;
        return (
          <DropdownMenu.Item
            key={`convert-${enc.id}`}
            label={`Convert to ${enc.label}`}
            disabled={!canModify || isCurrent}
            title={convertDisabledTitle}
            onSelect={() => {
              void convertEncodingForActiveTab(enc.id);
            }}
          />
        );
      })}
    </>
  );
};
