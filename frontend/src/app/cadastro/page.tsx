"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Receipt } from "lucide-react";
import { Button, Card, ErrorText, Field, Input } from "@/components/ui";
import { createClient, getSupabaseBrowserConfig } from "@/lib/supabase/client";

const MISSING_ENV =
  "Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no Vercel (Production e Preview) e faça Redeploy.";

export default function SignupPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    getSupabaseBrowserConfig() ? null : MISSING_ENV,
  );
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const configured = Boolean(getSupabaseBrowserConfig());

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    try {
      const supabase = createClient();
      const { data, error: signError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } },
      });
      if (signError) {
        setError(signError.message);
        return;
      }
      if (data.session) {
        router.replace("/");
        router.refresh();
        return;
      }
      setInfo("Conta criada. Verifique seu e-mail para confirmar o cadastro.");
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
          <h1 className="text-xl font-semibold">Criar conta</h1>
        </div>
        <form className="space-y-4" onSubmit={onSubmit}>
          <Field label="Nome">
            <Input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </Field>
          <Field label="E-mail">
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Senha">
            <Input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <ErrorText>{error}</ErrorText>
          {info ? <p className="text-sm text-income">{info}</p> : null}
          <Button type="submit" className="w-full" disabled={loading || !configured}>
            {loading ? "Criando..." : "Cadastrar"}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-muted">
          Já tem conta?{" "}
          <Link href="/login" className="text-accent hover:underline">
            Entrar
          </Link>
        </p>
      </Card>
    </div>
  );
}
