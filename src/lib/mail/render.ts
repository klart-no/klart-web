export type Notice = {
  subject: string;
  body: string;
  label: string;
  path: string;
  footer?: string;
};
function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
// Inline styles keep the same layout in email clients that strip style tags.
export function render(notice: Notice) {
  const url = "https://nordicoccasions.no" + notice.path;
  const footer =
    notice.footer ??
    "Du får denne e-posten fordi du har en konto hos NordicOccasions.";
  const html = `<!doctype html><html lang="nb"><body style="margin:0;background:#f6f3ee;font:16px/1.6 Arial,sans-serif;color:#17263e">
 <div style="max-width:540px;margin:24px auto;background:white;border-radius:16px;overflow:hidden">
 <div style="padding:24px;background:#10213b;color:#eedab3;text-align:center;font:28px Georgia,serif">NordicOccasions</div>
 <div style="padding:32px"><h1 style="font:28px/1.2 Georgia,serif;margin:0 0 16px">${escapeHtml(notice.subject)}</h1>
 <p>${escapeHtml(notice.body)}</p>
 <p style="margin:28px 0"><a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 22px;background:#10213b;color:white;border-radius:8px;text-decoration:none">${escapeHtml(notice.label)}</a></p>
 <p style="font-size:13px;color:#596578;border-top:1px solid #e6dfd2;padding-top:18px">${escapeHtml(footer)}</p></div></div></body></html>`;
  return {
    subject: notice.subject,
    html,
    text: [
      notice.subject,
      notice.body,
      notice.label,
      url,
      footer,
      "NordicOccasions",
    ].join("\n\n"),
  };
}
