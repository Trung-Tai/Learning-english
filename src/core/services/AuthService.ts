import { ConflictError, UnauthorizedError } from "../errors/AppError";
import type {
  IOAuthAccountRepository,
  IRefreshTokenRepository,
  IUserRepository,
} from "../interfaces/repositories";
import type { IAuthService, IPasswordHasher, ITokenService } from "../interfaces/services";
import type { AuthTokenResponse, OAuthUserProfile, SafeUserDto, UserEntity } from "../interfaces/types";

const DEFAULT_USER_SCOPES = ["read:lessons", "write:progress", "write:analytics", "read:analytics"];

export class AuthService implements IAuthService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly refreshTokenRepo: IRefreshTokenRepository,
    private readonly oauthAccountRepo: IOAuthAccountRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService
  ) {}

  private toSafeUser(user: UserEntity): SafeUserDto {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      role: user.role,
      provider: user.provider,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private getScopesForUser(user: UserEntity, requestedScope?: string): string[] {
    const base = [...DEFAULT_USER_SCOPES];
    if (user.role === "ADMIN") {
      base.push("admin:all");
    }
    if (!requestedScope) return base;
    const requested = requestedScope
      .split(/\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const allowed = requested.filter((s) => base.includes(s));
    return allowed.length > 0 ? allowed : base;
  }

  private async issueTokens(user: UserEntity, requestedScope?: string): Promise<AuthTokenResponse> {
    const scopes = this.getScopesForUser(user, requestedScope);
    const accessToken = await this.tokenService.signAccessToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      scopes,
    });

    const { raw, hash } = this.tokenService.generateRefreshToken();
    await this.refreshTokenRepo.create({
      userId: user.id,
      tokenHash: hash,
      expiresAt: this.tokenService.getRefreshTokenExpiresAt(),
    });

    return {
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: this.tokenService.getAccessTokenTtlSeconds(),
      refresh_token: raw,
      scope: scopes.join(" "),
      user: this.toSafeUser(user),
    };
  }

  async register(input: { email: string; name: string; password: string }): Promise<AuthTokenResponse> {
    const existing = await this.userRepo.findByEmail(input.email);
    if (existing) {
      throw new ConflictError("Email này đã được đăng ký.");
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const user = await this.userRepo.create({
      email: input.email,
      name: input.name,
      passwordHash,
      provider: "LOCAL",
    });

    return this.issueTokens(user);
  }

  async login(input: { email: string; password: string; scope?: string }): Promise<AuthTokenResponse> {
    const user = await this.userRepo.findByEmail(input.email);
    if (!user || !user.passwordHash) {
      throw new UnauthorizedError("Email hoặc mật khẩu không chính xác.");
    }

    const isValid = await this.passwordHasher.verify(input.password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedError("Email hoặc mật khẩu không chính xác.");
    }

    return this.issueTokens(user, input.scope);
  }

  async refresh(rawRefreshToken: string): Promise<AuthTokenResponse> {
    const hash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const stored = await this.refreshTokenRepo.findValidByHash(hash);
    if (!stored) {
      throw new UnauthorizedError("Refresh token không hợp lệ hoặc đã hết hạn.");
    }

    await this.refreshTokenRepo.revokeByHash(hash);
    const user = await this.userRepo.findById(stored.userId);
    if (!user) {
      throw new UnauthorizedError("Người dùng không còn tồn tại.");
    }

    return this.issueTokens(user);
  }

  async logout(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) return;
    const hash = this.tokenService.hashRefreshToken(rawRefreshToken);
    await this.refreshTokenRepo.revokeByHash(hash);
  }

  async isRefreshTokenActive(rawRefreshToken: string): Promise<boolean> {
    const hash = this.tokenService.hashRefreshToken(rawRefreshToken);
    return (await this.refreshTokenRepo.findValidByHash(hash)) !== null;
  }

  async getCurrentUser(userId: string): Promise<SafeUserDto> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new UnauthorizedError("Không tìm thấy tài khoản.");
    }
    return this.toSafeUser(user);
  }

  async loginWithOAuth(profile: OAuthUserProfile): Promise<AuthTokenResponse> {
    let user = await this.oauthAccountRepo.findUserByProviderAccount(
      profile.provider,
      profile.providerAccountId
    );

    if (!user) {
      user = await this.userRepo.findByEmail(profile.email);
    }

    if (!user) {
      user = await this.userRepo.create({
        email: profile.email,
        name: profile.name,
        avatarUrl: profile.avatarUrl ?? null,
        provider: profile.provider === "google" ? "GOOGLE" : "GITHUB",
        providerId: profile.providerAccountId,
      });
    }

    await this.oauthAccountRepo.upsertAccount(user.id, profile);
    return this.issueTokens(user);
  }
}
