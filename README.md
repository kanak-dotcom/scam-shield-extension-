# ScamShield

**AI-powered fake internship and job scam detector** built as a lightweight Chrome extension (Manifest V3) for **SLAY HACKS 2026**.

## The Problem
Students and early-career job seekers are frequently targeted by fake internship and job offers that demand upfront registration/training fees, push interviews to Telegram/WhatsApp, or use lookalike/unverified domains and free email addresses.

## How ScamShield Works
1. **Content Extraction (`job-post-extractor.js`):** Pulls the active job/internship listing text, contact emails, and domains directly from the webpage.
2. **Heuristic Checks (`scam-analyzer.js`):** Flags common red flags such as upfront fee requests, Telegram/WhatsApp recruiting, urgent/guaranteed-job claims, and free email domains.
3. **Domain Verification:** Uses **Google Public DNS (`dns.google/resolve`)** to check `A` and `MX` records for the page and email domains.
4. **AI Risk Analysis:** Sends the extracted listing, heuristic signals, and DNS results to **Gemini (`gemini-3.5-flash-lite`)** to return a structured JSON report with a `riskLevel` (`LOW` | `MEDIUM` | `HIGH`), `riskScore` (`0–100`), summary, and specific red flags.

## Project Structure
    text
scam-shield-extension/
├── manifest.json           # Chrome Manifest V3 configuration
├── detector-popup.html     # Extension popup UI
├── detector-popup.js       # Popup logic, API key storage & scan trigger
├── job-post-extractor.js   # Active tab text, email & domain extractor
└── scam-analyzer.js        # Background service worker (heuristics, DNS & Gemini)
