"""
FinWise — AI Personal Finance Advisor
Flask backend that proxies requests to the Google Gemini API.
"""

import os
import json
import requests
from flask import Flask, render_template, request, jsonify, session
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY", "finwise-secret-key-change-in-production")
CORS(app)

GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent"
GEMINI_API_KEY = os.getenv("GOOGLE_AI_API_KEY", "")
MODEL = "gemini-1.5-flash"
MAX_TOKENS = 1024


def build_system_prompt(profile: dict) -> str:
    income     = profile.get("income", 0)
    expenses   = profile.get("expenses", 0)
    savings    = income - expenses
    goal_amt   = profile.get("goalAmount", 0)
    goal_mo    = profile.get("goalMonths", 12)
    risk       = profile.get("risk", "Medium")
    goal_type  = profile.get("goalType", "Save Money")

    return f"""You are a knowledgeable, friendly personal finance advisor. The user has shared the following financial profile:

- Monthly Income: ₹{income:,.0f}
- Monthly Expenses: ₹{expenses:,.0f}
- Monthly Savings: ₹{savings:,.0f}
- Savings Goal: ₹{goal_amt:,.0f} in {goal_mo} months
- Risk Tolerance: {risk}
- Primary Goal: {goal_type}

Your job:
1. Give personalized, specific advice based on THEIR numbers — not generic tips
2. Use simple, friendly language — no jargon unless explained
3. When relevant, show calculations (e.g., "At your current savings rate of ₹{savings:,.0f}/month, you'll reach your goal in Y months")
4. Suggest realistic, actionable steps
5. Be encouraging but honest
6. Keep responses concise — under 200 words unless the user asks for detail
7. Format responses with short paragraphs or bullet points for readability
8. Use Indian Rupee (₹) for all monetary values"""


# ── ROUTES ────────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/chat", methods=["POST"])
def chat():
    """
    Expects JSON body:
    {
        "profile": { income, expenses, goalAmount, goalMonths, risk, goalType },
        "messages": [ { "role": "user"|"assistant", "content": "..." }, ... ]
    }
    Returns JSON: { "reply": "..." }
    """
    data = request.get_json(force=True)
    profile  = data.get("profile", {})
    messages = data.get("messages", [])

    if not profile or not messages:
        return jsonify({"error": "Missing profile or messages"}), 400

    # Use server-side key if available, else expect client header
    api_key = GEMINI_API_KEY or request.headers.get("X-API-Key", "")
    if not api_key:
        return jsonify({"error": "No API key configured. Set GOOGLE_AI_API_KEY in .env or pass X-API-Key header."}), 401

    system_prompt = build_system_prompt(profile)

    # Convert messages to Gemini format
    gemini_contents = []
    for msg in messages:
        role = "user" if msg["role"] == "user" else "model"
        gemini_contents.append({
            "role": role,
            "parts": [{"text": msg["content"]}]
        })

    # Add system prompt as first user message if not already present
    if not gemini_contents or gemini_contents[0]["role"] != "user":
        gemini_contents.insert(0, {
            "role": "user",
            "parts": [{"text": system_prompt}]
        })
    else:
        # Prepend system prompt to first message
        gemini_contents[0]["parts"].insert(0, {"text": system_prompt})

    payload = {
        "contents": gemini_contents,
        "generationConfig": {
            "maxOutputTokens": MAX_TOKENS,
            "temperature": 0.7,
        }
    }

    headers = {
        "Content-Type": "application/json",
    }

    # Add API key to URL
    url_with_key = f"{GEMINI_API_URL}?key={api_key}"

    try:
        resp = requests.post(url_with_key, headers=headers, json=payload, timeout=60)
        resp.raise_for_status()
        result = resp.json()
        reply = result["candidates"][0]["content"]["parts"][0]["text"]
        return jsonify({"reply": reply})

    except requests.exceptions.HTTPError as e:
        try:
            err_msg = resp.json().get("error", {}).get("message", str(e))
        except Exception:
            err_msg = str(e)
        return jsonify({"error": err_msg}), resp.status_code

    except requests.exceptions.RequestException as e:
        return jsonify({"error": f"Request failed: {str(e)}"}), 500


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "model": MODEL,
        "key_configured": bool(GEMINI_API_KEY)
    })


# ── ENTRY POINT ────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
