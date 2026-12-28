import { consoleRuntimeRegistry } from "./consoleRuntimeRegistry";
import { jsConsoleRuntime } from "./runtimes/jsConsoleRuntime";
import { pythonConsoleRuntime } from "./runtimes/pythonConsoleRuntime";

let registered = false;

export function registerBuiltinConsoleRuntimes(): void {
  if (registered) return;
  registered = true;
  consoleRuntimeRegistry.register(jsConsoleRuntime);
  consoleRuntimeRegistry.register(pythonConsoleRuntime);
}
