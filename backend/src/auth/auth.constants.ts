import type { Role } from '@prisma/client';

export const AUTH_COOKIE_NAME = 'access_token';

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}

export function parseDurationToMs(raw: string): number {
  const match = /^(\d+)([smhd])$/i.exec(raw.trim());
  if (!match) {
    const asSeconds = Number(raw);
    return Number.isFinite(asSeconds) && asSeconds > 0
      ? asSeconds * 1000
      : 86_400_000;
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1_000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
  };

  return amount * multipliers[unit];
}