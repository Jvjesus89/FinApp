"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Button, Card, EmptyState, ErrorText, Field, Input, PageHeader, Select } from "@/components/ui";
import { apiFetch } from "@/lib/api";
import { useSupabase } from "@/lib/supabase/use-supabase";
import type { Category, CreditCard, PreviewItem } from "@/lib/types";
import { formatBRL } from "@/lib/utils";

type PreviewResponse = {
  credit_card_id: string;
  file_name: string;
  statement_month: string;
  transactions: PreviewItem[];
  categories: Category[];
};

export default function ImportarPage() {
  const supabase = useSupabase();
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [cardId, setCardId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    void supabase
      .from("credit_cards")
      .select("*")
      .order("name")
      .then(({ data }) => {
        const rows = (data as CreditCard[]) || [];
        setCards(rows);
        if (rows[0]) setCardId(rows[0].id);
      });
  }, [supabase]);

  async function getToken() {
    if (!supabase) throw new Error("Sessão expirada. Entre novamente.");
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error("Sessão expirada. Entre novamente.");
    return token;
  }

  async function onPreview(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    if (!file || !cardId) {
      setError("Escolha um cartão e um PDF.");
      return;
    }
    setLoading(true);
    try {
      const token = await getToken();
      const body = new FormData();
      body.append("file", file);
      body.append("card_id", cardId);
      const selected = cards.find((card) => card.id === cardId);
      if (selected) body.append("bank_name", selected.bank_name);
      const result = await apiFetch<PreviewResponse>("/invoices/preview", token, {
        method: "POST",
        body,
      });
      setPreview(result);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : "Falha ao ler a fatura.");
    } finally {
      setLoading(false);
    }
  }

  function updateRow(index: number, categoryId: string) {
    if (!preview) return;
    const category = preview.categories.find((item) => item.id === categoryId);
    const next = [...preview.transactions];
    next[index] = {
      ...next[index],
      category_id: categoryId,
      category_name: category?.name,
      group_name: category?.category_groups?.name,
    };
    setPreview({ ...preview, transactions: next });
  }

  async function onConfirm() {
    if (!preview) return;
    setSaving(true);
    setError(null);
    setInfo(null);
    try {
      const token = await getToken();
      const result = await apiFetch<{ inserted: number; total: number; statement_month: string }>(
        "/invoices/confirm",
        token,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            credit_card_id: preview.credit_card_id,
            file_name: preview.file_name,
            statement_month: preview.statement_month,
            transactions: preview.transactions,
          }),
        },
      );
      setInfo(`Importadas ${result.inserted} de ${result.total} transações (${result.statement_month}).`);
      setPreview(null);
      setFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao gravar a fatura.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <PageHeader
        title="Importar fatura"
        subtitle="Envie o PDF do Inter ou Nubank. Revise as categorias antes de confirmar."
      />
      <Card className="mb-6">
        <form className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end" onSubmit={onPreview}>
          <Field label="Cartão">
            <Select required value={cardId} onChange={(e) => setCardId(e.target.value)}>
              {cards.length === 0 ? <option value="">Cadastre um cartão primeiro</option> : null}
              {cards.map((card) => (
                <option key={card.id} value={card.id}>
                  {card.name} · {card.bank_name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="PDF da fatura">
            <Input
              type="file"
              accept="application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </Field>
          <Button type="submit" disabled={loading || cards.length === 0}>
            {loading ? "Lendo PDF..." : "Pré-visualizar"}
          </Button>
        </form>
        <ErrorText>{error}</ErrorText>
        {info ? <p className="mt-3 text-sm text-income">{info}</p> : null}
      </Card>

      {preview ? (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold">{preview.file_name}</p>
              <p className="text-sm text-muted">
                {preview.transactions.length} transações · mês {preview.statement_month}
              </p>
            </div>
            <Button type="button" onClick={onConfirm} disabled={saving}>
              {saving ? "Salvando..." : "Confirmar importação"}
            </Button>
          </div>
          {preview.transactions.length === 0 ? (
            <EmptyState>Nenhuma transação extraída.</EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-muted">
                  <tr>
                    <th className="pb-3 font-medium">Data</th>
                    <th className="pb-3 font-medium">Descrição</th>
                    <th className="pb-3 font-medium">Categoria</th>
                    <th className="pb-3 font-medium">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.transactions.map((row, index) => (
                    <tr key={`${row.description}-${index}`} className="border-t border-line">
                      <td className="py-2 whitespace-nowrap">{row.transaction_date}</td>
                      <td className="py-2">{row.description}</td>
                      <td className="py-2">
                        <Select
                          value={row.category_id || ""}
                          onChange={(e) => updateRow(index, e.target.value)}
                        >
                          {preview.categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td className="py-2 font-medium">{formatBRL(row.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}
    </AppShell>
  );
}
