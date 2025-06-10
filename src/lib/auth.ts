import { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import { DynamoUsersClient } from './dynamo/users-client';

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    }),
    // Add more providers here (GitHub, Credentials, etc.) if needed
  ],
  secret: process.env.NEXTAUTH_SECRET,
  pages: {
    signIn: '/auth/sign-in',
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      try {
        // Create or get user in database with UUID
        if (user.email && user.name) {
          const usersClient = new DynamoUsersClient();
          await usersClient.createOrGetUser(user.email, user.name);
        }
        return true;
      } catch (error) {
        console.error('Error creating/getting user:', error);
        // Still allow sign in even if user creation fails
        return true;
      }
    },
    async session({ session, token }) {
      try {
        if (session.user?.email) {
          const usersClient = new DynamoUsersClient();
          const userRecord = await usersClient.getUserByEmail(
            session.user.email
          );
          if (userRecord) {
            // Add userId to session
            session.user.id = userRecord.userId;
          }
        }
      } catch (error) {
        console.error('Error getting user for session:', error);
      }
      return session;
    },
    async jwt({ token, user, account, profile }) {
      return token;
    },
    async redirect({ url, baseUrl }) {
      // Allows relative callback URLs
      if (url.startsWith('/')) return `${baseUrl}${url}`;
      // Allows callback URLs on the same origin
      else if (new URL(url).origin === baseUrl) return url;
      return baseUrl;
    },
  },
  // ...additional NextAuth configuration (callbacks, session, jwt, etc.)
};
