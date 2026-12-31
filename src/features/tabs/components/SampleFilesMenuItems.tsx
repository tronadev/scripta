import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { LanguageIcon } from "../../../shared/components/LanguageIcon";
import {
  SAMPLE_LANGUAGE_OPTIONS,
  type SampleLanguage,
} from "../../../core/constants/languages";
import { openSampleDocument } from "../services/sampleService";

interface SampleFilesMenuItemsProps {
  onSelectSample?: (lang: SampleLanguage) => void;
}

export function SampleFilesMenuItems({
  onSelectSample,
}: SampleFilesMenuItemsProps) {
  return (
    <>
      {SAMPLE_LANGUAGE_OPTIONS.map((opt) => (
        <DropdownMenu.Item
          key={opt.id}
          label={opt.label}
          icon={<LanguageIcon language={opt.id} />}
          onSelect={() => {
            void openSampleDocument(opt.id).then((opened) => {
              if (opened) onSelectSample?.(opt.id);
            });
          }}
        />
      ))}
    </>
  );
}
