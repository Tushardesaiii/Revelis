// Small text helpers shared across inputs.

/**
 * Drop leading whitespace from a search/query string as the user types. Spaces
 * BETWEEN words are preserved (so "live music" still works); only spaces at the
 * very start are blocked — a lone leading space produces no results and looks
 * broken. Use in a search box's `onChangeText`.
 */
export function stripLeadingSpace(text: string): string {
  return text.replace(/^\s+/, '');
}
