import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { UnauthorizedError } from "../errors/AppError";
import type { ITokenService } from "../interfaces/services";
import type { JwtPayloadData } from "../interfaces/types";

export class JoseTokenService implements ITokenService {
  private readonly secretKey: Uint8Array;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlDays: number;

  constructor() {
    const secret = process.env.JWT_SECRET ?? "engpath-dev-jwt-secret-change-in-production-32chars";
    this.secretKey = new TextEncoder().encode(secret);
    this.accessTtlSeconds = this.parseExpiresInSeconds(process.env.JWT_EXPIRES_IN ?? "15m");
    this.refreshTtlDays = Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS ?? "7") || 7;
  }

  private parseExpiresInSeconds(value: string): number {
    const match = /^(\d+)([smhd])$/.exec(value.trim());
    if (!match) return 900;
    const amount = Number(match[1]);
    const unit = match[2];
    const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
    return amount * (multipliers[unit] ?? 60);
  }

  getAccessTokenTtlSeconds(): number {
    return this.accessTtlSeconds;
  }

  getRefreshTokenExpiresAt(): Date {
    return new Date(Date.now() + this.refreshTtlDays * 86400 * 1000);
  }

  async signAccessToken(payload: Omit<JwtPayloadData, "tokenType">): Promise<string> {
    return new SignJWT({
      email: payload.email,
      name: payload.name,
      role: payload.role,
      scopes: payload.scopes,
      tokenType: "access",
    })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(payload.sub)
      .setIssuer("engpath-api")
      .setAudience("engpath-web")
      .setIssuedAt()
      .setExpirationTime(`${this.accessTtlSeconds}s`)
      .sign(this.secretKey);
  }

  async verifyAccessToken(token: string): Promise<JwtPayloadData> {
    try {
      const { payload } = await jwtVerify(token, this.secretKey, {
        issuer: "engpath-api",
        audience: "engpath-web",
      });

      if (!payload.sub || payload.tokenType !== "access") {
        throw new UnauthorizedError("Invalid access token claims.");
      }

      return {
        sub: payload.sub,
        email: String(payload.email ?? ""),
        name: String(payload.name ?? ""),
        role: (payload.role as JwtPayloadData["role"]) ?? "USER",
        scopes: Array.isArray(payload.scopes) ? payload.scopes.map(String) : ["read:lessons"],
        tokenType: "access",
      };
    } catch {
      throw new UnauthorizedError("Access token is invalid or expired.");
    }
  }

  generateRefreshToken(): { raw: string; hash: string } {
    const raw = crypto.randomBytes(48).toString("base64url");
    return { raw, hash: this.hashRefreshToken(raw) };
  }

  hashRefreshToken(rawToken: string): string {
    return crypto.createHash("sha256").update(rawToken).digest("hex");
  }
}
