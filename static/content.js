(() => {
  if (document.getElementById("safestep-ext-root")) return;

  const root = document.createElement("div");
  root.id = "safestep-ext-root";
  root.style.cssText = [
    "position: fixed",
    "bottom: 20px",
    "right: 20px",
    "z-index: 999999",
    "font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
    "max-width: 360px",
    "background: #ffffff",
    "color: #16241d",
    "border: 1px solid #d5dfd9",
    "border-radius: 14px",
    "box-shadow: 0 12px 28px rgba(0, 0, 0, 0.16)",
    "padding: 14px"
  ].join(";");

  root.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
      <strong style="font-size:13px;letter-spacing:0.02em;color:#0f4c3a;">SafeStep Email Shield</strong>
      <button id="safestep-scan-btn" style="background:#0f4c3a;color:#fff;border:none;border-radius:8px;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer;">
        Scan Open Email
      </button>
    </div>
    <div id="safestep-ext-status" style="font-size:12px;line-height:1.45;color:#4a5a52;">
      Open any email and click <b>Scan Open Email</b> to check for phishing links or payment scams.
    </div>
  `;

  document.body.appendChild(root);

  const scanBtn = document.getElementById("safestep-scan-btn");
  const statusBox = document.getElementById("safestep-ext-status");

  function extractOpenEmail() {
    // Gmail selectors + generic fallback for Outlook Web / other webmail
    const subjectEl =
      document.querySelector("h2.hP") ||
      document.querySelector('[role="main"] h2') ||
      document.querySelector('[aria-label*="Subject"]') ||
      document.querySelector("h1");

    const senderEl =
      document.querySelector("span.gD") ||
      document.querySelector('[email]') ||
      document.querySelector('[aria-label*="From"]');

    const bodyEl =
      document.querySelector("div.a3s.aiL") ||
      document.querySelector('[role="main"] [dir="ltr"]') ||
      document.querySelector('[aria-label="Message body"]') ||
      document.querySelector('[role="main"]');

    const subject = (subjectEl?.innerText || document.title || "").trim();
    const sender = (
      senderEl?.getAttribute?.("email") ||
      senderEl?.innerText ||
      "Unknown Sender"
    ).trim();
    const body = (bodyEl?.innerText || "").trim().slice(0, 4000);

    const linkNodes = bodyEl ? Array.from(bodyEl.querySelectorAll("a[href]")) : [];
    const links = Array.from(
      new Set(
        linkNodes
          .map((a) => a.href)
          .filter((href) => href && /^https?:\/\//i.test(href))
      )
    ).slice(0, 15);

    return { subject, sender, body, links };
  }

  function renderResult(res) {
    const tone = res.tone || "warn";
    const styles = {
      danger: { bg: "#fef2f2", border: "#fca5a5", title: "#991b1b" },
      warn: { bg: "#fffbeb", border: "#fcd34d", title: "#92400e" },
      safe: { bg: "#ecfdf5", border: "#6ee7b7", title: "#065f46" }
    }[tone] || { bg: "#fffbeb", border: "#fcd34d", title: "#92400e" };

    const reasonsHtml = (res.reasons || [])
      .map((r) => `<li style="margin-top:4px;">${r}</li>`)
      .join("");

    statusBox.style.cssText = `
      margin-top: 8px;
      padding: 10px;
      border-radius: 10px;
      background: ${styles.bg};
      border: 1px solid ${styles.border};
      font-size: 12px;
      line-height: 1.45;
      color: #1f2937;
    `;
    statusBox.innerHTML = `
      <div style="font-weight:700;color:${styles.title};margin-bottom:4px;">${res.headline || "Scan Complete"}</div>
      <ul style="margin:0;padding-left:16px;">${reasonsHtml}</ul>
      <div style="margin-top:6px;font-size:11px;opacity:0.75;">Engine: ${res.source || "hybrid"}</div>
    `;
  }

  scanBtn.addEventListener("click", () => {
    const payload = extractOpenEmail();
    if (!payload.body && !payload.subject) {
      statusBox.textContent = "No open email text found on this screen yet.";
      return;
    }

    scanBtn.disabled = true;
    scanBtn.textContent = "Scanning...";
    statusBox.textContent = "Analyzing email with SafeStep...";

    chrome.runtime.sendMessage({ type: "SCAN_EMAIL", payload }, (response) => {
      scanBtn.disabled = false;
      scanBtn.textContent = "Scan Open Email";

      if (chrome.runtime.lastError) {
        statusBox.textContent = "Extension error: reload the page and try again.";
        return;
      }
      if (!response?.ok) {
        statusBox.textContent = response?.error || "Scan failed.";
        return;
      }
      renderResult(response.result);
    });
  });
})();
