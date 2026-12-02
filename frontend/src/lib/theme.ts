export const themes = [
  {
    value: "light",
    label: "Light (Default)",
    icon: "sun",
    group: "light",
    swatchBg: "#f6f6f9",
    swatchPanel: "#ffffff",
    swatchAccent: "#5b4bc4",
  },
  {
    value: "dark",
    label: "Dark",
    icon: "moon",
    group: "dark",
    swatchBg: "#131419",
    swatchPanel: "#1b1c23",
    swatchAccent: "#ada0ff",
  },
  {
    value: "blue",
    label: "Blue",
    icon: "sun",
    group: "light",
    swatchBg: "#f2f6fc",
    swatchPanel: "#ffffff",
    swatchAccent: "#245db8",
  },
  {
    value: "green",
    label: "Green",
    icon: "leaf",
    group: "dark",
    swatchBg: "#141519",
    swatchPanel: "#1c1d24",
    swatchAccent: "#36e07e",
  },
  {
    value: "purple",
    label: "Purple",
    icon: "sun",
    group: "light",
    swatchBg: "#f7f3fc",
    swatchPanel: "#ffffff",
    swatchAccent: "#7942ac",
  },
  {
    value: "pink",
    label: "Pink",
    icon: "sun",
    group: "light",
    swatchBg: "#fcf3f7",
    swatchPanel: "#ffffff",
    swatchAccent: "#ac326b",
  },
  {
    value: "orange",
    label: "Orange",
    icon: "sun",
    group: "light",
    swatchBg: "#fcf5ee",
    swatchPanel: "#ffffff",
    swatchAccent: "#a54c18",
  },
  {
    value: "teal",
    label: "Teal",
    icon: "leaf",
    group: "light",
    swatchBg: "#eff8f8",
    swatchPanel: "#ffffff",
    swatchAccent: "#1a7079",
  },
  {
    value: "sand",
    label: "Sand",
    icon: "sun",
    group: "light",
    swatchBg: "#f7f3eb",
    swatchPanel: "#fffcf6",
    swatchAccent: "#80602e",
  },
  {
    value: "midnight",
    label: "Midnight",
    icon: "moon",
    group: "dark",
    swatchBg: "#101827",
    swatchPanel: "#172338",
    swatchAccent: "#90bbff",
  },
] as const;

export type Theme = (typeof themes)[number]["value"];
const storageKey = "mpc-autofill-theme";

export function readTheme(): Theme {
  try {
    const value = localStorage.getItem(storageKey);
    if (value === "zero") return "green";
    const selected = themes.find((theme) => theme.value === value);
    if (selected) return selected.value;
  } catch {
    /* Appearance still works when storage is unavailable. */
  }
  // Unset, legacy System, and invalid preferences use the explicit default.
  return "light";
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    /* Keep the choice for this session. */
  }
  applyTheme(theme);
}
