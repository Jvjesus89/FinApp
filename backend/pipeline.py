from collections import Counter
from typing import Any, Dict, List, Optional, Union

from db import DatabaseManager
from llm_categorizer import resolve_pending_categories
from pdf_parser import parse_statement

PdfSource = Union[str, bytes, bytearray]


def preview_invoice(
    pdf_source: PdfSource,
    user_id: str,
    access_token: str,
    bank_name: Optional[str] = None,
) -> List[Dict[str, Any]]:
    transactions = parse_statement(pdf_source, bank_name=bank_name)
    transactions = resolve_pending_categories(transactions)

    db = DatabaseManager(access_token=access_token)
    categories = db.get_user_categories(user_id, kind="expense")
    by_legacy = {c.get("legacy_key"): c for c in categories if c.get("legacy_key")}
    fallback = by_legacy.get("Others") or (categories[0] if categories else None)

    preview: List[Dict[str, Any]] = []
    for item in transactions:
        mapped = by_legacy.get(item.get("category")) or fallback
        group = (mapped or {}).get("category_groups") or {}
        if isinstance(group, list):
            group = group[0] if group else {}
        preview.append({
            "transaction_date": item["transaction_date"],
            "description": item["description"],
            "amount": float(item["amount"]),
            "current_installment": item.get("current_installment", 1),
            "total_installments": item.get("total_installments", 1),
            "statement_month": item["statement_month"],
            "legacy_key": item.get("category"),
            "category_id": mapped["id"] if mapped else None,
            "category_name": mapped["name"] if mapped else item.get("category"),
            "group_id": group.get("id") or mapped.get("group_id") if mapped else None,
            "group_name": group.get("name") if mapped else None,
        })
    return preview


def infer_statement_month(transactions: List[Dict[str, Any]]) -> str:
    months = [t.get("statement_month") for t in transactions if t.get("statement_month")]
    if not months:
        from datetime import datetime
        return datetime.now().strftime("%Y-%m")
    return Counter(months).most_common(1)[0][0]


def confirm_invoice(
    user_id: str,
    access_token: str,
    credit_card_id: str,
    transactions: List[Dict[str, Any]],
    file_name: Optional[str] = None,
    statement_month: Optional[str] = None,
) -> Dict[str, Any]:
    db = DatabaseManager(access_token=access_token)
    card = db.get_credit_card(user_id, credit_card_id)
    if not card:
        raise ValueError("Cartão não encontrado.")

    month = statement_month or infer_statement_month(transactions)
    invoice = db.create_invoice(user_id, credit_card_id, month, file_name)

    rows = []
    for item in transactions:
        category_id = item.get("category_id")
        if not category_id:
            mapped = db.map_legacy_category(user_id, item.get("legacy_key") or "Others")
            category_id = mapped["id"] if mapped else None
        if not category_id:
            continue
        rows.append({
            "user_id": user_id,
            "credit_card_id": credit_card_id,
            "category_id": category_id,
            "invoice_id": invoice["id"],
            "type": "expense",
            "payment_method": "credit_card",
            "transaction_date": item["transaction_date"],
            "description": item["description"],
            "amount": float(item["amount"]),
            "current_installment": item.get("current_installment", 1),
            "total_installments": item.get("total_installments", 1),
            "statement_month": item.get("statement_month") or month,
            "source": "invoice_import",
        })

    inserted = 0
    if rows:
        try:
            inserted = db.insert_imported_transactions(rows)
        except Exception:
            inserted = 0
            for row in rows:
                try:
                    inserted += db.insert_imported_transactions([row])
                except Exception:
                    continue

    return {
        "invoice_id": invoice["id"],
        "statement_month": month,
        "inserted": inserted,
        "total": len(rows),
    }
