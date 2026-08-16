import { TransactionPage } from "@/components/transaction-page";

export default function ReceitasPage() {
  return (
    <TransactionPage
      kind="income"
      title="Receitas"
      subtitle="Lançamentos avulsos. Para salário mensal, use Recorrentes."
    />
  );
}
