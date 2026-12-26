"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { useUIStore } from "@/stores/ui-store";

function DarkStyleSync() {
  const darkStyle = useUIStore((s) => s.darkStyle);

  React.useEffect(() => {
    document.documentElement.dataset.darkStyle = darkStyle;
  }, [darkStyle]);

  return null;
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <DarkStyleSync />
      {children}
    </NextThemesProvider>
  );
}
