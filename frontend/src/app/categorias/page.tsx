"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Button, Card, EmptyState, ErrorText, Field, Input, PageHeader, Select } from "@/components/ui";
import { useSupabase } from "@/lib/supabase/use-supabase";
import type { Category, CategoryGroup, Kind } from "@/lib/types";

export default function CategoriasPage() {
  const supabase = useSupabase();
  const [groups, setGroups] = useState<CategoryGroup[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [groupForm, setGroupForm] = useState({ name: "", kind: "expense" as Kind, color: "#0f766e" });
  const [catForm, setCatForm] = useState({ name: "", group_id: "", kind: "expense" as Kind });

  async function load() {
    if (!supabase) return;
    const [{ data: groupRows }, { data: catRows }] = await Promise.all([
      supabase.from("category_groups").select("*").not("user_id", "is", null).order("kind").order("name"),
      supabase.from("categories").select("*, category_groups(*)").not("user_id", "is", null).order("name"),
    ]);
    setGroups((groupRows as CategoryGroup[]) || []);
    setCategories((catRows as Category[]) || []);
    if (!catForm.group_id && groupRows?.[0]) {
      setCatForm((prev) => ({ ...prev, group_id: groupRows[0].id, kind: groupRows[0].kind as Kind }));
    }
  }

  useEffect(() => {
    if (!supabase) return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  async function addGroup(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!supabase) return;
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (!userId) return;
    const { error: saveError } = await supabase.from("category_groups").insert({
      user_id: userId,
      name: groupForm.name,
      kind: groupForm.kind,
      color: groupForm.color,
    });
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setGroupForm({ name: "", kind: "expense", color: "#0f766e" });
    await load();
  }

  async function addCategory(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!supabase) return;
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (!userId) return;
    const group = groups.find((item) => item.id === catForm.group_id);
    const { error: saveError } = await supabase.from("categories").insert({
      user_id: userId,
      name: catForm.name,
      group_id: catForm.group_id,
      kind: group?.kind || catForm.kind,
    });
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setCatForm({ ...catForm, name: "" });
    await load();
  }

  async function removeGroup(id: string) {
    if (!supabase) return;
    await supabase.from("category_groups").delete().eq("id", id);
    await load();
  }

  async function removeCategory(id: string) {
    if (!supabase) return;
    await supabase.from("categories").delete().eq("id", id);
    await load();
  }

  return (
    <AppShell>
      <PageHeader
        title="Categorias e grupos"
        subtitle="Os gráficos usam o grupo para agregar e a categoria para detalhar."
      />
      <ErrorText>{error}</ErrorText>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-sm font-semibold">Novo grupo</h2>
          <form className="grid gap-3 sm:grid-cols-[1fr_140px_90px_auto]" onSubmit={addGroup}>
            <Field label="Nome">
              <Input required value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} />
            </Field>
            <Field label="Tipo">
              <Select
                value={groupForm.kind}
                onChange={(e) => setGroupForm({ ...groupForm, kind: e.target.value as Kind })}
              >
                <option value="expense">Despesa</option>
                <option value="income">Receita</option>
              </Select>
            </Field>
            <Field label="Cor">
              <Input type="color" value={groupForm.color} onChange={(e) => setGroupForm({ ...groupForm, color: e.target.value })} />
            </Field>
            <div className="flex items-end">
              <Button type="submit">Adicionar</Button>
            </div>
          </form>
          <div className="mt-6 space-y-2">
            {groups.length === 0 ? <EmptyState>Nenhum grupo.</EmptyState> : null}
            {groups.map((group) => (
              <div key={group.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ background: group.color }} />
                  <span className="text-sm">{group.name}</span>
                  <span className="text-xs text-muted">{group.kind === "income" ? "Receita" : "Despesa"}</span>
                </div>
                <Button type="button" variant="ghost" onClick={() => removeGroup(group.id)}>
                  Excluir
                </Button>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="mb-4 text-sm font-semibold">Nova categoria</h2>
          <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={addCategory}>
            <Field label="Nome">
              <Input required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
            </Field>
            <Field label="Grupo">
              <Select
                required
                value={catForm.group_id}
                onChange={(e) => setCatForm({ ...catForm, group_id: e.target.value })}
              >
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex items-end">
              <Button type="submit">Adicionar</Button>
            </div>
          </form>
          <div className="mt-6 space-y-2">
            {categories.length === 0 ? <EmptyState>Nenhuma categoria.</EmptyState> : null}
            {categories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                <div>
                  <p className="text-sm">{cat.name}</p>
                  <p className="text-xs text-muted">{cat.category_groups?.name}</p>
                </div>
                <Button type="button" variant="ghost" onClick={() => removeCategory(cat.id)}>
                  Excluir
                </Button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
