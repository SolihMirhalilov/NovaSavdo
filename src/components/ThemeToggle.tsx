import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

/** Light/dark switch; the choice is saved in this browser. */
export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("nova-theme", next ? "dark" : "light");
    setDark(next);
  };
  return (
    <button type="button" onClick={toggle} aria-label={dark ? "Light mode" : "Dark mode"} className={className ?? "rounded-lg p-2 hover:bg-muted"}>
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
