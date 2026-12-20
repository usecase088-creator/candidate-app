// D36 item 6 (client approved 2026-12-20): the sign-in screens slide up over the screen the visitor was on, like the
// sign-in sheets of other apps, and close with a ✕ (AuthClose). Kept here so the root layout and the tests agree.
export const AUTH_SCREEN_OPTIONS = {
  headerShown: false,
  presentation: 'modal',
  animation: 'slide_from_bottom',
  // Review of 6b83470 (bug 8): the iOS swipe-down would close the sheet without the ✕'s clean-up (closeSignIn).
  gestureEnabled: false,
} as const;
