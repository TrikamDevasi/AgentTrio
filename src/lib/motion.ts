export const UI_EASE = [0.22, 1, 0.36, 1] as const;
export const UI_DURATION = 0.22;

export const UI_TRANSITION = {
  duration: UI_DURATION,
  ease: UI_EASE,
} as const;

export const SECTION_TRANSITION = {
  duration: 0.32,
  ease: UI_EASE,
} as const;
