# ARCHITECTURE & EXECUTION PLAN: CREDIT CARD STATEMENT PARSER & FINANCIAL INSIGHTS AUTOMATION

## 1. Context & Objective
The goal is to build an end-to-end automated pipeline for processing monthly credit card statements (PDF invoices), parsing transaction data, categorizing expenses, storing them in a structured database, and generating monthly budget optimization insights after accumulating 2–3 months of data.

---

## 2. Technical Stack & Tools
- **Automation Orchestrator:** n8n (or Python script with IMAP API)
- **PDF Extraction / Parsing:** Python (`pdfplumber` + `re` regex engine)
- **Database / Storage:** Supabase (PostgreSQL)
- **AI / LLM Integration:** LangChain / OpenAI / Gemini API (strictly optimized for low token usage)

---

## 3. Token Economy Strategy (Crucial)
To minimize API token usage and latency:
1. **Never send raw PDF text to LLMs.**
   - Extract raw text locally using deterministic Python scripts (`pdfplumber`).
   - Standardize table formats locally using Regular Expressions (Regex).
2. **Hybrid Categorization:**
   - **Tier 1 (Deterministic/Regex - $0 Cost):** Match known vendor keywords locally (e.g., `Uber`, `iFood`, `Netflix`, `Carrefour`, `Clickbus`, `Posto`).
   - **Tier 2 (LLM Fallback - Low Token):** Only uncategorized/unknown descriptions are sent to the LLM in batches.
3. **Structured & Compact LLM Prompts:**
   - Use plain text or compact JSON inputs/outputs.
   - Enforce system prompts with zero conversational overhead (`JSON mode` / low `temperature`).

---

## 4. Pipeline Workflow

```
[ Email Received with PDF Attachment ]
               │
               ▼
   [ 1. n8n / IMAP Trigger ]
               │
               ▼
   [ 2. Local Python Parser ] ──── (Extracts Date, Merchant, Amount, Bank)
               │
               ▼
 [ 3. Deterministic Categorization ] ── (Regex keyword matching)
               │
      ┌────────┴────────┐
   (Matched)       (Unmatched)
      │                 │
      │                 ▼
      │        [ 4. LLM Fallback ] ── (Classify unknown items in batch)
      │                 │
      └────────┬────────┘
               │
               ▼
   [ 5. Store in Supabase DB ]
               │
               ▼
 [ 6. Monthly Analytics & LLM Insights ] ── (Triggers after 2-3 months of data)
```

---

## 5. Database Schema (Supabase / PostgreSQL)

```sql
CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bank_name VARCHAR(50) NOT NULL,            -- 'Inter' or 'Nubank'
    transaction_date DATE NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(100) NOT NULL,            -- 'Food', 'Transport', 'Leisure', 'Shopping', 'Financial', etc.
    amount DECIMAL(10, 2) NOT NULL,
    current_installment INT DEFAULT 1,
    total_installments INT DEFAULT 1,
    statement_month VARCHAR(7) NOT NULL,      -- Format: 'YYYY-MM'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for fast monthly aggregation queries
CREATE INDEX IF NOT EXISTS idx_transactions_month_cat 
ON public.transactions (statement_month, category);
```

---

## 6. Python Parser Implementation (`pdf_parser.py`)

```python
import pdfplumber
import re
import json

# Pre-defined deterministic rule-based mapping (Saves 90%+ of LLM Tokens)
CATEGORY_RULES = {
    "Food": [r"ifood", r"supermercado", r"padaria", r"confeita", r"subway"],
    "Transport": [r"uber", r"clickbus", r"posto", r"estacionamento", r"bus servicos"],
    "Leisure": [r"netflix", r"fanaticos"],
    "Shopping": [r"shopee", r"comercio", r"barbearia"],
    "Financial": [r"pix cred", r"juros", r"encargos", r"pagamento on line"]
}

def classify_local(description):
    desc_lower = description.lower()
    for category, patterns in CATEGORY_RULES.items():
        for pattern in patterns:
            if re.search(pattern, desc_lower):
                return category
    return None  # Pass to LLM if unknown

def parse_inter_pdf(pdf_path):
    transactions = []
    # Pattern: Date | Description | Merchant | Amount
    pattern = re.compile(r'(\d{2}\s+de\s+\w+\.?\s+\d{4})\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*R\$\s*([\d\.\,]+)')
    
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            text = page.extract_text()
            if not text:
                continue
            for match in pattern.findall(text):
                date, desc, benef, val = match
                full_desc = f"{desc.strip()} {benef.strip()}".strip()
                if "PAGAMENTO ON LINE" in full_desc.upper():
                    continue
                
                amount = float(val.replace('.', '').replace(',', '.'))
                cat = classify_local(full_desc)
                
                transactions.append({
                    "bank": "Inter",
                    "date": date,
                    "description": full_desc,
                    "category": cat or "PENDING_LLM",
                    "amount": amount
                })
    return transactions

def parse_nubank_pdf(pdf_path):
    transactions = []
    # Pattern: Date 
 Description 
 R$ Amount
    pattern = re.compile(r'(\d{2}\s+[A-Z]{3})\s*
\s*(.*?)\s*
\s*R\$\s*([\d\.\,]+)')
    
    with pdfplumber.open(pdf_path) as pdf:
        full_text = "\n".join([page.extract_text() for page in pdf.pages if page.extract_text()])
        for match in pattern.findall(full_text):
            date, desc, val = match
            desc = desc.strip()
            amount = float(val.replace('.', '').replace(',', '.'))
            cat = classify_local(desc)
            
            transactions.append({
                "bank": "Nubank",
                "date": date,
                "description": desc,
                "category": cat or "PENDING_LLM",
                "amount": amount
            })
    return transactions
```

---

## 7. Optimized LLM Prompts (Token-Efficient)

### Prompt A: Batch Categorization Fallback (For `PENDING_LLM` Items Only)
```text
System: Categorize financial items into one of: [Food, Transport, Leisure, Shopping, Health, Housing, Financial, Others]. Output JSON array of strings matching input length. No prose.

User: ["UNKNOWN_VENDOR_1", "UNKNOWN_VENDOR_2"]
```

### Prompt B: Monthly Expense Reduction Strategy (Triggered with 2–3 Months History)
```text
System: You are an expert financial advisor. Analyze quarterly transaction totals and output 3 concise, actionable recommendations to reduce budget by 15%. Strict JSON output: {"savings_opportunities": [], "category_limits": {}}

User: 
Month 1: {"Food": 450, "Transport": 200, "Leisure": 180, "Financial": 90}
Month 2: {"Food": 510, "Transport": 210, "Leisure": 240, "Financial": 110}
Month 3: {"Food": 580, "Transport": 195, "Leisure": 310, "Financial": 120}
```

---

## 8. Implementation Steps for Antigravity
1. **Setup Environment:** Configure Python virtual environment with `pdfplumber`, `pandas`, `supabase-py`.
2. **Deploy Parser Module:** Test extraction with provided Inter and Nubank sample PDFs.
3. **Configure Database Schema:** Apply SQL migration script in Supabase.
4. **Connect Automation Workflow:** Integrate n8n trigger on IMAP email attachments.
5. **Set up Analytics Cron Job:** Aggregate 90-day transactions and run LLM reduction suggestion workflow once a month.
