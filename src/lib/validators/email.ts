// Curated list of disposable, temporary, fake, and placeholder email domains.
const BLOCKED_EMAIL_DOMAINS = new Set([
  // Placeholder / RFC reserved / dummy domains
  "example.com",
  "example.org",
  "example.net",
  "test.com",
  "test.org",
  "test.net",
  "testing.com",
  "dummy.com",
  "fake.com",
  "fakemail.com",
  "sample.com",
  "demo.com",
  "abc.com",
  "abcd.com",
  "xyz.com",
  "asdf.com",
  "qwerty.com",
  "none.com",
  "null.com",
  "invalid.com",
  "localhost",
  "local",
  "domain.com",
  "email.com",
  "mail.com.invalid",
  // Popular disposable / temp-mail providers
  "mailinator.com",
  "mailinator.net",
  "mailinator2.com",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamail.biz",
  "guerrillamail.de",
  "guerrillamailblock.com",
  "grr.la",
  "sharklasers.com",
  "spam4.me",
  "tempmail.com",
  "temp-mail.org",
  "temp-mail.io",
  "tempail.com",
  "tmpmail.org",
  "tmpmail.net",
  "10minutemail.com",
  "10minutemail.net",
  "10minmail.com",
  "20minutemail.com",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "cool.fr.nf",
  "jetable.fr.nf",
  "trashmail.com",
  "trashmail.net",
  "trashmail.org",
  "trashmail.me",
  "trash-mail.com",
  "throwaway.email",
  "throwawaymail.com",
  "getnada.com",
  "nada.email",
  "nada.ltd",
  "dispostable.com",
  "maildrop.cc",
  "mailnesia.com",
  "fakemailgenerator.com",
  "emailondeck.com",
  "mintemail.com",
  "mohmal.com",
  "mytemp.email",
  "burnermail.io",
  "inboxkitten.com",
  "harakirimail.com",
  "crazymailing.com",
  "mailcatch.com",
  "spambox.us",
  "spamgourmet.com",
  "binkmail.com",
  "bobmail.info",
  "filzmail.com",
  "jetable.org",
  "mailmetrash.com",
  "mytrashmail.com",
  "nobulk.com",
  "owlpic.com",
  "rcpt.at",
  "shortmail.net",
  "sneakemail.com",
  "spamavert.com",
  "spamex.com",
  "spamfree24.org",
  "tempinbox.com",
  "wegwerfmail.de",
  "wegwerfmail.net",
  "wegwerfmail.org",
  "mail-temporaire.fr",
  "moakt.com",
  "moakt.ws",
  "tmail.ws",
  "linshiyouxiang.net",
  "dropmail.me",
  "anonymbox.com",
  "mailsac.com",
  "internxt.com",
  "mailtemp.info",
  "tempmailo.com",
  "emailfake.com",
  "generator.email",
  "fakemail.net",
  "trashmailer.com",
]);

const BLOCKED_TLDS = new Set(["test", "example", "invalid", "localhost", "local"]);

export function getEmailDomain(email: string): string | null {
  const parts = email.trim().toLowerCase().split("@");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  return parts[1];
}

/**
 * Synchronous validation to reject obvious dummy, fake, placeholder,
 * and disposable email domains on both client and server.
 */
export function validateRealEmailFormat(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  const domain = getEmailDomain(trimmed);
  if (!domain) {
    return "Enter a valid email address.";
  }

  if (!domain.includes(".")) {
    return "Please use a real email address with a valid domain.";
  }

  const tld = domain.split(".").pop() ?? "";
  if (BLOCKED_TLDS.has(tld)) {
    return "Test or placeholder email addresses are not allowed.";
  }

  // Block exact match and subdomains of blocked domains (e.g., sub.mailinator.com)
  for (const blocked of BLOCKED_EMAIL_DOMAINS) {
    if (domain === blocked || domain.endsWith(`.${blocked}`)) {
      return "Disposable or dummy emails are not allowed. Please use a real email address.";
    }
  }

  return null;
}
