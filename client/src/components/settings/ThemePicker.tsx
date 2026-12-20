import { THEME_OPTIONS, type Theme } from "@/lib/theme";

interface ThemePickerProps {
  value: Theme;
  onChange: (theme: Theme) => void;
}

const LABELS: Readonly<Record<Theme, string>> = { light: "Light", dark: "Dark", system: "System" };

export function ThemePicker({ value, onChange }: ThemePickerProps) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {THEME_OPTIONS.map((theme) => {
        const selected = theme === value;
        return (
          <button
            key={theme}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(theme)}
            className={`rounded-lg border px-4 py-3 text-sm font-medium transition ${
              selected
                ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950 dark:text-indigo-300"
                : "border-neutral-300 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
            }`}
          >
            {LABELS[theme]}
          </button>
        );
      })}
    </div>
  );
}
