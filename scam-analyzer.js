const GEMINI_MODEL = "gemini-3.5-flash-lite";

function runHeuristics(payload) {
  const text = (payload.text || "").toLowerCase();
  const flags = [];
  let score = 0;

  const patterns = [
    { re: /registration fee|training fee|deposit|pay (rs\.?|₹|\$)?\s*\d+/i, pts: 35, msg: "Mentions upfront fee or payment." },
    { re: /telegram|whatsapp\s*(interview|hr|group)/i, pts: 20, msg: "Pushes candidates to Telegram/WhatsApp." },
    { re: /guaranteed (job|placement)|no interview|urgent hiring/i, pts: 15, msg: "Uses high-pressure hiring claims." },
    { re: /@(gmail|yahoo|outlook|hotmail)\.com/i, pts: 15, msg: "Uses a free email provider for recruiting." }
  ];

  for (const p of patterns) {
    if (p.re.test(text) || payload.emails.some((e) => p.re.test(e))) {
      score += p.pts;
      flags.push(p.msg);
    }
  }

  return { heuristicScore: Math.min(score, 100), flags };
}

async function checkDomainDns(domain) {
  const query = async (type) => {
    const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${type}`);
    if (!res.ok) return false;
    const data = await res.json();
    return Array.isArray(data.Answer) && data.Answer.length > 0;
  };

  try {
    const [hasA, hasMX] = await Promise.all([query("A"), query("MX")]);
    return { domain, hasA, hasMX };
  } catch (_) {
    return { domain, hasA: null, hasMX: null };
  }
}

async function callGemini(apiKey, payload, heuristics, dnsChecks) {
  const prompt = [
    "Analyze this job/internship listing for scam risk.",
    "Return STRICT JSON with keys: riskLevel (LOW|MEDIUM|HIGH), riskScore (0-100), summary (string), redFlags (string[]).",
    `URL: ${payload.url}`,
    `Title: ${payload.title}`,
    `Heuristic flags: ${JSON.stringify(heuristics)}`,
    `DNS checks: ${JSON.stringify(dnsChecks)}`,
    `Listing text: ${payload.text}`
  ].join("\n");

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
  return JSON.parse(rawJson);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "ANALYZE_JOB_POST") return false;

  (async () => {
    try {
      const { geminiApiKey } = await chrome.storage.local.get(["geminiApiKey"]);
      if (!geminiApiKey) {
        throw new Error("Save your Gemini API key first.");
      }

      const payload = message.payload;
      const heuristics = runHeuristics(payload);
      const dnsChecks = await Promise.all((payload.domains || []).slice(0, 3).map(checkDomainDns));
      const report = await callGemini(geminiApiKey, payload, heuristics, dnsChecks);

      sendResponse({ ok: true, report });
    } catch (err) {
      sendResponse({ ok: false, error: err.message || "Analysis failed." });
    }
  })();

  return true;
});