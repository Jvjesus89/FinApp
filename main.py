import os
import sys
import json
import argparse
import logging
from typing import List, Dict, Any
from dotenv import load_dotenv

from pdf_parser import parse_statement, classify_local
from llm_categorizer import resolve_pending_categories
from db import DatabaseManager
from analytics import generate_budget_insights

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


def process_pdf_pipeline(pdf_path: str, bank_name: str = None, dry_run: bool = False) -> List[Dict[str, Any]]:
    """Runs end-to-end processing pipeline for a PDF invoice."""
    logger.info(f"Step 1 & 2: Parsing PDF file '{pdf_path}'...")
    transactions = parse_statement(pdf_path, bank_name=bank_name)
    logger.info(f"Extracted {len(transactions)} transaction records.")

    # Step 3: Local regex categorization summary
    local_matched = sum(1 for t in transactions if t["category"] != "PENDING_LLM")
    pending_llm = len(transactions) - local_matched
    logger.info(f"Step 3: Local Regex Match ($0 Cost): {local_matched}/{len(transactions)} items categorized. {pending_llm} pending LLM fallback.")

    # Step 4: LLM fallback for pending items
    if pending_llm > 0:
        logger.info("Step 4: Running Token-Efficient LLM Batch Categorization...")
        transactions = resolve_pending_categories(transactions)

    if dry_run:
        logger.info("Dry-run mode active. Skipping database persistence.")
        return transactions

    # Step 5: Store in Supabase / Database
    logger.info("Step 5: Persisting transaction records to Database...")
    db = DatabaseManager()
    inserted_count = db.insert_transactions(transactions)
    logger.info(f"Database sync complete. {inserted_count} records processed.")

    return transactions


def run_analytics_pipeline():
    """Fetches quarterly/monthly aggregates and generates AI budget reduction insights."""
    logger.info("Step 6: Running Monthly Analytics & Insight Generation...")
    db = DatabaseManager()
    monthly_aggregates = db.fetch_monthly_aggregates()

    if not monthly_aggregates:
        logger.info("No transaction records found in database for analytics.")
        return

    logger.info(f"Found transaction history across {len(monthly_aggregates)} month(s).")
    insights = generate_budget_insights(monthly_aggregates)

    print("\n" + "="*50)
    print(" FINANCIAL INSIGHTS & BUDGET OPTIMIZATION RECOMMENDATIONS")
    print("="*50)
    print(json.dumps(insights, indent=2, ensure_ascii=False))
    print("="*50 + "\n")


def main():
    load_dotenv()

    parser = argparse.ArgumentParser(description="Credit Card Statement Parser & Financial Insights Automation")
    parser.add_argument("--pdf", type=str, help="Path to PDF credit card invoice file")
    parser.add_argument("--bank", type=str, choices=["Inter", "Nubank"], help="Bank name (optional auto-detected)")
    parser.add_argument("--analytics", action="store_true", help="Generate monthly spending analytics & AI insights")
    parser.add_argument("--dry-run", action="store_true", help="Parse and categorize without saving to database")

    args = parser.parse_args()

    if args.pdf:
        if not os.path.exists(args.pdf):
            logger.error(f"File not found: {args.pdf}")
            sys.exit(1)
        results = process_pdf_pipeline(args.pdf, bank_name=args.bank, dry_run=args.dry_run)
        print(json.dumps(results[:5], indent=2, ensure_ascii=False))
        if len(results) > 5:
            print(f"... and {len(results) - 5} more items.")

    if args.analytics or not args.pdf:
        run_analytics_pipeline()


if __name__ == "__main__":
    main()