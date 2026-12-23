(() => {
  const selectors = [
    "article",
    "main",
    '[role="main"]',
    ".jobs-description",
    ".job-details",
    ".description"
  ];

  let container = null;
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el && el.innerText && el.innerText.trim().length > 150) {
      container = el;
      break;
    }
  }

  const rawText = (container ? container.innerText : document.body.innerText || "")
    .replace(/\s+/g, " ")
    .trim();

  const emails = [...new Set(rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [])];
  const domains = new Set();

  try {
    domains.add(new URL(location.href).hostname.replace(/^www\./, ""));
  } catch (_) {}

  emails.forEach((email) => {
    const parts = email.split("@");
    if (parts[1]) domains.add(parts[1].toLowerCase().replace(/^www\./, ""));
  });

  return {
    url: location.href,
    title: document.title || "",
    text: rawText.slice(0, 8000),
    emails: emails.slice(0, 10),
    domains: [...domains].slice(0, 5)
  };
})();