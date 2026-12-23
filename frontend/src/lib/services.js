// Only use local development defaults in the Vite dev server.
// Production services must authenticate users and isolate their data.
function serviceUrl(value, devDefault) {
  const url = (value || (import.meta.env.DEV ? devDefault : "")).trim().replace(/\/+$/, "");
  if (!import.meta.env.DEV && !url.startsWith("https://")) return "";
  return url;
}

export const chatUrl = serviceUrl(import.meta.env.VITE_CHAT_API_URL, "http://localhost:5002");
export const documentUrl = serviceUrl(import.meta.env.VITE_DOCUMENT_API_URL, "https://ai-doc-analyzer-1030063559705.asia-south1.run.app");
export const monitorUrl = serviceUrl(import.meta.env.VITE_MONITOR_API_URL, "https://proactive-agent-1030063559705.asia-south1.run.app");
