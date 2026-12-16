import type { Transition, Variants } from 'motion/react';

export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const MOTION_TIMINGS = {
  micro: 0.11,
  button: 0.14,
  hover: 0.16,
  dropdown: 0.16,
  dialog: 0.21,
  page: 0.2,
  progress: 0.38,
} as const;

export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 34,
  mass: 0.75,
};

export const SPRING_TAB: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

export const SPRING_GENTLE: Transition = {
  type: 'spring',
  stiffness: 280,
  damping: 26,
  mass: 0.9,
};

export const PAGE_VARIANTS: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_TIMINGS.page, ease: MOTION_EASE },
  },
};

export const MODAL_BACKDROP_VARIANTS: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.15 } },
  exit: { opacity: 0, transition: { duration: 0.13 } },
};

export const MODAL_PANEL_VARIANTS: Variants = {
  initial: { opacity: 0, scale: 0.98, y: 10 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: MOTION_TIMINGS.dialog, ease: MOTION_EASE },
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    y: 8,
    transition: { duration: 0.15, ease: MOTION_EASE },
  },
};

export const DROPDOWN_VARIANTS: Variants = {
  initial: { opacity: 0, y: -4, scale: 0.99 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: MOTION_TIMINGS.dropdown, ease: MOTION_EASE },
  },
  exit: {
    opacity: 0,
    y: -3,
    scale: 0.99,
    transition: { duration: 0.12 },
  },
};

export const TASK_ROW_VARIANTS: Variants = {
  initial: { opacity: 0, y: 4 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.17, ease: MOTION_EASE },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.13, ease: MOTION_EASE },
  },
};

export const CALENDAR_SLIDE_VARIANTS: Variants = {
  initial: (dir: number) => ({ opacity: 0, x: dir > 0 ? 10 : -10 }),
  animate: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.18, ease: MOTION_EASE },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir > 0 ? -10 : 10,
    transition: { duration: 0.12, ease: MOTION_EASE },
  }),
};

export const CHECK_PATH_VARIANTS: Variants = {
  unchecked: { pathLength: 0, opacity: 0 },
  checked: {
    pathLength: 1,
    opacity: 1,
    transition: { duration: 0.18, ease: MOTION_EASE },
  },
};

export const STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.035 },
  },
};

export const STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.18, ease: MOTION_EASE },
  },
};
