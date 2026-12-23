import { AppError, ValidationError } from "../errors/AppError";
import type { IOAuthProvider } from "../interfaces/services";
import type { OAuthUserProfile } from "../interfaces/types";

export class GoogleOAuthProvider implements IOAuthProvider {
  readonly name = "google" as const;

  isConfigured(): boolean {
    return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  }

  getAuthorizationUrl(state: string, redirectUri: string): string {
    if (!this.isConfigured()) {
      throw new ValidationError("Google OAuth 2.0 is not configured in environment variables.");
    }
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      access_type: "offline",
      prompt: "consent",
      state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async exchangeCodeForProfile(code: string, redirectUri: string): Promise<OAuthUserProfile> {
    if (!this.isConfigured()) {
      throw new ValidationError("Google OAuth 2.0 is not configured.");
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      throw new AppError(502, "OAUTH_EXCHANGE_FAILED", "Failed to exchange Google authorization code.");
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };

    const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userRes.ok) {
      throw new AppError(502, "OAUTH_PROFILE_FAILED", "Failed to fetch Google user profile.");
    }

    const profile = (await userRes.json()) as {
      id: string;
      email: string;
      name?: string;
      picture?: string;
    };

    return {
      provider: "google",
      providerAccountId: profile.id,
      email: profile.email,
      name: profile.name ?? profile.email.split("@")[0],
      avatarUrl: profile.picture,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresAt: tokenData.expires_in ? new Date(Date.now() + tokenData.expires_in * 1000) : undefined,
    };
  }
}

export class GithubOAuthProvider implements IOAuthProvider {
  readonly name = "github" as const;

  isConfigured(): boolean {
    return Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
  }

  getAuthorizationUrl(state: string, redirectUri: string): string {
    if (!this.isConfigured()) {
      throw new ValidationError("GitHub OAuth 2.0 is not configured in environment variables.");
    }
    const params = new URLSearchParams({
      client_id: process.env.GITHUB_CLIENT_ID!,
      redirect_uri: redirectUri,
      scope: "read:user user:email",
      state,
    });
    return `https://github.com/login/oauth/authorize?${params.toString()}`;
  }

  async exchangeCodeForProfile(code: string, redirectUri: string): Promise<OAuthUserProfile> {
    if (!this.isConfigured()) {
      throw new ValidationError("GitHub OAuth 2.0 is not configured.");
    }

    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: process.env.GITHUB_CLIENT_ID!,
        client_secret: process.env.GITHUB_CLIENT_SECRET!,
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      throw new AppError(502, "OAUTH_EXCHANGE_FAILED", "Failed to exchange GitHub authorization code.");
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      throw new AppError(502, "OAUTH_EXCHANGE_FAILED", "GitHub did not return an access token.");
    }

    const [userRes, emailsRes] = await Promise.all([
      fetch("https://api.github.com/user", {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          Accept: "application/vnd.github+json",
        },
      }),
      fetch("https://api.github.com/user/emails", {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          Accept: "application/vnd.github+json",
        },
      }),
    ]);

    if (!userRes.ok) {
      throw new AppError(502, "OAUTH_PROFILE_FAILED", "Failed to fetch GitHub user profile.");
    }

    const user = (await userRes.json()) as {
      id: number;
      login: string;
      name?: string;
      email?: string;
      avatar_url?: string;
    };

    let primaryEmail = user.email;
    if (!primaryEmail && emailsRes.ok) {
      const emails = (await emailsRes.json()) as Array<{ email: string; primary: boolean; verified: boolean }>;
      primaryEmail = emails.find((e) => e.primary && e.verified)?.email ?? emails[0]?.email;
    }

    if (!primaryEmail) {
      throw new ValidationError("GitHub account does not expose a verified email address.");
    }

    return {
      provider: "github",
      providerAccountId: String(user.id),
      email: primaryEmail,
      name: user.name ?? user.login,
      avatarUrl: user.avatar_url,
      accessToken: tokenData.access_token,
    };
  }
}

export class OAuthProviderRegistry {
  private readonly providers = new Map<string, IOAuthProvider>();

  constructor(providers: IOAuthProvider[]) {
    for (const provider of providers) {
      this.providers.set(provider.name, provider);
    }
  }

  getProvider(name: string): IOAuthProvider {
    const provider = this.providers.get(name.toLowerCase());
    if (!provider) {
      throw new ValidationError(`Unsupported OAuth 2.0 provider: ${name}`);
    }
    return provider;
  }

  listAvailable(): Array<{ name: string; configured: boolean }> {
    return Array.from(this.providers.values()).map((p) => ({
      name: p.name,
      configured: p.isConfigured(),
    }));
  }
}
