/**
 * Anonymous product analytics (PostHog), event names and properties as in the PRD's event table.
 *
 * Privacy rules this file enforces:
 * - Off unless NEXT_PUBLIC_POSTHOG_KEY is set.
 * - One random ID per browser tab, kept in memory only: no cookies, no localStorage.
 * - No person profiles, no autocapture, no page views, no session recording, no referrer.
 * - Events never carry amounts, merchant or payee names, or dates. Counts are bucketed.
 */
import type { PostHog } from "posthog-js";

export type EventName =
  | "app_opened"
  | "demo_loaded"
  | "statement_uploaded"
  | "parse_completed"
  | "totals_confirmed"
  | "parse_reported_wrong"
  | "insight_viewed"
  | "month_changed"
  | "category_fixed"
  | "budget_set"
  | "budget_removed"
  | "budget_alert_shown"
  | "signed_in"
  | "data_cleared"
  | "account_deleted";

type Props = Record<string, string | number | boolean>;

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
const APP_VERSION = "v1.0";

let client: PostHog | null = null;
let starting: Promise<PostHog | null> | null = null;
const sentOnce = new Set<string>();

// Test builds keep a copy of every event so end-to-end tests can check names and properties.
const RECORD = process.env.NEXT_PUBLIC_AUTH_TEST_LOGIN === "1";

function start(): Promise<PostHog | null> {
  if (!KEY || typeof window === "undefined") return Promise.resolve(null);
  starting ??= import("posthog-js").then(({ default: posthog }) => {
    posthog.init(KEY, {
      api_host: HOST,
      persistence: "memory",
      disable_persistence: true,
      person_profiles: "never",
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      disable_surveys: true,
      save_referrer: false,
      mask_personal_data_properties: true,
      advanced_disable_flags: true,
      bootstrap: { distinctID: crypto.randomUUID() },
    });
    client = posthog;
    return posthog;
  });
  return starting;
}

/** Send one event. Never throws: analytics must not break the app. */
export function track(event: EventName, props: Props = {}): void {
  try {
    if (RECORD) ((window as unknown as { __ppEvents?: unknown[] }).__ppEvents ??= []).push({ event, props });
    const send = (c: PostHog | null) => c?.capture(event, { ...props, $process_person_profile: false, app_version: APP_VERSION });
    if (client) send(client);
    else void start().then(send);
  } catch {
    /* ignore */
  }
}

/** Send an event at most once per tab for this key (e.g. app_opened, insight_viewed per dataset). */
export function trackOnce(key: string, event: EventName, props: Props = {}): void {
  if (sentOnce.has(key)) return;
  sentOnce.add(key);
  track(event, props);
}

/** Same buckets as api/buckets.py (checked by tests/test_api.py). */
export function bucket(n: number): string {
  for (const [limit, label] of [
    [0, "0"],
    [25, "1-25"],
    [100, "26-100"],
    [250, "101-250"],
    [500, "251-500"],
  ] as const) {
    if (n <= limit) return label;
  }
  return "500+";
}
