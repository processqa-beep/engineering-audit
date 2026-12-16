export const PORTAL_OWNER_EMAIL = 'mehul.chikhaliya@borosil.com';

export const DIGEST_CONFIG_ROW_ID = '__SYS_DIGEST_CONFIG__';
export const DIGEST_LOCK_ROW_ID = '__SYS_DIGEST_LOCK__';

export interface DigestScheduleConfig {
  enabled: boolean;
  frequencyDays: number;
  escalationDays: number;
  coreCcEmails: string[];
  escalationCcEmails: string[];
  sendTimeIstLabel: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface DigestLockInfo {
  lastSentAt?: string;
  periodKey?: string;
  inFlightUntil?: string | null;
  lastSource?: string;
}

export const DEFAULT_DIGEST_CONFIG: DigestScheduleConfig = {
  enabled: true,
  frequencyDays: 7,
  escalationDays: 15,
  coreCcEmails: [
    'chhayank.dave@borosil.com',
    'hiren.dodiya@borosil.com',
    'purvesh.kapadiya@borosil.com',
    'mehul.chikhaliya@borosil.com',
    'abhik.panigrahi@borosil.com',
  ],
  escalationCcEmails: [
    'ajay.singh@borosil.com',
    'melwyn.moses@borosil.com',
  ],
  sendTimeIstLabel: '10:00 AM IST',
};

export function parseEmailListInput(raw: string | string[] | undefined): string[] {
  const arr = Array.isArray(raw) ? raw : (raw || '').split(/[,;\n]+/);
  return Array.from(
    new Set(
      arr
        .map((e) => (e || '').trim().toLowerCase())
        .filter((e) => e.includes('@'))
    )
  );
}

export function isPortalOwner(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === PORTAL_OWNER_EMAIL;
}
