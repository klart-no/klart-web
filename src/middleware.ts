import { NextRequest, NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { splitLocale } from "@/i18n/languages";
import { routing } from "@/i18n/routing";

const intl = createIntlMiddleware(routing);

// Pages get their language from the address (/en/dj). API calls and files do not.
function localised(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path.startsWith("/api/") || path.startsWith("/_next/") || /\.[a-z0-9]+$/i.test(path))
    return NextResponse.next();
  return intl(request);
}

const cookie = "no_preview";
const lifetime = 12 * 60 * 60;
const encoder = new TextEncoder();
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

async function keyFor(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function gate(error = "", status = 401) {
  return new NextResponse(
    `<!DOCTYPE html><html lang="nb"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Privat forhåndsvisning | NordicOccasions</title>
<style>
*{box-sizing:border-box}body{margin:0;display:grid;place-items:center;min-height:100svh;background:radial-gradient(ellipse at top,#1e3050,#050b17 80%);color:#fbf8f1;font:1rem/1.5 system-ui;padding:20px}
main{width:min(100%,390px)}header{text-align:center;font:2.3rem Georgia;color:#e8d8b0}small{display:block;text-align:center;letter-spacing:.2em;font-size:.68rem;margin:12px 0 40px;text-transform:uppercase}
input,button{width:100%;font:inherit;border-radius:10px;padding:14px;border:0;margin-top:8px}
input:focus-visible,button:focus-visible{outline:3px solid white;outline-offset:4px}
button{background:#e8d8b0;color:#050b17;font-weight:650;cursor:pointer;margin-top:18px}button:hover{background:#faf8f3}p{color:#ffcfbf}
</style></head><body><main><header>NordicOccasions</header><small>Privat forhåndsvisning</small>
<form method="post"><label>Passord<input type="password" name="password" autocomplete="current-password" maxlength="256" required autofocus></label>
${error ? '<p role="alert">' + error + "</p>" : ""}<button>Åpne nettstedet</button></form></main></body></html>`,
    {
      status,
      headers: {
        ...headers,
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      },
    },
  );
}

// Cover every path, including API routes, assets, and deep links.
export async function middleware(request: NextRequest) {
  const password = process.env.SITE_PASSWORD;
  if (!password) return gate("Forhåndsvisningen er midlertidig stengt.", 503);
  // The shell contains no guest data. Only no_rsvp can resolve the fragment token.
  const path = request.nextUrl.pathname;
  // Only the invitation page itself may carry a language prefix: /en/invitasjon
  // is the same public page as /invitasjon. Files and the reply API never do.
  const page = splitLocale(path).path;
  const display =
    ["GET", "HEAD"].includes(request.method) &&
    (page === "/invitasjon" ||
      path === "/fjord.webp" ||
      path === "/fjord-mobile.webp" ||
      /^\/invites\/(lofoten|lys|peoner|skog)\.svg$/.test(path) ||
      /^\/_next\/static\/(chunks|css)\/[a-zA-Z0-9_./%-]+\.(js|css)$/.test(
        path,
      ));
  const reply =
    path === "/api/invitasjon" &&
    request.method === "POST" &&
    request.headers.get("content-type")?.split(";")[0] === "application/json";
  if (
    reply &&
    (request.headers.get("sec-fetch-site") === "cross-site" ||
      (request.headers.has("origin") &&
        request.headers.get("origin") !==
          request.nextUrl.protocol + "//" + request.headers.get("host")))
  )
    return NextResponse.json(null, { status: 403, headers });
  if ((display || reply) && !request.headers.has("next-action")) {
    const response = localised(request);
    if (!path.startsWith("/_next/")) {
      for (const [name, value] of Object.entries(headers))
        response.headers.set(name, value);
      response.headers.set("Referrer-Policy", "no-referrer");
      response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
    }
    return response;
  }
  const key = await keyFor(password);
  const now = Math.floor(Date.now() / 1000);
  const token = request.cookies.get(cookie)?.value ?? "";
  const message = (time: string) =>
    encoder.encode("preview:" + request.nextUrl.host + ":" + time);
  if (/^\d{10}\.[a-f0-9]{64}$/.test(token)) {
    const [expires, signature] = token.split(".");
    const bytes = Uint8Array.from(signature.match(/../g)!, (pair) =>
      parseInt(pair, 16),
    );
    if (
      Number(expires) > now &&
      (await crypto.subtle.verify("HMAC", key, bytes, message(expires)))
    ) {
      const result = localised(request);
      for (const [name, value] of Object.entries(headers))
        result.headers.set(name, value);
      return result;
    }
  }
  if (request.nextUrl.pathname.startsWith("/api/"))
    return NextResponse.json(
      { error: "Adgang kreves" },
      { status: 401, headers },
    );
  if (
    request.method !== "POST" ||
    !request.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded")
  )
    return gate();
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    Number(request.headers.get("content-length")) > 4096
  )
    return gate();
  const candidate = new URLSearchParams(await request.text()).get("password");
  const expires = String(now + lifetime);
  const data = message(expires);
  const signature = await crypto.subtle.sign("HMAC", key, data);
  if (
    !candidate ||
    !(await crypto.subtle.verify(
      "HMAC",
      await keyFor(candidate),
      signature,
      data,
    ))
  )
    return gate("Feil passord. Prøv igjen.");
  const response = NextResponse.redirect(request.nextUrl, {
    status: 303,
    headers,
  });
  const hex = Array.from(new Uint8Array(signature), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  response.cookies.set(cookie, expires + "." + hex, {
    httpOnly: true,
    secure: process.env.VERCEL === "1" || request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: lifetime,
  });
  return response;
}
