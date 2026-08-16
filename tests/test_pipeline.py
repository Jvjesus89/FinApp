import pytest
from db import DatabaseManager
from analytics import generate_budget_insights


def test_database_manager_sqlite_fallback(tmp_path, monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "")
    monkeypatch.setenv("SUPABASE_KEY", "")
    
    db = DatabaseManager(db_path=str(tmp_path / "gastos_test.db"))
    sample_txs = [
        {
            "bank_name": "Inter",
            "transaction_date": "2026-05-15",
            "description": "iFood *Lanche",
            "category": "Food",
            "amount": 45.50,
            "current_installment": 1,
            "total_installments": 1,
            "statement_month": "2026-05"
        },
        {
            "bank_name": "Nubank",
            "transaction_date": "2026-05-18",
            "description": "Uber *Trip",
            "category": "Transport",
            "amount": 22.10,
            "current_installment": 1,
            "total_installments": 1,
            "statement_month": "2026-05"
        }
    ]

    inserted = db.insert_transactions(sample_txs)
    assert inserted >= 1

    aggregates = db.fetch_monthly_aggregates()
    assert "2026-05" in aggregates
    assert aggregates["2026-05"]["Food"] == 45.50


def test_analytics_fallback_insights():
    sample_totals = {
        "2026-05": {"Food": 500.0, "Transport": 200.0, "Leisure": 150.0},
        "2026-06": {"Food": 550.0, "Transport": 220.0, "Leisure": 180.0},
        "2026-07": {"Food": 600.0, "Transport": 190.0, "Leisure": 210.0}
    }

    insights = generate_budget_insights(sample_totals)
    assert "savings_opportunities" in insights
    assert "category_limits" in insights
    assert len(insights["savings_opportunities"]) == 3
    assert "Food" in insights["category_limits"]
