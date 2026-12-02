"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brain, Cpu, Plug, Sunrise } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Core", icon: Cpu },
  { href: "/memory", label: "Memory", icon: Brain },
  { href: "/brief", label: "Brief", icon: Sunrise },
  { href: "/integrations", label: "Google", icon: Plug },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#030407]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5 group">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#ff3046] opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-[#ff3046] shadow-[0_0_12px_#ff3046]" />
          </span>
          <span className="font-mono text-sm sm:text-base font-bold tracking-[0.25em] text-white group-hover:text-[#ff3046] transition-colors">
            ULTRON
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:text-sm font-medium transition-all ${
                  active
                    ? "bg-[#ff3046]/15 text-[#ff3046] border border-[#ff3046]/50 shadow-[0_0_18px_rgba(255,48,70,0.25)]"
                    : "text-zinc-400 hover:text-cyan-300 hover:bg-white/5 border border-transparent"
                }`}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
