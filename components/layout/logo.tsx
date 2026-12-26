import { cn } from "@/lib/utils";

interface LogoProps {
  collapsed?: boolean;
  className?: string;
}

export function Logo({ collapsed = false, className }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5 min-w-0", className)}>
      <div className="eos-logo-mark relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-primary-foreground">
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M3 11.2L6.2 7.8L8.6 10L13 4.8"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.1 4.8H13V7.7"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col min-w-0 leading-none">
          <span className="truncate text-sm font-semibold tracking-tight text-foreground">
            Evolve OS
          </span>
          <span className="mt-0.5 truncate text-[10px] font-medium text-muted-foreground">
            Personal Growth
          </span>
        </div>
      )}
    </div>
  );
}
