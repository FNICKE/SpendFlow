import { getEmailDomain, validateRealEmailFormat } from "./email";

/**
 * Server-only DNS MX check to verify the email domain can actually receive mail.
 * Returns an error message if the domain definitely has no mail records,
 * or null if valid / DNS temporarily unreachable.
 */
export async function verifyEmailDomainHasMx(
  email: string
): Promise<string | null> {
  const formatError = validateRealEmailFormat(email);
  if (formatError) return formatError;

  const domain = getEmailDomain(email);
  if (!domain) return "Enter a valid email address.";

  try {
    const dns = await import("node:dns/promises");
    const records = await Promise.race([
      dns.resolveMx(domain),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);

    // Timeout fallback: do not falsely block real users on slow networks
    if (records === null) return null;

    if (records.length === 0) {
      return "This email domain cannot receive emails. Please use a real email address.";
    }
    return null;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOTFOUND" || code === "ENODATA" || code === "EBADNAME") {
      return "This email domain does not exist or cannot receive mail. Please use a real email address.";
    }
    // Transient DNS error — allow signup to proceed to Supabase email confirmation
    return null;
  }
}
