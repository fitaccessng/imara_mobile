const { getSentryExpoConfig } = require("@sentry/react-native/metro");
const { withNativeWind } = require("nativewind/metro");
const http = require("node:http");
const https = require("node:https");

const config = getSentryExpoConfig(__dirname);
const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL;

if (configuredApiUrl) {
  const apiUrl = new URL(configuredApiUrl);
  if (
    !["http:", "https:"].includes(apiUrl.protocol) ||
    apiUrl.username ||
    apiUrl.password ||
    apiUrl.search ||
    apiUrl.hash
  ) {
    throw new Error("EXPO_PUBLIC_API_URL must be a valid HTTP(S) API URL.");
  }

  const apiPath = apiUrl.pathname.replace(/\/+$/, "");
  const trustedOrigin = process.env.EXPO_PUBLIC_WEB_URL
    ? new URL(process.env.EXPO_PUBLIC_WEB_URL).origin
    : undefined;

  config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
    const requestOrigin = req.headers.origin;
    if (requestOrigin && requestOrigin !== `http://${req.headers.host}`) {
      res.writeHead(403, { "content-type": "application/json" }).end(
        JSON.stringify({ message: "Origin not allowed." }),
      );
      return;
    }

    let requestUrl;
    try {
      requestUrl = new URL(req.url ?? "/", "http://localhost");
    } catch {
      res.writeHead(400).end();
      return;
    }

    if (
      requestUrl.pathname !== apiPath &&
      !requestUrl.pathname.startsWith(`${apiPath}/`)
    ) {
      middleware(req, res, next);
      return;
    }

    const headers = { ...req.headers };
    delete headers.host;
    delete headers.origin;
    delete headers.connection;
    delete headers["sec-fetch-dest"];
    delete headers["sec-fetch-mode"];
    delete headers["sec-fetch-site"];
    delete headers["sec-fetch-user"];
    if (trustedOrigin) headers.origin = trustedOrigin;

    const transport = apiUrl.protocol === "https:" ? https : http;
    const proxyRequest = transport.request(
      {
        protocol: apiUrl.protocol,
        hostname: apiUrl.hostname,
        port: apiUrl.port || undefined,
        method: req.method,
        path: `${requestUrl.pathname}${requestUrl.search}`,
        headers,
      },
      (proxyResponse) => {
        const responseHeaders = { ...proxyResponse.headers };
        for (const header of [
          "connection",
          "keep-alive",
          "proxy-authenticate",
          "proxy-authorization",
          "te",
          "trailer",
          "transfer-encoding",
          "upgrade",
        ]) {
          delete responseHeaders[header];
        }
        res.writeHead(proxyResponse.statusCode ?? 502, responseHeaders);
        proxyResponse.pipe(res);
      },
    );

    proxyRequest.on("error", () => {
      if (res.destroyed) return;
      if (!res.headersSent) {
        res.writeHead(502, { "content-type": "application/json" });
      }
      res.end(JSON.stringify({ message: "Unable to reach the IMARA API." }));
    });

    req.on("aborted", () => proxyRequest.destroy());
    req.pipe(proxyRequest);
  };
}

module.exports = withNativeWind(config, { input: "./global.css" });
