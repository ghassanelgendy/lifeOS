export const KINDS = ['transaction', 'declined', 'otp', 'promotion', 'notice', 'other'] as const;
export const DIRECTIONS = ['In', 'Out'] as const;
export const BANKS = [
  'unknown', 'CIB', 'NBE', 'Banque Misr', 'QNB', 'HSBC', 'InstaPay', 'Vodafone Cash', 'Orange Cash',
  'Etisalat Cash', 'WE Pay', 'AlexBank', 'AAIB', 'Banque du Caire', 'ADIB',
] as const;
export const TAGS = ['O', 'AMOUNT', 'BALANCE', 'PARTY', 'ACCOUNT'] as const;

export type SmsKind = (typeof KINDS)[number];
export type SmsDirection = (typeof DIRECTIONS)[number];
export type SmsBank = (typeof BANKS)[number];
export type SmsTag = (typeof TAGS)[number];
