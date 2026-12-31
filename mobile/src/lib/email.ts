const BLOCKED_DOMAINS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "test.com",
  "fake.com",
  "mailinator.com",
  "tempmail.com",
  "temp-mail.org",
  "guerrillamail.com",
  "10minutemail.com",
  "yopmail.com",
  "trashmail.com",
  "throwaway.email",
  "dispostable.com",
  "sharklasers.com",
]);

export function validateEmailFormat(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    return "Enter a valid email address.";
  }
  const domain = trimmed.split("@")[1] ?? "";
  if (BLOCKED_DOMAINS.has(domain)) {
    return "Please use a real email address (disposable or test domains are blocked).";
  }
  return null;
}
