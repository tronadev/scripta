/**
 * Lightweight browser-safe TypeScript syntax stripper.
 * Removes type declarations, interfaces, generics and type assertions
 * so simple TypeScript snippets can run inside the JS Console sandbox.
 */
export function stripTypeScriptAnnotations(code: string): string {
  return (
    code
      // Remove interface declarations (both multi-line and single-line with or without trailing semicolon)
      .replace(
        /(?:export\s+)?interface\s+[A-Za-z0-9_<>,\s]+(?:extends\s+[A-Za-z0-9_<>,.\s]+)?\s*\{[\s\S]*?\}(?:;)?/g,
        "",
      )
      // Remove type alias declarations
      .replace(/(?:export\s+)?type\s+[A-Za-z0-9_<>,\s]+=\s*[\s\S]*?;/g, "")
      // Remove 'as Type' type assertions
      .replace(/\s+as\s+[A-Za-z0-9_<>[\]|&\s]+/g, "")
      // Remove return type annotations on functions: '): string {' or '): void =>'
      .replace(/\):\s*[A-Za-z0-9_<>[\],|\s&'"]+(?=\s*(=>|\{))/g, ") ")
      // Remove parameter and variable type annotations: ': string', ': number', etc. (not in object literals)
      .replace(/:\s*[A-Za-z0-9_<>[\],|\s&'"]+(?=[=,)])/g, "")
      // Remove generic parameters: '<T>'
      .replace(/<[A-Za-z0-9_,\s]+>(?=\s*[(/{])/g, "")
  );
}
