"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brain, Cpu, Plug, Sunrise } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Command", icon: Cpu },
  { href: "/memory", label: "Memory", icon: Brain },
  { href: "/brief", label: "Brief", icon: Sunrise },
  { href: "/integrations", label: "Google", icon: Plug },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#030408]/75 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-xl border border-[#ff3046]/40 bg-[#ff3046]/10 shadow-[0_0_20px_rgba(255,48,70,0.2)]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff3046] shadow-[0_0_12px_#ff3046]" />
            <span className="animate-ping absolute h-2.5 w-2.5 rounded-full bg-[#ff3046] opacity-60" />
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-sm font-bold tracking-[0.28em] text-white group-hover:text-[#ff3046] transition-colors">
              ULTRON
            </span>
            <span className="hidden sm:block font-mono text-[9px] tracking-[0.2em] text-cyan-400/75">
              NEURAL OS // ONLINE
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] p-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? "bg-gradient-to-r from-[#ff3046]/25 to-cyan-500/15 text-white border border-[#ff3046]/50 shadow-[0_0_18px_rgba(255,48,70,0.25)]"
                    : "text-zinc-400 hover:text-cyan-300 hover:bg-white/[0.04] border border-transparent"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? "text-[#ff3046]" : ""}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
