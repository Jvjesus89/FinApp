"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CreditCard,
  LayoutDashboard,
  LogIn,
  LogOut,
  PiggyBank,
  Receipt,
  Repeat,
  Tags,
  Upload,
  Wallet,
} from "lucide-react";
import { createClient, getSupabaseBrowserConfig } from "@/lib/supabase/client";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/cartoes", label: "Cartões", icon: CreditCard },
  { href: "/receitas", label: "Receitas", icon: PiggyBank },
  { href: "/despesas", label: "Despesas", icon: Wallet },
  { href: "/recorrentes", label: "Recorrentes", icon: Repeat },
  { href: "/importar", label: "Importar fatura", icon: Upload },
  { href: "/categorias", label: "Categorias", icon: Tags },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    if (!getSupabaseBrowserConfig()) {
      router.replace("/login");
      return;
    }

    const supabase = createClient();
    void supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        router.replace("/login");
        return;
      }
      setSignedIn(true);
      setReady(true);
    });
  }, [router]);

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-line bg-card lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-2 px-5 py-5">
          <Receipt className="h-5 w-5 text-accent" />
          <span className="text-lg font-semibold tracking-tight">Gastos.app</span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
          {NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm whitespace-nowrap ${
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-muted hover:bg-background hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="px-3 pb-5">
          {signedIn ? (
            <button
              onClick={signOut}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:bg-background hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
              Sair
            </button>
          ) : (
            <Link
              href="/login"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-accent hover:bg-background"
            >
              <LogIn className="h-4 w-4" />
              Entrar
            </Link>
          )}
        </div>
      </aside>
      <main className="px-4 py-6 sm:px-8">{ready ? children : null}</main>
    </div>
  );
}
