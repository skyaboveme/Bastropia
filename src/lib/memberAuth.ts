import { betterAuth } from 'better-auth';
import { magicLink } from 'better-auth/plugins';
import { env } from 'cloudflare:workers';
import { newsroomEmail } from '../data/site.ts';
import { magicLinkMinutes, memberCookiePrefix, publicName, splitDisplayName } from './memberGate.ts';
import { applySignupProfile } from './memberStore.ts';
import { sendOwnerMail } from './ownerMail.ts';
import type { AlertEmailBinding } from './stripeWebhook.ts';

export type MemberEnv = {
  DB?: D1Database;
  BETTER_AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  OWNER_EMAIL?: AlertEmailBinding;
};

export function memberEnv() {
  return env as MemberEnv;
}

export function googleSignInReady(source: MemberEnv = memberEnv()) {
  return Boolean(source.GOOGLE_CLIENT_ID && source.GOOGLE_CLIENT_SECRET);
}

export function memberAuthReady(source: MemberEnv = memberEnv()) {
  return Boolean(source.BETTER_AUTH_SECRET && source.DB);
}

export function createMemberAuth(request: Request, source: MemberEnv = memberEnv()) {
  if (!memberAuthReady(source) || !source.DB || !source.BETTER_AUTH_SECRET) return null;
  const origin = new URL(request.url).origin;
  const google = googleSignInReady(source);
  return betterAuth({
    database: source.DB,
    secret: source.BETTER_AUTH_SECRET,
    baseURL: origin,
    basePath: '/api/auth',
    trustedOrigins: [origin, 'https://bastropia.com', 'https://www.bastropia.com'],
    emailAndPassword: { enabled: false },
    session: { expiresIn: 60 * 60 * 24 * 30 },
    socialProviders: google
      ? {
          google: {
            clientId: source.GOOGLE_CLIENT_ID || '',
            clientSecret: source.GOOGLE_CLIENT_SECRET || '',
          },
        }
      : undefined,
    advanced: { cookiePrefix: memberCookiePrefix },
    plugins: [
      magicLink({
        expiresIn: magicLinkMinutes * 60,
        storeToken: 'hashed',
        sendMagicLink: async ({ email, url }) => {
          const sent = await sendOwnerMail(source.OWNER_EMAIL, {
            to: email,
            from: { email: newsroomEmail, name: 'Bastropia' },
            subject: 'Your Bastropia sign-in link',
            text: [
              'Sign in to Bastropia.',
              '',
              'This link works once and expires in 20 minutes:',
              url,
              '',
              'If you did not ask for this, you can ignore it.',
            ].join('\n'),
          });
          if (!sent) throw new Error('member mail failed');
        },
      }),
    ],
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            const parts = splitDisplayName(user.name || '');
            await applySignupProfile(source.DB, {
              id: user.id,
              email: user.email,
              fallbackFirst: parts.first,
              fallbackLast: parts.last,
            });
          },
        },
      },
    },
  });
}

export function memberDisplayName(first: string, last: string) {
  return publicName(first, last);
}
