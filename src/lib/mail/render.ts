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

// Keep the wordmark readable when the inbox blocks external images.
const serif = "Georgia, 'Times New Roman', serif";
const sans =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const brand = `<tr><td align="center" bgcolor="#050b17" style="background-color:#050b17;padding:22px 12px 20px;border-bottom:1px solid #b3945a">
  <div style="font-family:${serif};font-size:24px;line-height:28px;letter-spacing:4px;color:#e8d8b0">NORDIC</div>
  <div style="font-family:${sans};font-size:10px;line-height:18px;letter-spacing:4px;color:#e8d8b0">OCCASIONS</div>
</td></tr>`;

// Explicit cell alignment and line height avoid inherited link styles in mail clients.
function button(url: string, label: string) {
  return `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto">
  <tr><td align="center" valign="middle" bgcolor="#0b1526" style="background-color:#0b1526;border-radius:13px;mso-padding-alt:14px 24px">
    <a href="${escapeHtml(url)}" style="display:block;padding:14px 24px;font-family:${sans};font-size:15px;line-height:20px;font-weight:600;text-align:center;text-decoration:none;color:#ffffff;border-radius:13px"><span style="color:#ffffff">${escapeHtml(label)}</span></a>
  </td></tr></table>`;
}

export function render(notice: Notice) {
  const url = "https://nordicoccasions.no" + notice.path;
  const footer =
    notice.footer ??
    "Du får denne e-posten fordi du har en konto hos NordicOccasions.";
  const html = `<!doctype html>
<html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(notice.subject)}</title></head>
<body style="margin:0;padding:0;background-color:#faf8f3">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#faf8f3">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:520px;background-color:#ffffff">
${brand}
<tr><td align="center" style="padding:36px 7% 32px">
  <h1 style="margin:0 0 14px;font-family:${serif};font-size:27px;line-height:34px;font-weight:400;letter-spacing:-0.3px;color:#050b17">${escapeHtml(notice.subject)}</h1>
  <p style="margin:0 auto 26px;max-width:380px;font-family:${sans};font-size:16px;line-height:25px;color:#374354">${escapeHtml(notice.body)}</p>
  ${button(url, notice.label)}
</td></tr>
<tr><td align="center" style="padding:0 7% 22px">
  <p style="margin:0;border-top:1px solid #eee9df;padding-top:18px;font-family:${sans};font-size:13px;line-height:20px;color:#596578">${escapeHtml(footer)}</p>
</td></tr>
</table></td></tr></table></body></html>`;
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
