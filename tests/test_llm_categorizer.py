import pytest
from llm_categorizer import resolve_pending_categories, categorize_batch_llm


def test_categorize_batch_llm_fallback_without_keys():
    # Without keys set, it should fallback to 'Others' for unknown descriptions
    items = ["COMPRA MISTERIOSA 1", "ESTABELECIMENTO X"]
    res = categorize_batch_llm(items)
    assert len(res) == 2
    assert res == ["Others", "Others"]


def test_resolve_pending_categories():
    transactions = [
        {"description": "iFood *Restaurante", "category": "Food"},
        {"description": "LOJA DESCONHECIDA 123", "category": "PENDING_LLM"}
    ]
    resolved = resolve_pending_categories(transactions)
    assert resolved[0]["category"] == "Food"
    assert resolved[1]["category"] != "PENDING_LLM"
