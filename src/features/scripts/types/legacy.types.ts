export interface LegacyScriptFunctionParamDef {
  name: string;
  description?: string;
}

export interface LegacyScriptFunction {
  id: string;
  name: string;
  description: string;
  params: string[];
  paramDefs?: LegacyScriptFunctionParamDef[];
  author?: string;
  version?: string;
  sampleInput?: string;
  sampleOutput?: string;
  code: string;
  isBuiltin?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface LegacyScriptEmbeddedFunction {
  id: string;
  name: string;
  description?: string;
  params: string[];
  paramDefs?: LegacyScriptFunctionParamDef[];
  code: string;
  source: "builtin" | "custom" | "script";
  sourceScriptId?: string;
  sourceScriptName?: string;
}

export interface LegacyScriptMetadata {
  id: string;
  name: string;
  description: string;
  author?: string;
  version?: string;
  group?: string;
  target?: "tab" | "selection";
  inputs: {
    name: string;
    label: string;
    type:
      | "tab"
      | "dropdown"
      | "int"
      | "string"
      | "text"
      | "boolean"
      | "datetime";
    required?: boolean;
    defaultValue?: string | number | boolean;
    options?: string[];
    description?: string;
  }[];
  functions?: LegacyScriptEmbeddedFunction[];
  usedFunctionIds?: string[];
  sampleInput?: string;
  sampleOutput?: string;
  code: string;
  createdAt: number;
  updatedAt: number;
}

export interface LegacyScriptsExportBundle {
  version: string;
  exportedAt: number;
  functions: LegacyScriptFunction[];
  scripts: LegacyScriptMetadata[];
}
