import os
import json
import logging
from typing import Dict, Any, List

logger = logging.getLogger(__name__)

SYSTEM_PROMPT_B = (
    "You are an expert financial advisor. Analyze quarterly transaction totals and output 3 concise, "
    "actionable recommendations to reduce budget by 15%. Strict JSON output: "
    '{"savings_opportunities": [], "category_limits": {}}'
)


def generate_budget_insights(monthly_totals: Dict[str, Dict[str, float]]) -> Dict[str, Any]:
    """
    Takes 2-3 months of categorized aggregated data and generates financial recommendations using LLM (Prompt B)
    or standard heuristic calculations if API key is not present.
    """
    if not monthly_totals:
        return {
            "savings_opportunities": ["Insufficient transaction data to calculate savings."],
            "category_limits": {}
        }

    # Format the monthly summary string
    sorted_months = sorted(monthly_totals.keys())
    formatted_summary = []
    for idx, m in enumerate(sorted_months, start=1):
        categories_clean = {c: round(val, 2) for c, val in monthly_totals[m].items()}
        formatted_summary.append(f"Month {idx} ({m}): {json.dumps(categories_clean, ensure_ascii=False)}")

    summary_text = "\n".join(formatted_summary)

    gemini_key = os.getenv("GEMINI_API_KEY")
    openai_key = os.getenv("OPENAI_API_KEY")
    provider = os.getenv("AI_PROVIDER", "gemini").lower()

    if (provider == "gemini" and gemini_key) or gemini_key:
        llm_res = _generate_with_gemini(summary_text, gemini_key)
        if llm_res:
            return llm_res
    elif openai_key:
        llm_res = _generate_with_openai(summary_text, openai_key)
        if llm_res:
            return llm_res

    # Rule-based fallback insights when LLM key is absent
    return _generate_fallback_insights(monthly_totals)


def _generate_with_gemini(summary_text: str, api_key: str) -> Dict[str, Any]:
    try:
        from google import genai
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=f"{SYSTEM_PROMPT_B}\n\nUser:\n{summary_text}"
        )
        text = response.text.strip()
        if text.startswith("```json"):
            text = text[7:]
        if text.startswith("```"):
            text = text[3:]
        if text.endswith("```"):
            text = text[:-3]
        return json.loads(text.strip())
    except Exception as e:
        logger.error(f"Failed to generate insights with Gemini: {e}")
        return {}


def _generate_with_openai(summary_text: str, api_key: str) -> Dict[str, Any]:
    try:
        import urllib.request
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}"
        }
        payload = {
            "model": "gpt-4o-mini",
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT_B},
                {"role": "user", "content": summary_text}
            ],
            "temperature": 0.2,
            "response_format": {"type": "json_object"}
        }

        req = urllib.request.Request(
            "https://api.openai.com/v1/chat/completions",
            data=json.dumps(payload).encode('utf-8'),
            headers=headers,
            method="POST"
        )

        with urllib.request.urlopen(req, timeout=12) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            text = data["choices"][0]["message"]["content"]
            return json.loads(text)
    except Exception as e:
        logger.error(f"Failed to generate insights with OpenAI: {e}")
        return {}


def _generate_fallback_insights(monthly_totals: Dict[str, Dict[str, float]]) -> Dict[str, Any]:
    """Generates heuristic 15% budget reduction recommendations locally."""
    category_sums: Dict[str, float] = {}
    months_count = len(monthly_totals)

    for m, cats in monthly_totals.items():
        for c, val in cats.items():
            category_sums[c] = category_sums.get(c, 0.0) + val

    category_averages = {c: val / max(1, months_count) for c, val in category_sums.items()}
    sorted_cats = sorted(category_averages.items(), key=lambda x: x[1], reverse=True)

    recommendations = []
    suggested_limits = {}

    for cat, avg_spend in sorted_cats[:3]:
        reduced_limit = round(avg_spend * 0.85, 2)
        suggested_limits[cat] = reduced_limit
        diff = round(avg_spend - reduced_limit, 2)
        recommendations.append(
            f"Reduce {cat} expenses from average R$ {avg_spend:.2f} to R$ {reduced_limit:.2f} (saves R$ {diff:.2f}/mo)."
        )

    return {
        "savings_opportunities": recommendations,
        "category_limits": suggested_limits
    }
