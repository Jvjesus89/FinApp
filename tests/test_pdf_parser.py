import pytest
from pdf_parser import classify_local, parse_installments


def test_classify_local_food():
    assert classify_local("iFood *Restaurante") == "Food"
    assert classify_local("Supermercado Carrefour") == "Food"
    assert classify_local("Padaria da Esquina") == "Food"


def test_classify_local_transport():
    assert classify_local("UBER *TRIP") == "Transport"
    assert classify_local("Posto Shell 12") == "Transport"
    assert classify_local("Estacionamento Shopping") == "Transport"


def test_classify_local_leisure():
    assert classify_local("NETFLIX.COM") == "Leisure"
    assert classify_local("Spotify Brasil") == "Leisure"


def test_classify_local_shopping():
    assert classify_local("Shopee *compra") == "Shopping"
    assert classify_local("Mercado Livre") == "Shopping"


def test_classify_local_unknown():
    assert classify_local("LOJA DESCONHECIDA XYZ") is None


def test_parse_installments():
    assert parse_installments("COMPRA STORE (01/10)") == (1, 10)
    assert parse_installments("MAGALU - 2/5") == (2, 5)
    assert parse_installments("UBER TRIP") == (1, 1)
