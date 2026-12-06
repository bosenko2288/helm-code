/* oxlint-disable t3code/no-untranslated-copy -- colour values, not copy */
// fork: the Helm theme. Deep navy with the blue of the Helm Code icon as the accent.
import type { ThemeColors, ThemeDefinition } from "@t3tools/shared/themePalettes";

interface Tone {
  readonly canvas: string;
  readonly sidebar: string;
  readonly raised: string;
  readonly overlay: string;
  readonly text: string;
  readonly muted: string;
  readonly border: string;
  readonly input: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly soft: string;
  readonly rowHover: string;
  readonly rowActive: string;
  readonly rowSelected: string;
  readonly code: string;
  readonly terminal: string;
  readonly error: string;
  readonly errorText: string;
  readonly errorSurface: string;
  readonly warning: string;
  readonly warningText: string;
  readonly warningSurface: string;
  readonly searchBackground: string;
  readonly searchForeground: string;
}

function colorsFrom(t: Tone): ThemeColors {
  return {
    canvas: t.canvas,
    chrome: t.canvas,
    toolbar: t.canvas,
    toolbarForeground: t.text,
    toolbarBorder: t.border,
    toolbarControl: t.soft,
    toolbarControlForeground: t.text,
    toolbarControlHover: t.rowHover,
    surface: t.canvas,
    surfaceRaised: t.raised,
    surfaceOverlay: t.overlay,
    text: t.text,
    textMuted: t.muted,
    border: t.border,
    input: t.input,
    focus: t.accent,
    accent: t.accent,
    accentForeground: t.onAccent,
    secondary: t.soft,
    secondaryForeground: t.text,
    muted: t.raised,
    mutedForeground: t.muted,
    placeholder: t.muted,
    secondaryLabel: t.muted,
    iconMuted: t.muted,
    error: t.error,
    errorForeground: t.errorText,
    errorSurface: t.errorSurface,
    warning: t.warning,
    warningForeground: t.warningText,
    warningSurface: t.warningSurface,
    update: t.accent,
    updateForeground: t.accent,
    updateSurface: t.soft,
    accentSurface: t.rowActive,
    accentSurfaceForeground: t.text,
    messageSurface: t.rowActive,
    messageForeground: t.text,
    messageAction: t.accent,
    messageActionForeground: t.onAccent,
    messageActionHover: t.accent,
    codeBackground: t.code,
    codeForeground: t.text,
    searchMatchBackground: t.searchBackground,
    searchMatchForeground: t.searchForeground,
    searchMatchActiveBackground: t.warning,
    searchMatchActiveForeground: t.searchForeground,
    sidebar: t.sidebar,
    sidebarForeground: t.text,
    sidebarMutedForeground: t.muted,
    sidebarControlSurface: t.soft,
    sidebarRowHover: t.rowHover,
    sidebarRowActive: t.rowActive,
    sidebarRowSelected: t.rowSelected,
    sidebarBorder: t.border,
    terminalBackground: t.terminal,
    terminalForeground: t.text,
    terminalCursor: t.accent,
    terminalSelection: t.rowSelected,
    terminalScrollbar: t.border,
    terminalScrollbarHover: t.input,
  };
}

const DARK: Tone = {
  canvas: "oklch(0.2 0.04 262)",
  sidebar: "oklch(0.235 0.045 262)",
  raised: "oklch(0.25 0.045 262)",
  overlay: "oklch(0.285 0.05 262)",
  text: "oklch(0.95 0.012 250)",
  muted: "oklch(0.72 0.03 255)",
  border: "oklch(0.33 0.045 262)",
  input: "oklch(0.4 0.05 262)",
  accent: "oklch(0.7 0.15 258)",
  onAccent: "oklch(0.16 0.04 262)",
  soft: "oklch(0.3 0.05 262)",
  rowHover: "oklch(0.28 0.055 262)",
  rowActive: "oklch(0.32 0.075 262)",
  rowSelected: "oklch(0.35 0.09 262)",
  code: "oklch(0.225 0.04 262)",
  terminal: "oklch(0.175 0.04 262)",
  error: "oklch(0.66 0.21 25)",
  errorText: "oklch(0.72 0.18 22)",
  errorSurface: "oklch(0.29 0.06 20)",
  warning: "oklch(0.77 0.17 65)",
  warningText: "oklch(0.83 0.17 81)",
  warningSurface: "oklch(0.32 0.04 84)",
  searchBackground: "oklch(0.55 0.1 85)",
  searchForeground: "oklch(0.97 0 0)",
};

const LIGHT: Tone = {
  canvas: "oklch(0.985 0.006 255)",
  sidebar: "oklch(0.95 0.018 255)",
  raised: "oklch(0.965 0.01 255)",
  overlay: "oklch(1 0 0)",
  text: "oklch(0.24 0.045 262)",
  muted: "oklch(0.5 0.035 258)",
  border: "oklch(0.88 0.02 255)",
  input: "oklch(0.82 0.03 255)",
  accent: "oklch(0.52 0.19 262)",
  onAccent: "oklch(0.99 0.005 255)",
  soft: "oklch(0.93 0.02 255)",
  rowHover: "oklch(0.915 0.03 258)",
  rowActive: "oklch(0.885 0.045 260)",
  rowSelected: "oklch(0.86 0.06 260)",
  code: "oklch(0.96 0.01 255)",
  terminal: "oklch(0.985 0.006 255)",
  error: "oklch(0.64 0.237 25)",
  errorText: "oklch(0.51 0.21 28)",
  errorSurface: "oklch(0.94 0.02 10)",
  warning: "oklch(0.77 0.17 65)",
  warningText: "oklch(0.55 0.155 45)",
  warningSurface: "oklch(0.955 0.016 82)",
  searchBackground: "oklch(0.915 0.11 85)",
  searchForeground: "oklch(0.22 0.03 77)",
};

export const HELM_THEME: ThemeDefinition = {
  id: "helm",
  label: "Helm",
  appearance: "dark",
  colors: colorsFrom(DARK),
  variants: { light: colorsFrom(LIGHT) },
};
