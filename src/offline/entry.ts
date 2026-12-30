/**
 * Entry point for the Android offline bundle (built by scripts/build-offline.mjs
 * with esbuild and injected into the WebView page before the app starts).
 *
 * It installs the offline `/api/*` fetch shim, marks the page as offline so the
 * UI can show an "offline app" indicator, and exposes a tiny debug hook.
 */
import { installOfflineApi } from "./mock-db";

declare global {
  interface Window {
    __LINGOMASTER_OFFLINE__?: boolean;
  }
}

if (typeof window !== "undefined") {
  window.__LINGOMASTER_OFFLINE__ = true;
  installOfflineApi();
}
