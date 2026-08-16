import logging
import os
import sys
from pathlib import Path
from typing import List, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

load_dotenv(ROOT / ".env")

from analytics import generate_budget_insights
from backend.auth import get_current_user
from backend.pipeline import confirm_invoice, infer_statement_month, preview_invoice
from db import DatabaseManager

logger = logging.getLogger(__name__)
app = FastAPI(title="Gastos.app API", version="1.0.0")

origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PreviewItem(BaseModel):
    transaction_date: str
    description: str
    amount: float
    current_installment: int = 1
    total_installments: int = 1
    statement_month: str
    legacy_key: Optional[str] = None
    category_id: Optional[str] = None
    category_name: Optional[str] = None
    group_id: Optional[str] = None
    group_name: Optional[str] = None


class ConfirmPayload(BaseModel):
    credit_card_id: str
    file_name: Optional[str] = None
    statement_month: Optional[str] = None
    transactions: List[PreviewItem] = Field(default_factory=list)


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/invoices/preview")
async def invoices_preview(
    file: UploadFile = File(...),
    card_id: str = Form(...),
    bank_name: Optional[str] = Form(None),
    user: dict = Depends(get_current_user),
):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Envie um arquivo PDF da fatura.")

    db = DatabaseManager(access_token=user["token"])
    card = db.get_credit_card(user["id"], card_id)
    if not card:
        raise HTTPException(status_code=404, detail="Cartão não encontrado.")

    pdf_bytes = await file.read()
    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="O PDF enviado está vazio.")

    try:
        items = preview_invoice(
            pdf_bytes,
            user_id=user["id"],
            access_token=user["token"],
            bank_name=bank_name or card.get("bank_name"),
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Falha ao pré-visualizar fatura")
        raise HTTPException(status_code=500, detail=f"Falha ao ler a fatura: {exc}") from exc

    if not items:
        raise HTTPException(
            status_code=422,
            detail="Nenhuma transação encontrada neste PDF. Confira se é uma fatura Inter ou Nubank.",
        )

    return {
        "credit_card_id": card_id,
        "file_name": file.filename,
        "statement_month": infer_statement_month(items),
        "transactions": items,
        "categories": db.get_user_categories(user["id"], kind="expense"),
    }


@app.post("/invoices/confirm")
def invoices_confirm(payload: ConfirmPayload, user: dict = Depends(get_current_user)):
    if not payload.transactions:
        raise HTTPException(status_code=400, detail="Nenhuma transação para importar.")
    try:
        result = confirm_invoice(
            user_id=user["id"],
            access_token=user["token"],
            credit_card_id=payload.credit_card_id,
            transactions=[item.model_dump() for item in payload.transactions],
            file_name=payload.file_name,
            statement_month=payload.statement_month,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Falha ao gravar fatura: {exc}") from exc
    return result


@app.get("/analytics/insights")
def analytics_insights(user: dict = Depends(get_current_user)):
    db = DatabaseManager(access_token=user["token"])
    aggregates = db.fetch_monthly_aggregates(user_id=user["id"])
    insights = generate_budget_insights(aggregates)
    return {"aggregates": aggregates, "insights": insights}
