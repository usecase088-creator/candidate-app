// The names of the screens on the root stack (the router keeps it inside its own "__root" route). Used to check that a
// move closes pushed screens instead of stacking a second copy of the tabs (review of 6b83470, bug 1).
type NavState = { routes?: { name: string; state?: NavState }[] };

export function rootStackNames(app: { getRouterState(): unknown }): string[] {
  const root = (app.getRouterState() as NavState | undefined)?.routes?.[0]?.state;
  return (root?.routes ?? []).map((r) => r.name);
}
