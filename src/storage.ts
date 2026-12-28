// localStorage throws when the browser blocks it. Preferences are then
// simply forgotten at the end of the visit.
export function load(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}
export function forget(key: string) {
  try { localStorage.removeItem(key) } catch { /* see above */ }
}
export function save(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* see above */ }
}
