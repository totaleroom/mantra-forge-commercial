import type { NextAuthConfig } from 'next-auth';

export const authConfig = {
  trustHost: true,
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  session: { strategy: 'jwt' as const, maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: '/login' },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const publicApi = ['/api/webhook/', '/api/hermes/', '/api/auth/', '/api/mcp'];
      if (publicApi.some((p) => pathname.startsWith(p))) return true;
      if (pathname.startsWith('/login')) return true;
      if (pathname === '/') return true;
      return !!auth;
    },
    jwt({ token, user }) {
      if (user) token.role = 'admin';
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.role = (token.role as string) || 'admin';
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
