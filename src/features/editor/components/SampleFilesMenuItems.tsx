import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { LanguageIcon } from "../../../shared/components/LanguageIcon";
import {
  SAMPLE_LANGUAGE_OPTIONS,
  type SampleLanguage,
} from "../../../core/constants/languages";
import { useEditorStore } from "../../tabs/store";

async function openSampleDocument(lang: SampleLanguage): Promise<void> {
  const { SAMPLE_DOCUMENTS } = await import(
    "../../../core/data/sampleDocuments"
  );
  const sample = SAMPLE_DOCUMENTS[lang];
  const store = useEditorStore.getState();

  if (!sample.group) {
    store.createTab(sample.filename, sample.content, lang);
    return;
  }

  const groupId = store.createTabGroup(sample.group.name, sample.group.color);
  for (const companion of sample.group.companions) {
    store.createTabInGroup(groupId, {
      name: companion.filename,
      content: companion.content,
      language: companion.language,
      activate: false,
    });
  }
  store.createTabInGroup(groupId, {
    name: sample.filename,
    content: sample.content,
    language: lang,
    activate: true,
  });
}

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
            void openSampleDocument(opt.id);
            onSelectSample?.(opt.id);
          }}
        />
      ))}
    </>
  );
}
