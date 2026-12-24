import { useIsFocused } from 'expo-router';

/**
 * Whether the screen this component is on is the one the user sees. expo-router's hook throws outside a navigator
 * (modals mounted at the root, component tests); such a component counts as focused. The hook only reads a context
 * (React `use`), so the try/catch keeps the hook order stable, and content that mounts after its screen got focus
 * reads the right value at once (the `focus` event is not replayed to it).
 */
export function useScreenFocused(): boolean {
  try {
    return useIsFocused();
  } catch {
    return true;
  }
}
