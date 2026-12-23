const apiKeyInput = document.getElementById("apiKeyInput");
const saveKeyBtn = document.getElementById("saveKeyBtn");
const keyRow = document.getElementById("keyRow");
const keySavedNote = document.getElementById("keySavedNote");
const changeKeyLink = document.getElementById("changeKeyLink");
const scanBtn = document.getElementById("scanBtn");
const statusText = document.getElementById("statusText");
const reportBox = document.getElementById("reportBox");
const riskBadge = document.getElementById("riskBadge");
const summaryText = document.getElementById("summaryText");
const flagsList = document.getElementById("flagsList");

function setKeyUi(hasKey) {
  keyRow.classList.toggle("hidden", hasKey);
  keySavedNote.classList.toggle("hidden", !hasKey);
}

function renderReport(report) {
  reportBox.classList.remove("hidden");
  const level = (report.riskLevel || "UNKNOWN").toUpperCase();
  riskBadge.textContent = `${level} (${report.riskScore ?? 0}/100)`;
  riskBadge.className = "badge";
  if (level.includes("HIGH")) riskBadge.classList.add("high");
  else if (level.includes("MED")) riskBadge.classList.add("medium");
  else if (level.includes("LOW")) riskBadge.classList.add("low");

  summaryText.textContent = report.summary || "";
  flagsList.innerHTML = "";
  (report.redFlags || []).forEach((flag) => {
    const li = document.createElement("li");
    li.textContent = flag;
    flagsList.appendChild(li);
  });
}

chrome.storage.local.get(["geminiApiKey"], (data) => {
  setKeyUi(Boolean(data.geminiApiKey));
});

saveKeyBtn.addEventListener("click", () => {
  const key = apiKeyInput.value.trim();
  if (!key) {
    statusText.textContent = "Please paste a Gemini API key first.";
    return;
  }
  chrome.storage.local.set({ geminiApiKey: key }, () => {
    apiKeyInput.value = "";
    setKeyUi(true);
    statusText.textContent = "API key saved locally.";
  });
});

changeKeyLink.addEventListener("click", (e) => {
  e.preventDefault();
  setKeyUi(false);
  apiKeyInput.focus();
});

scanBtn.addEventListener("click", async () => {
  statusText.textContent = "Extracting job post...";
  reportBox.classList.add("hidden");
  scanBtn.disabled = true;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url || !/^https?:/i.test(tab.url)) {
      throw new Error("Open a job or internship webpage first.");
    }

    const injected = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["job-post-extractor.js"]
    });

    const extracted = injected?.[0]?.result;
    if (!extracted?.text || extracted.text.length < 40) {
      throw new Error("Could not find enough job post text on this page.");
    }

    statusText.textContent = "Checking DNS & analyzing with Gemini...";
    const response = await chrome.runtime.sendMessage({
      type: "ANALYZE_JOB_POST",
      payload: extracted
    });

    if (!response?.ok) {
      throw new Error(response?.error || "Analysis failed.");
    }

    statusText.textContent = "Done.";
    renderReport(response.report);
  } catch (err) {
    statusText.textContent = err.message || "Something went wrong.";
  } finally {
    scanBtn.disabled = false;
  }
});