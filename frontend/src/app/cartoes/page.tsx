"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Button, Card, EmptyState, ErrorText, Field, Input, PageHeader, Select } from "@/components/ui";
import { useSupabase } from "@/lib/supabase/use-supabase";
import type { CreditCard } from "@/lib/types";
import { BANKS, BRANDS, formatBRL } from "@/lib/utils";

type FormState = {
  id?: string;
  name: string;
  bank_name: string;
  brand: string;
  last_four: string;
  credit_limit: string;
  closing_day: string;
  due_day: string;
};

const emptyForm = (): FormState => ({
  name: "",
  bank_name: "Nubank",
  brand: "Mastercard",
  last_four: "",
  credit_limit: "",
  closing_day: "",
  due_day: "",
});

export default function CartoesPage() {
  const supabase = useSupabase();
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    if (!supabase) return;
    const { data } = await supabase.from("credit_cards").select("*").order("name");
    setCards((data as CreditCard[]) || []);
  }

  useEffect(() => {
    if (!supabase) return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    if (!supabase) return;
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (!userId) {
      setError("Sessão expirada.");
      setSaving(false);
      return;
    }
    const payload = {
      user_id: userId,
      name: form.name,
      bank_name: form.bank_name,
      brand: form.brand || null,
      last_four: form.last_four || null,
      credit_limit: form.credit_limit ? Number(form.credit_limit) : null,
      closing_day: form.closing_day ? Number(form.closing_day) : null,
      due_day: form.due_day ? Number(form.due_day) : null,
    };
    const query = form.id
      ? supabase.from("credit_cards").update(payload).eq("id", form.id)
      : supabase.from("credit_cards").insert(payload);
    const { error: saveError } = await query;
    setSaving(false);
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setForm(emptyForm());
    await load();
  }

  async function remove(id: string) {
    if (!supabase) return;
    await supabase.from("credit_cards").delete().eq("id", id);
    await load();
  }

  return (
    <AppShell>
      <PageHeader title="Cartões" subtitle="Cadastre os cartões usados na importação de faturas." />
      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <Card>
          <h2 className="mb-4 text-sm font-semibold">{form.id ? "Editar cartão" : "Novo cartão"}</h2>
          <form className="space-y-3" onSubmit={onSubmit}>
            <Field label="Apelido">
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Banco">
              <Select value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })}>
                {BANKS.map((bank) => (
                  <option key={bank}>{bank}</option>
                ))}
              </Select>
            </Field>
            <Field label="Bandeira">
              <Select value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })}>
                {BRANDS.map((brand) => (
                  <option key={brand}>{brand}</option>
                ))}
              </Select>
            </Field>
            <Field label="Final">
              <Input
                maxLength={4}
                value={form.last_four}
                onChange={(e) => setForm({ ...form, last_four: e.target.value.replace(/\D/g, "") })}
              />
            </Field>
            <Field label="Limite">
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.credit_limit}
                onChange={(e) => setForm({ ...form, credit_limit: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Fecha dia">
                <Input
                  type="number"
                  min="1"
                  max="31"
                  value={form.closing_day}
                  onChange={(e) => setForm({ ...form, closing_day: e.target.value })}
                />
              </Field>
              <Field label="Vence dia">
                <Input
                  type="number"
                  min="1"
                  max="31"
                  value={form.due_day}
                  onChange={(e) => setForm({ ...form, due_day: e.target.value })}
                />
              </Field>
            </div>
            <ErrorText>{error}</ErrorText>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? "Salvando..." : form.id ? "Atualizar" : "Adicionar"}
              </Button>
              {form.id ? (
                <Button type="button" variant="secondary" onClick={() => setForm(emptyForm())}>
                  Cancelar
                </Button>
              ) : null}
            </div>
          </form>
        </Card>
        <div className="grid gap-4 md:grid-cols-2">
          {cards.length === 0 ? (
            <Card>
              <EmptyState>Nenhum cartão cadastrado.</EmptyState>
            </Card>
          ) : (
            cards.map((card) => (
              <Card key={card.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{card.name}</p>
                    <p className="text-sm text-muted">
                      {card.bank_name}
                      {card.last_four ? ` •••• ${card.last_four}` : ""}
                    </p>
                  </div>
                  <span className="rounded-full bg-accent-soft px-2 py-1 text-xs text-accent">
                    {card.brand || "Cartão"}
                  </span>
                </div>
                <p className="mt-4 text-sm text-muted">
                  Limite {card.credit_limit ? formatBRL(Number(card.credit_limit)) : "—"}
                </p>
                <p className="text-sm text-muted">
                  Fecha dia {card.closing_day ?? "—"} · vence dia {card.due_day ?? "—"}
                </p>
                <div className="mt-4 flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      setForm({
                        id: card.id,
                        name: card.name,
                        bank_name: card.bank_name,
                        brand: card.brand || "Mastercard",
                        last_four: card.last_four || "",
                        credit_limit: card.credit_limit ? String(card.credit_limit) : "",
                        closing_day: card.closing_day ? String(card.closing_day) : "",
                        due_day: card.due_day ? String(card.due_day) : "",
                      })
                    }
                  >
                    Editar
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => remove(card.id)}>
                    Excluir
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
