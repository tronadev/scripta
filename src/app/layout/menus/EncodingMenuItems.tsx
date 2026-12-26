import React from "react";
import { Binary } from "lucide-react";
import { useEditorStore } from "../../../features/tabs/store";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import {
  CHARACTER_SET_ENCODINGS,
  COMMON_ENCODINGS,
} from "../../../core/utils/encodingUtils";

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

  return (
    <>
      {COMMON_ENCODINGS.map((enc) => (
        <DropdownMenu.Item
          key={enc.id}
          label={enc.label}
          checked={activeTab?.encoding === enc.id}
          onSelect={() => setEncodingForActiveTab(enc.id)}
        />
      ))}

      <DropdownMenu.Sub
        label="Character sets"
        icon={<Binary className="w-3.5 h-3.5" />}
        alignGutter
      >
        {CHARACTER_SET_ENCODINGS.map((enc) => (
          <DropdownMenu.Item
            key={enc.id}
            label={enc.label}
            checked={activeTab?.encoding === enc.id}
            onSelect={() => setEncodingForActiveTab(enc.id)}
          />
        ))}
      </DropdownMenu.Sub>

      <DropdownMenu.Separator />

      {COMMON_ENCODINGS.map((enc) => (
        <DropdownMenu.Item
          key={`convert-${enc.id}`}
          label={`Convert to ${enc.label}`}
          onSelect={() => convertEncodingForActiveTab(enc.id)}
        />
      ))}
    </>
  );
};
