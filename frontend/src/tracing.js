import { startBrowserSdk } from "@opentelemetry/browser-sdk";

import { DocumentLoadInstrumentation } from
  "@opentelemetry/browser-instrumentation/experimental/document-load";

import { XhrInstrumentation } from
  "@opentelemetry/browser-instrumentation/experimental/xhr";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api";

const apiUrl = new URL(apiBaseUrl, window.location.origin);

const apiPath = apiUrl.pathname.replace(/\/+$/, "");

const escapedOrigin = apiUrl.origin.replace(
  /[.*+?^${}()|[\]\\]/g,
  "\\$&"
);

const escapedPath = apiPath.replace(
  /[.*+?^${}()|[\]\\]/g,
  "\\$&"
);

const apiPattern = new RegExp(
  `^${escapedOrigin}${escapedPath}(?:/|$)`
);

const collectorUrl = import.meta.env.VITE_OTEL_EXPORT_URL;

if (collectorUrl) {
  const sdk = startBrowserSdk({
    serviceName: "smartshop-frontend",
    serviceVersion: "1.0.0",

    traces: {
      exportConfig: {
        url: collectorUrl
      }
    },

    instrumentations: [
      new DocumentLoadInstrumentation(),

      new XhrInstrumentation({
        propagateTraceHeaderCorsUrls: [apiPattern]
      })
    ]
  });

  if (sdk.invalidConfig) {
    console.error("OpenTelemetry configuration is invalid");
  } else {
    console.info("SmartShop browser tracing initialized");
  }
} else {
  console.info("OpenTelemetry disabled: collector URL not configured");
}
