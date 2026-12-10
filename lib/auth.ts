import type { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
export function allowed(email?: string | null) { return !!email && (process.env.ALLOWED_EMAILS || '').split(',').map(x=>x.trim().toLowerCase()).includes(email.toLowerCase()); }
export const authOptions: NextAuthOptions = {
  providers:[GoogleProvider({clientId:process.env.GOOGLE_CLIENT_ID || '',clientSecret:process.env.GOOGLE_CLIENT_SECRET || '',authorization:{params:{scope:'openid email profile https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/spreadsheets',access_type:'offline',prompt:'consent'}}})],
  session:{strategy:'jwt',maxAge:8*60*60},
  callbacks:{
    async signIn({user,profile}) {return allowed(user.email) && (profile as {email_verified?:boolean})?.email_verified === true;},
    async jwt({token,account}) {if(account){token.googleAccess=account.access_token;token.googleRefresh=account.refresh_token;token.googleExpiry=(account.expires_at || 0)*1000;}return token;},
    async session({session}) {return session;}
  }
};
