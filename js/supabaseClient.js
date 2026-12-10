/**
 * SevaMeds - Isolated Supabase Client Wrapper (v2 Browser SDK)
 *
 * Initializes a read/write-ready Supabase client from `window.SEVAMEDS_CONFIG`
 * while safely validating configuration and handling missing keys or SDK errors.
 */

(function () {
  "use strict";

  var cachedClient = null;

  var PLACEHOLDER_VALUES = [
    "YOUR_SUPABASE_PROJECT_URL",
    "YOUR_SUPABASE_ANON_PUBLIC_KEY",
    "https://your-project-ref.supabase.co",
    "your-public-anon-key-here"
  ];

  function isPlaceholder(value) {
    if (typeof value !== "string") return true;
    var trimmed = value.trim();
    if (!trimmed) return true;
    return PLACEHOLDER_VALUES.indexOf(trimmed) !== -1;
  }

  function isValidUrl(urlString) {
    try {
      var parsed = new URL(urlString);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch (e) {
      return false;
    }
  }

  /**
   * Inspects `window.SEVAMEDS_CONFIG` and SDK availability without throwing.
   * Returns { configured: boolean, url: string, reason: string | null }
   */
  function getConfigStatus() {
    var config = window.SEVAMEDS_CONFIG;

    if (!config || typeof config !== "object") {
      return {
        configured: false,
        url: "",
        reason:
          "Missing configuration object. Make sure js/config.local.js exists and defines window.SEVAMEDS_CONFIG."
      };
    }

    var rawUrl = typeof config.SUPABASE_URL === "string" ? config.SUPABASE_URL.trim() : "";
    var rawAnonKey =
      typeof config.SUPABASE_ANON_KEY === "string" ? config.SUPABASE_ANON_KEY.trim() : "";

    if (isPlaceholder(rawUrl) || isPlaceholder(rawAnonKey)) {
      return {
        configured: false,
        url: rawUrl,
        reason:
          "Supabase credentials are not set yet. Add your SUPABASE_URL and public SUPABASE_ANON_KEY in js/config.local.js."
      };
    }

    if (!isValidUrl(rawUrl)) {
      return {
        configured: false,
        url: rawUrl,
        reason:
          "SUPABASE_URL is not a valid URL. Expected format: https://your-project-ref.supabase.co"
      };
    }

    if (rawAnonKey.indexOf("sb_secret_") === 0) {
      return {
        configured: false,
        url: rawUrl,
        reason:
          "Unsafe key detected: a secret key must never be used in the browser. Use your public anon/publishable key instead."
      };
    }

    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      return {
        configured: false,
        url: rawUrl,
        reason:
          "Supabase JS v2 browser library failed to load. Check your internet connection or script tag."
      };
    }

    return {
      configured: true,
      url: rawUrl,
      reason: null
    };
  }

  /**
   * Returns { client, error } safely without throwing unhandled exceptions.
   */
  function getClient() {
    var status = getConfigStatus();
    if (!status.configured) {
      return {
        client: null,
        error: new Error(status.reason)
      };
    }

    if (cachedClient) {
      return { client: cachedClient, error: null };
    }

    try {
      var config = window.SEVAMEDS_CONFIG;
      cachedClient = window.supabase.createClient(
        config.SUPABASE_URL.trim(),
        config.SUPABASE_ANON_KEY.trim()
      );
      return { client: cachedClient, error: null };
    } catch (err) {
      return {
        client: null,
        error: err instanceof Error ? err : new Error("Failed to initialize Supabase client.")
      };
    }
  }

  window.SevaMedsSupabase = {
    getConfigStatus: getConfigStatus,
    getClient: getClient
  };
})();
