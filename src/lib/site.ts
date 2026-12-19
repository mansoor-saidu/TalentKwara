// Public website origin. Supabase and the email Worker keep their own service URLs.
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://talentkwara.mtechit.xyz").replace(/\/+$/, "");
export const authCallbackUrl = `${siteUrl}/auth/callback`;
