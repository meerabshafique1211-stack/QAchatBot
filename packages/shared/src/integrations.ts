export const KNOWN_INTEGRATIONS: { name: string; pattern: RegExp }[] = [
  { name: "Stripe", pattern: /js\.stripe\.com|api\.stripe\.com|checkout\.stripe\.com/i },
  { name: "Google Maps", pattern: /maps\.googleapis\.com|maps\.google\.com/i },
  { name: "Google Analytics", pattern: /google-analytics\.com|googletagmanager\.com/i },
  { name: "Segment", pattern: /cdn\.segment\.com|api\.segment\.io/i },
  { name: "Intercom", pattern: /intercom\.io|intercomcdn\.com/i },
  { name: "Sentry", pattern: /sentry\.io|ingest\.sentry\.io/i },
  { name: "Mixpanel", pattern: /mixpanel\.com/i },
  { name: "Auth0", pattern: /auth0\.com/i },
  { name: "Firebase", pattern: /firebaseio\.com|firebaseapp\.com/i },
  { name: "PayPal", pattern: /paypal\.com|paypalobjects\.com/i },
  { name: "Twilio", pattern: /twilio\.com/i },
  { name: "Zendesk", pattern: /zendesk\.com|zdassets\.com/i },
  { name: "HubSpot", pattern: /hubspot\.com|hs-scripts\.com/i },
  { name: "Cloudflare Turnstile / CAPTCHA", pattern: /recaptcha|hcaptcha|turnstile/i },
];

export function detectIntegration(url: string): string | null {
  for (const integration of KNOWN_INTEGRATIONS) {
    if (integration.pattern.test(url)) return integration.name;
  }
  return null;
}
