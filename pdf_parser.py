import os
import re
import json
import time
import logging
import io
import pdfplumber
from datetime import datetime
from typing import List, Dict, Any, Optional, Union

PdfSource = Union[str, bytes, bytearray]

logging.basicConfig(level=logging.INFO)
logging.getLogger("pdfminer").setLevel(logging.ERROR)
logging.getLogger("pdfplumber").setLevel(logging.ERROR)
logger = logging.getLogger(__name__)

# Pre-defined deterministic rule-based mapping (Saves 90%+ of LLM Tokens)
CATEGORY_RULES: Dict[str, List[str]] = {
    "Food": [
        r"ifood", r"supermercado", r"padaria", r"confeita", r"subway", 
        r"restaurante", r"mcdonalds", r"outback", r"burger king", r"market",
        r"hortifruti", r"açougue", r"bar", r"lanchonete", r"atacadão", r"carrefour"
    ],
    "Transport": [
        r"uber", r"clickbus", r"posto", r"estacionamento", r"bus servicos",
        r"99app", r"shell", r"ipiranga", r"br mania", r"pedagio", r"sem parar", r"veloe"
    ],
    "Leisure": [
        r"netflix", r"fanaticos", r"spotify", r"cinema", r"steam", r"playstation",
        r"xbox", r"hbo", r"disney", r"amazon prime", r"ingressos", r"sympla"
    ],
    "Shopping": [
        r"shopee", r"comercio", r"barbearia", r"amazon", r"ali express", r"magalu",
        r"zara", r"c&a", r"renner", r"kabum", r"ponto frio", r"mercado livre", r"mercadopago"
    ],
    "Financial": [
        r"pix cred", r"juros", r"encargos", r"pagamento on line", r"iof", r"multa", r"anuidade"
    ],
    "Health": [
        r"farmacia", r"drogaria", r"drogasil", r"pague menos", r"hospital", r"consultorio", r"laboratorio"
    ],
    "Housing": [
        r"enel", r"sabesp", r"light", r"comgas", r"aluguel", r"condominio", r"leroy merlin"
    ]
}

MONTH_MAP_PT = {
    "jan": "01", "janeiro": "01",
    "fev": "02", "fevereiro": "02",
    "mar": "03", "março": "03", "marco": "03",
    "abr": "04", "abril": "04",
    "mai": "05", "maio": "05",
    "jun": "06", "junho": "06",
    "jul": "07", "julho": "07",
    "ago": "08", "agosto": "08",
    "set": "09", "setembro": "09",
    "out": "10", "outubro": "10",
    "nov": "11", "novembro": "11",
    "dez": "12", "dezembro": "12"
}


def classify_local(description: str) -> Optional[str]:
    """Classifies transaction description locally using deterministic regex rules ($0 cost)."""
    desc_lower = description.lower()
    for category, patterns in CATEGORY_RULES.items():
        for pattern in patterns:
            if re.search(pattern, desc_lower):
                return category
    return None  # Pass to LLM if unknown


def _as_bytes(source: PdfSource) -> bytes:
    if isinstance(source, (bytes, bytearray)):
        return bytes(source)
    with open(source, "rb") as handle:
        return handle.read()


def _open_pdf(source: PdfSource):
    return pdfplumber.open(io.BytesIO(_as_bytes(source)))


def parse_installments(description: str) -> tuple[int, int]:
    """Extracts installment metrics (current, total) from description string if present, e.g. 'UBER - 02/05' or 'STORE (1/3)'."""
    match = re.search(r'\(?(\d{1,2})[\s/-]*de[\s/-]*(\d{1,2})\)?', description, re.IGNORECASE)
    if not match:
        match = re.search(r'\(?(\d{1,2})/(\d{1,2})\)?', description)
    
    if match:
        curr, total = int(match.group(1)), int(match.group(2))
        if 1 <= curr <= total <= 99:
            return curr, total
    return 1, 1


def parse_inter_pdf(pdf_source: PdfSource) -> List[Dict[str, Any]]:
    """Extracts credit card transactions from Banco Inter invoice PDFs."""
    transactions = []
    pattern = re.compile(
        r'(\d{2})\s+de\s+(\w+)\.?\s+(\d{4})\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*R\$\s*([\d\.\,]+)',
        re.IGNORECASE
    )

    with _open_pdf(pdf_source) as pdf:
        for page in pdf.pages:
            text = page.extract_text()
            if not text:
                continue

            for match in pattern.findall(text):
                day, month_str, year, desc, benef, val = match
                month_num = MONTH_MAP_PT.get(month_str.lower().strip('.'), "01")
                date_formatted = f"{year}-{month_num}-{int(day):02d}"
                statement_month = f"{year}-{month_num}"

                full_desc = f"{desc.strip()} {benef.strip()}".strip()
                if "PAGAMENTO ON LINE" in full_desc.upper() or "PAGAMENTO DE FATURA" in full_desc.upper():
                    continue

                amount = float(val.replace('.', '').replace(',', '.'))
                curr_inst, total_inst = parse_installments(full_desc)
                cat = classify_local(full_desc)

                transactions.append({
                    "bank_name": "Inter",
                    "transaction_date": date_formatted,
                    "description": full_desc,
                    "category": cat or "PENDING_LLM",
                    "amount": amount,
                    "current_installment": curr_inst,
                    "total_installments": total_inst,
                    "statement_month": statement_month
                })

    return transactions


def parse_nubank_pdf(pdf_source: PdfSource) -> List[Dict[str, Any]]:
    """Extracts credit card transactions from Nubank invoice PDFs."""
    transactions = []
    pattern = re.compile(r'(\d{2}\s+[A-Z]{3})\s*\n\s*(.*?)\s*\n\s*R\$\s*([\d\.\,]+)', re.IGNORECASE)

    current_year = str(datetime.now().year)

    with _open_pdf(pdf_source) as pdf:
        full_text = "\n".join([page.extract_text() for page in pdf.pages if page.extract_text()])
        for match in pattern.findall(full_text):
            date_str, desc, val = match
            desc = desc.strip()
            if "Pagamento recebido" in desc or "Pagamento de fatura" in desc:
                continue

            parts = date_str.strip().split()
            day = int(parts[0])
            month_abbr = parts[1].lower()
            month_num = MONTH_MAP_PT.get(month_abbr, "01")
            
            date_formatted = f"{current_year}-{month_num}-{day:02d}"
            statement_month = f"{current_year}-{month_num}"

            amount = float(val.replace('.', '').replace(',', '.'))
            curr_inst, total_inst = parse_installments(desc)
            cat = classify_local(desc)

            transactions.append({
                "bank_name": "Nubank",
                "transaction_date": date_formatted,
                "description": desc,
                "category": cat or "PENDING_LLM",
                "amount": amount,
                "current_installment": curr_inst,
                "total_installments": total_inst,
                "statement_month": statement_month
            })

    return transactions


def parse_image_pdf_with_llm(pdf_source: PdfSource, bank_name: str = "Inter") -> List[Dict[str, Any]]:
    """
    Fallback parser for scanned/image PDFs using pypdfium2 and single batch Gemini Vision API call.
    Includes multi-model fallback chain (gemini-2.5-flash -> gemini-2.5-pro -> gemini-2.0-flash)
    to handle free tier rate limits automatically.
    """
    logger.info("PDF appears to be image-based/scanned. Activating single-batch Gemini Multimodal Vision OCR extraction...")
    
    gemini_key = os.getenv("GEMINI_API_KEY")
    if not gemini_key:
        logger.error("GEMINI_API_KEY is not set. Cannot perform Vision OCR extraction on image-based PDF.")
        return []

    try:
        import pypdfium2 as pdfium
        from google import genai

        client = genai.Client(api_key=gemini_key)
        pdf_doc = pdfium.PdfDocument(_as_bytes(pdf_source))
        try:
            images = []
            for page in pdf_doc:
                images.append(page.render(scale=1.5).to_pil())
                page.close()
        finally:
            pdf_doc.close()

        system_prompt = (
            "Extract all credit card purchase transactions listed across all pages of this invoice. "
            "Output ONLY a strict JSON array of objects with keys: "
            '"date" (YYYY-MM-DD format), "description" (string), "amount" (numeric float). '
            'Ignore invoice payment lines (e.g. "PAGAMENTO ON LINE" / "PAGAMENTO DE FATURA"). '
            "No markdown codeblocks, no prose."
        )

        contents = [system_prompt] + images
        text = ""

        models_to_try = ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"]

        for model_name in models_to_try:
            for attempt in range(2):
                try:
                    logger.info(f"Attempting Vision extraction with model: {model_name}...")
                    response = client.models.generate_content(
                        model=model_name,
                        contents=contents
                    )
                    text = response.text.strip()
                    if text:
                        break
                except Exception as req_err:
                    err_str = str(req_err)
                    if "429" in err_str or "RESOURCE_EXHAUSTED" in err_str:
                        logger.warning(f"Rate limit hit on {model_name}. Trying next model or backoff...")
                        time.sleep(5)
                    else:
                        logger.warning(f"Error on {model_name}: {req_err}")
                        break
            if text:
                break

        if text.startswith("```json"):
            text = text[7:]
        if text.startswith("```"):
            text = text[3:]
        if text.endswith("```"):
            text = text[:-3]
        
        text = text.strip()
        if not text or text == "[]":
            return []

        all_transactions = []
        items = json.loads(text)

        for item in items:
            date_str = item.get("date", str(datetime.now().date()))
            desc = item.get("description", "").strip()
            amt = float(item.get("amount", 0.0))
            
            if not desc or amt <= 0:
                continue
                
            statement_month = date_str[:7] if len(date_str) >= 7 else datetime.now().strftime("%Y-%m")
            curr_inst, total_inst = parse_installments(desc)
            cat = classify_local(desc)

            all_transactions.append({
                "bank_name": bank_name,
                "transaction_date": date_str,
                "description": desc,
                "category": cat or "PENDING_LLM",
                "amount": amt,
                "current_installment": curr_inst,
                "total_installments": total_inst,
                "statement_month": statement_month
            })

        logger.info(f"Gemini Vision batch call successfully extracted {len(all_transactions)} transactions.")
        return all_transactions

    except Exception as e:
        logger.error(f"Failed to extract image PDF with Gemini Vision: {e}")
        return []


def parse_statement(pdf_source: PdfSource, bank_name: Optional[str] = None) -> List[Dict[str, Any]]:
    """Auto-detects bank statement type or uses explicit bank_name parameter, falling back to Vision OCR if 0 items found."""
    results = []
    chosen_bank = bank_name or "Inter"

    if bank_name:
        b_lower = bank_name.lower()
        if "inter" in b_lower:
            results = parse_inter_pdf(pdf_source)
        elif "nubank" in b_lower or "nu" in b_lower:
            results = parse_nubank_pdf(pdf_source)
    else:
        with _open_pdf(pdf_source) as pdf:
            sample_text = "".join([p.extract_text() or "" for p in pdf.pages[:2]])
            sample_lower = sample_text.lower()
            if "banco inter" in sample_lower or "inter" in sample_lower:
                results = parse_inter_pdf(pdf_source)
                chosen_bank = "Inter"
            elif "nubank" in sample_lower or "nu pagamentos" in sample_lower:
                results = parse_nubank_pdf(pdf_source)
                chosen_bank = "Nubank"

    if not results:
        results = parse_inter_pdf(pdf_source) or parse_nubank_pdf(pdf_source)

    if not results:
        results = parse_image_pdf_with_llm(pdf_source, bank_name=chosen_bank)

    return results
