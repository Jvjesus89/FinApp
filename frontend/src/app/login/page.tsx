"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Receipt } from "lucide-react";
import { Button, Card, ErrorText, Field, Input } from "@/components/ui";
import { createClient, getSupabaseBrowserConfig } from "@/lib/supabase/client";

const MISSING_ENV =
  "Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no Vercel (Production e Preview) e faça Redeploy.";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    getSupabaseBrowserConfig() ? null : MISSING_ENV,
  );
  const [loading, setLoading] = useState(false);
  const configured = Boolean(getSupabaseBrowserConfig());

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: signError } = await supabase.auth.signInWithPassword({ email, password });
      if (signError) {
        setError(signError.message);
        return;
      }
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : MISSING_ENV);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-2">
          <Receipt className="h-5 w-5 text-accent" />
          <h1 className="text-xl font-semibold">Entrar no Gastos.app</h1>
        </div>
        <form className="space-y-4" onSubmit={onSubmit}>
          <Field label="E-mail">
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Senha">
            <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" className="w-full" disabled={loading || !configured}>
            {loading ? "Entrando..." : "Entrar"}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-muted">
          Não tem conta?{" "}
          <Link href="/cadastro" className="text-accent hover:underline">
            Criar cadastro
          </Link>
        </p>
      </Card>
    </div>
  );
}
