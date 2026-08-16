import os
import sqlite3
import logging
import uuid
from typing import List, Dict, Any, Optional

from dotenv import load_dotenv

logger = logging.getLogger(__name__)


class DatabaseManager:
    def __init__(
        self,
        supabase_url: Optional[str] = None,
        supabase_key: Optional[str] = None,
        access_token: Optional[str] = None,
        db_path: Optional[str] = None,
    ):
        load_dotenv()
        self.db_path = db_path or "gastos_local.db"
        self.supabase_url = supabase_url or os.getenv("SUPABASE_URL")
        self.supabase_key = (
            supabase_key
            or os.getenv("SUPABASE_ANON_KEY")
            or os.getenv("SUPABASE_KEY")
        )
        self.access_token = access_token
        self.client = None

        if self.supabase_url and self.supabase_key and "your-project" not in self.supabase_url:
            try:
                from supabase import create_client

                self.client = create_client(self.supabase_url, self.supabase_key)
                if self.access_token:
                    self.client.postgrest.auth(self.access_token)
                logger.info("Connected to Supabase PostgreSQL database.")
            except Exception as e:
                logger.error(f"Failed to connect to Supabase: {e}. Falling back to SQLite.")

        if not self.client:
            self._init_local_sqlite()

    def _init_local_sqlite(self):
        with sqlite3.connect(self.db_path) as conn:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS transactions (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    credit_card_id TEXT,
                    category_id TEXT,
                    invoice_id TEXT,
                    type TEXT DEFAULT 'expense',
                    payment_method TEXT DEFAULT 'credit_card',
                    bank_name TEXT,
                    transaction_date TEXT NOT NULL,
                    description TEXT NOT NULL,
                    category TEXT,
                    amount REAL NOT NULL,
                    current_installment INTEGER DEFAULT 1,
                    total_installments INTEGER DEFAULT 1,
                    statement_month TEXT NOT NULL,
                    source TEXT DEFAULT 'manual',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)
            existing = {row[1] for row in conn.execute("PRAGMA table_info(transactions)").fetchall()}
            extras = {
                "user_id": "TEXT",
                "credit_card_id": "TEXT",
                "category_id": "TEXT",
                "invoice_id": "TEXT",
                "type": "TEXT DEFAULT 'expense'",
                "payment_method": "TEXT DEFAULT 'credit_card'",
                "bank_name": "TEXT",
                "category": "TEXT",
                "source": "TEXT DEFAULT 'manual'",
            }
            for column, definition in extras.items():
                if column not in existing:
                    conn.execute(f"ALTER TABLE transactions ADD COLUMN {column} {definition}")
            conn.execute("""
                CREATE INDEX IF NOT EXISTS idx_transactions_month_cat
                ON transactions (statement_month, category);
            """)

    def get_credit_card(self, user_id: str, card_id: str) -> Optional[Dict[str, Any]]:
        if not self.client:
            return None
        response = (
            self.client.table("credit_cards")
            .select("*")
            .eq("id", card_id)
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
        return response.data[0] if response.data else None

    def get_user_categories(self, user_id: str, kind: Optional[str] = None) -> List[Dict[str, Any]]:
        if not self.client:
            return []
        query = (
            self.client.table("categories")
            .select("id, name, kind, legacy_key, group_id, category_groups(id, name, color, kind)")
            .eq("user_id", user_id)
        )
        if kind:
            query = query.eq("kind", kind)
        response = query.execute()
        return response.data or []

    def map_legacy_category(self, user_id: str, legacy_key: str, kind: str = "expense") -> Optional[Dict[str, Any]]:
        categories = self.get_user_categories(user_id, kind=kind)
        match = next((c for c in categories if c.get("legacy_key") == legacy_key), None)
        if match:
            return match
        return next((c for c in categories if c.get("legacy_key") == "Others"), categories[0] if categories else None)

    def create_invoice(
        self,
        user_id: str,
        credit_card_id: str,
        statement_month: str,
        file_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not self.client:
            raise RuntimeError("Supabase é obrigatório para importar faturas.")
        response = (
            self.client.table("invoices")
            .insert({
                "user_id": user_id,
                "credit_card_id": credit_card_id,
                "statement_month": statement_month,
                "file_name": file_name,
            })
            .execute()
        )
        if not response.data:
            raise RuntimeError("Falha ao criar registro da fatura.")
        return response.data[0]

    def insert_imported_transactions(self, rows: List[Dict[str, Any]]) -> int:
        if not rows:
            return 0
        if not self.client:
            return self._insert_sqlite(rows)

        response = self.client.table("transactions").insert(rows).execute()
        return len(response.data) if response.data else len(rows)

    def insert_transactions(self, transactions: List[Dict[str, Any]]) -> int:
        """Compatível com o CLI/testes: aceita o formato legado (category string)."""
        if not transactions:
            return 0

        if self.client and self.access_token:
            user_id = transactions[0].get("user_id")
            if not user_id:
                logger.error("user_id é obrigatório para persistir no Supabase.")
                return 0
            rows = []
            for t in transactions:
                category_id = t.get("category_id")
                if not category_id:
                    mapped = self.map_legacy_category(user_id, t.get("category", "Others"))
                    category_id = mapped["id"] if mapped else None
                if not category_id:
                    continue
                rows.append({
                    "user_id": user_id,
                    "credit_card_id": t.get("credit_card_id"),
                    "category_id": category_id,
                    "invoice_id": t.get("invoice_id"),
                    "type": t.get("type", "expense"),
                    "payment_method": t.get("payment_method", "credit_card"),
                    "transaction_date": t["transaction_date"],
                    "description": t["description"],
                    "amount": float(t["amount"]),
                    "current_installment": t.get("current_installment", 1),
                    "total_installments": t.get("total_installments", 1),
                    "statement_month": t["statement_month"],
                    "source": t.get("source", "invoice_import"),
                })
            return self.insert_imported_transactions(rows)

        return self._insert_sqlite(transactions)

    def _insert_sqlite(self, transactions: List[Dict[str, Any]]) -> int:
        inserted = 0
        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()
            for t in transactions:
                t_id = t.get("id") or str(uuid.uuid4())
                try:
                    cursor.execute("""
                        INSERT OR IGNORE INTO transactions (
                            id, user_id, credit_card_id, category_id, invoice_id, type,
                            payment_method, bank_name, transaction_date, description, category,
                            amount, current_installment, total_installments, statement_month, source
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, (
                        t_id,
                        t.get("user_id"),
                        t.get("credit_card_id"),
                        t.get("category_id"),
                        t.get("invoice_id"),
                        t.get("type", "expense"),
                        t.get("payment_method", "credit_card"),
                        t.get("bank_name"),
                        t["transaction_date"],
                        t["description"],
                        t.get("category"),
                        float(t["amount"]),
                        t.get("current_installment", 1),
                        t.get("total_installments", 1),
                        t["statement_month"],
                        t.get("source", "manual"),
                    ))
                    if cursor.rowcount > 0:
                        inserted += 1
                except Exception as err:
                    logger.warning(f"Failed inserting record {t}: {err}")
            conn.commit()
        logger.info(f"Inserted {inserted} new transactions into local SQLite database.")
        return inserted

    def fetch_monthly_aggregates(self, user_id: Optional[str] = None) -> Dict[str, Dict[str, float]]:
        result: Dict[str, Dict[str, float]] = {}

        if self.client:
            try:
                query = self.client.table("monthly_aggregates").select(
                    "statement_month, category_name, legacy_key, total, type"
                )
                if user_id:
                    query = query.eq("user_id", user_id)
                query = query.eq("type", "expense")
                data = query.execute().data or []
                for row in data:
                    month = row["statement_month"]
                    label = row.get("legacy_key") or row.get("category_name")
                    amount = float(row["total"])
                    result.setdefault(month, {})
                    result[month][label] = result[month].get(label, 0.0) + amount
                return result
            except Exception as e:
                logger.error(f"Error querying Supabase aggregates: {e}. Reading from SQLite instead.")

        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT statement_month, COALESCE(category, 'Others'), SUM(amount)
                FROM transactions
                WHERE COALESCE(type, 'expense') = 'expense'
                GROUP BY statement_month, COALESCE(category, 'Others')
                ORDER BY statement_month ASC
            """)
            for month, category, total in cursor.fetchall():
                result.setdefault(month, {})
                result[month][category] = round(total, 2)

        return result
