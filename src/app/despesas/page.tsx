import { TransactionPage } from "@/components/transaction-page";

export default function DespesasPage() {
  return (
    <TransactionPage
      kind="expense"
      title="Despesas"
      subtitle="Lançamentos avulsos. Para aluguel e luz, use Recorrentes."
    />
  );
}
