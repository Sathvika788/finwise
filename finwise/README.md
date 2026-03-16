# 💰 FinWise — AI Personal Finance Advisor

A full-stack personal finance advisor web app powered by **Flask** (Python backend) and **Claude AI** (Anthropic API). Users input their financial profile and chat with an AI advisor to get personalized budgeting, savings, and investment advice.

---

## 📁 Project Structure

```
finwise/
├── app.py                  # Flask backend — API proxy & routes
├── requirements.txt        # Python dependencies
├── .env.example            # Environment variable template
├── .env                    # Your local config (NOT committed to git)
├── README.md
├── templates/
│   └── index.html          # Main HTML page (Jinja2 template)
└── static/
    ├── css/
    │   └── style.css       # All styles (CSS variables, responsive)
    └── js/
        └── app.js          # All frontend logic (chat, charts, sidebar)
```

---

## 🚀 Quick Start

### 1. Clone / download the project

```bash
cd finwise
```

### 2. Create a virtual environment

```bash
python -m venv venv

# Activate it:
# macOS / Linux:
source venv/bin/activate

# Windows:
venv\Scripts\activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Set up environment variables

```bash
cp .env.example .env
```

Open `.env` and fill in your values:

```env
GOOGLE_AI_API_KEY=your-gemini-api-key-here
FLASK_SECRET_KEY=some-random-secret-string
FLASK_ENV=development
FLASK_DEBUG=True
```

> **Get your Gemini API key:** https://makersuite.google.com/app/apikey

### 5. Run the app

```bash
python app.py
```

Open your browser at: **http://localhost:5000**

---

## 🌐 API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| `GET`  | `/` | Serves the main web app |
| `POST` | `/api/chat` | Sends a message to Claude AI |
| `GET`  | `/api/health` | Health check & key status |

### `/api/chat` Request Body

```json
{
  "profile": {
    "income": 50000,
    "expenses": 35000,
    "goalAmount": 200000,
    "goalMonths": 12,
    "risk": "Medium",
    "goalType": "Save Money"
  },
  "messages": [
    { "role": "user", "content": "Make me a budget plan" }
  ]
}
```

### `/api/chat` Response

```json
{
  "reply": "Here's a personalised budget plan for you..."
}
```

---

## ✨ Features

- **Onboarding form** — income, expenses, savings goal, risk tolerance, primary goal
- **AI chat interface** — multi-turn conversation with Claude (full history sent per request)
- **Quick action buttons** — Budget Plan, Reach My Goal, Debt Strategy, Where to Invest, Cut Expenses, Emergency Fund
- **Financial summary sidebar** — live calculations (savings rate, months to goal)
- **SVG bar chart** — Income vs Expenses vs Savings visualization
- **Dark mode** — toggle with preference saved to localStorage
- **Copy advice button** — on every AI response
- **New Session** — reset conversation, keep profile
- **Edit Profile** — go back and update numbers
- **Mobile responsive** — sidebar hides on small screens
- **API key flexibility** — set key server-side in `.env` OR paste it in the UI

---

## 🔐 Security Notes

- **Never commit `.env`** — it's gitignored by default
- The Flask backend proxies API calls, so your key is never exposed to the browser when set via `.env`
- The optional client-side key input is for development/demo use only
- For production: use `gunicorn`, set `FLASK_DEBUG=False`, use HTTPS

---

## 🏭 Production Deployment

```bash
# Install gunicorn (already in requirements.txt)
gunicorn -w 4 -b 0.0.0.0:8000 app:app
```

Or with a `Procfile` for Heroku/Render:

```
web: gunicorn app:app
```

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python 3.10+, Flask 3, Flask-CORS |
| AI | Anthropic Claude (claude-sonnet-4-20250514) |
| HTTP client | `requests` library |
| Frontend | Vanilla HTML5, CSS3, JavaScript (ES2020) |
| Fonts | DM Sans + DM Serif Display (Google Fonts) |
| Charts | Inline SVG (no library needed) |
| Config | python-dotenv |
| Production | Gunicorn |

---

## 📄 License

MIT — use freely for personal and commercial projects.
