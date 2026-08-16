import os
import json
import time
import logging
from typing import List, Dict, Any

logger = logging.getLogger(__name__)

ALLOWED_CATEGORIES = [
    "Food", "Transport", "Leisure", "Shopping", 
    "Health", "Housing", "Financial", "Others"
]

SYSTEM_PROMPT_A = (
    "Categorize financial items into one of: [Food, Transport, Leisure, Shopping, Health, Housing, Financial, Others]. "
    "Output JSON array of strings matching input length. No prose."
)


def categorize_batch_llm(descriptions: List[str]) -> List[str]:
    """
    Sends a batch of uncategorized transaction descriptions to the configured LLM API (Prompt A).
    Returns a list of category strings corresponding to each item.
    If no API key is set or the call fails, defaults gracefully to 'Others'.
    """
    if not descriptions:
        return []

    gemini_key = os.getenv("GEMINI_API_KEY")
    openai_key = os.getenv("OPENAI_API_KEY")
    provider = os.getenv("AI_PROVIDER", "gemini").lower()

    if provider == "gemini" and gemini_key:
        return _categorize_with_gemini(descriptions, gemini_key)
    elif openai_key:
        return _categorize_with_openai(descriptions, openai_key)
    elif gemini_key:
        return _categorize_with_gemini(descriptions, gemini_key)

    logger.warning("No LLM API keys provided (GEMINI_API_KEY / OPENAI_API_KEY). Defaulting uncategorized items to 'Others'.")
    return ["Others"] * len(descriptions)


def _categorize_with_gemini(descriptions: List[str], api_key: str) -> List[str]:
    from google import genai
    client = genai.Client(api_key=api_key)
    user_content = json.dumps(descriptions, ensure_ascii=False)
    models_to_try = ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"]

    for model_name in models_to_try:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=f"{SYSTEM_PROMPT_A}\n\nUser: {user_content}"
            )
            text = response.text.strip()
            if text.startswith("```json"):
                text = text[7:]
            if text.startswith("```"):
                text = text[3:]
            if text.endswith("```"):
                text = text[:-3]
            
            categories = json.loads(text.strip())
            if isinstance(categories, list) and len(categories) == len(descriptions):
                return [cat if cat in ALLOWED_CATEGORIES else "Others" for cat in categories]
        except Exception as e:
            if "429" in str(e) or "RESOURCE_EXHAUSTED" in str(e):
                logger.warning(f"Rate limit on model {model_name} in categorizer. Trying next model...")
                time.sleep(2)
            else:
                logger.error(f"Error invoking Gemini API on {model_name}: {e}")
                break

    return ["Others"] * len(descriptions)


def _categorize_with_openai(descriptions: List[str], api_key: str) -> List[str]:
    try:
        import urllib.request
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}"
        }
        user_content = json.dumps(descriptions, ensure_ascii=False)
        payload = {
            "model": "gpt-4o-mini",
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT_A},
                {"role": "user", "content": user_content}
            ],
            "temperature": 0.0,
            "response_format": {"type": "json_object"}
        }

        req = urllib.request.Request(
            "https://api.openai.com/v1/chat/completions",
            data=json.dumps(payload).encode('utf-8'),
            headers=headers,
            method="POST"
        )

        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            text = data["choices"][0]["message"]["content"]
            parsed = json.loads(text)
            categories = parsed if isinstance(parsed, list) else parsed.get("categories", [])
            if isinstance(categories, list) and len(categories) == len(descriptions):
                return [cat if cat in ALLOWED_CATEGORIES else "Others" for cat in categories]
    except Exception as e:
        logger.error(f"Error invoking OpenAI API: {e}")

    return ["Others"] * len(descriptions)


def resolve_pending_categories(transactions: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Finds all transactions with category 'PENDING_LLM', batches them into an LLM request,
    and updates their category in-place.
    """
    pending_indices = [i for i, t in enumerate(transactions) if t.get("category") == "PENDING_LLM"]
    if not pending_indices:
        return transactions

    pending_descriptions = [transactions[i]["description"] for i in pending_indices]
    classified_categories = categorize_batch_llm(pending_descriptions)

    for idx, new_cat in zip(pending_indices, classified_categories):
        transactions[idx]["category"] = new_cat

    return transactions
