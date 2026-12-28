import { scriptRepository } from "../../../core/persistence";
import { createScriptStore } from "./createScriptStore";

export const useScriptStore = createScriptStore(scriptRepository);
export type {
  ScriptInputDraft,
  ScriptStoreV2State,
} from "./createScriptStore";
