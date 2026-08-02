import { Errors } from "../errors/errorCodes.js";

// Cap on redirect hops we'll follow manually. Keeps the loop below bounded
// and matches typical browser/fetch defaults (~20), but tighter since a
// legitimate image host has no business redirecting this many times.
const MAX_REDIRECTS = 5;

/**
 * True if `hostname` is a loopback, private, or link-local address (or the
 * literal "localhost"), for either IPv4 or IPv6. Used to block requests to
 * internal/non-public network destinations (SSRF protection).
 *
 * IPv4: loopback 127.0.0.0/8, and RFC 1918 private ranges 10.0.0.0/8,
 * 172.16.0.0/12, 192.168.0.0/16, plus RFC 3927 link-local 169.254.0.0/16.
 * IPv6: RFC 4291 loopback (::1) and RFC 4193 unique local (fc00::/7).
 *
 * Node's WHATWG URL parser keeps the brackets on IPv6 literals in
 * `URL#hostname` (e.g. "[::1]"), so those are stripped before matching.
 *
 * Known gap: this only inspects the literal hostname in the URL. It does
 * not resolve DNS names, so a hostname that *resolves* to a private/loopback
 * address (DNS rebinding) will not be caught here.
 */
function isPrivateHost(hostname) {
  if (hostname === "localhost") return true;

  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    const v6 = hostname.slice(1, -1).toLowerCase();
    if (v6 === "::1") return true; // loopback, RFC 4291
    if (/^f[cd][0-9a-f]{2}:/.test(v6)) return true; // fc00::/7 unique local, RFC 4193
    return false;
  }

  return (
    /^127\./.test(hostname) ||
    /^10\./.test(hostname) ||
    /^192\.168\./.test(hostname) ||
    /^169\.254\./.test(hostname) ||               // link-local, RFC 3927
    /^172\.(1[6-9]|2\d|3[01])\./.test(hostname)    // 172.16–172.31, RFC 1918
  );
}

/**
 * Streams a remote image back to the browser from the same origin as the API.
 *
 * Face detection now runs in the browser (TensorFlow.js). Browsers refuse to
 * read the pixels of a cross-origin <img> into a canvas/tensor unless the
 * remote host sends CORS headers — and most image hosts don't. Fetching the
 * bytes here (server-side, where CORS does not apply) and re-serving them with
 * a permissive header lets the client read the pixels for detection while still
 * supporting arbitrary image URLs, exactly like the old server-side flow did.
 *
 * Uses the global fetch available in Node 18+ (no extra dependency).
 */
const proxyImage = async (req, res, next) => {
  const { url } = req.query;

  if (!url) {
    return next(Errors.missingFields(["url"]));
  }

  let target;
  try {
    target = new URL(url);
  } catch {
    return next(Errors.invalidInput("Malformed image URL."));
  }

  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return next(Errors.invalidInput("Only http(s) image URLs are allowed."));
  }

  if (isPrivateHost(target.hostname)) {
    return next(Errors.invalidInput("That host is not allowed."));
  }

  try {
    // redirect: "manual" so we can re-validate the target host on every hop
    // instead of letting fetch silently follow a redirect into a private
    // address. Each Location header is resolved and checked the same way
    // as the original URL before it's fetched.
    let currentUrl = target;
    let upstream;

    for (let redirectCount = 0; ; redirectCount += 1) {
      if (redirectCount > MAX_REDIRECTS) {
        return next(Errors.invalidInput("Too many redirects."));
      }

      upstream = await fetch(currentUrl.href, {
        redirect: "manual",
        headers: {
          // Some hosts reject requests without a browser-like User-Agent.
          "User-Agent":
            "Mozilla/5.0 (compatible; FaceDetectorProxy/1.0; +https://github.com)",
          Accept: "image/*",
        },
      });

      const isRedirect = upstream.status >= 300 && upstream.status < 400;
      if (!isRedirect) break;

      const location = upstream.headers.get("location");
      if (!location) {
        return next(
          Errors.aiServiceError("Redirect response had no Location header.")
        );
      }

      let nextUrl;
      try {
        nextUrl = new URL(location, currentUrl);
      } catch {
        return next(Errors.invalidInput("Malformed redirect target."));
      }

      if (nextUrl.protocol !== "http:" && nextUrl.protocol !== "https:") {
        return next(
          Errors.invalidInput("Redirect target uses a disallowed protocol.")
        );
      }

      if (isPrivateHost(nextUrl.hostname)) {
        return next(Errors.invalidInput("That host is not allowed."));
      }

      currentUrl = nextUrl;
    }

    if (!upstream.ok) {
      console.error("[Image Proxy] Upstream responded", upstream.status);
      return next(Errors.aiServiceError(`Upstream status ${upstream.status}`));
    }

    const contentType = upstream.headers.get("content-type") || "";
    if (!contentType.startsWith("image/")) {
      return next(Errors.invalidInput("The URL does not point to an image."));
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());

    res.set("Content-Type", contentType);
    res.set("Cache-Control", "public, max-age=86400");
    // Explicit CORS header so the browser can read the pixels for detection.
    res.set("Access-Control-Allow-Origin", "*");
    return res.send(buffer);
  } catch (err) {
    console.error("[Image Proxy Error]", err.message);
    return next(Errors.aiServiceUnavailable());
  }
};

export { proxyImage };