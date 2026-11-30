import type { JobApiDto } from '../types/api';
import type { JobWithCompanyMeta } from '../types/jobly';

const BADGE_PALETTE = [
  { background: 'bg-blue-50', foreground: 'text-blue-600' },
  { background: 'bg-purple-50', foreground: 'text-purple-600' },
  { background: 'bg-orange-50', foreground: 'text-orange-600' },
  { background: 'bg-slate-100', foreground: 'text-slate-700' },
  { background: 'bg-green-50', foreground: 'text-green-700' },
];

function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return words.length > 1
    ? `${words[0][0]}${words[1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

function getPostedDays(postedAt: string) {
  const timestamp = Date.parse(postedAt);
  if (Number.isNaN(timestamp)) return 0;
  return Math.max(0, Math.floor((Date.now() - timestamp) / 86_400_000));
}

function badgeFor(companyId: string) {
  let hash = 0;
  for (const character of companyId) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return BADGE_PALETTE[Math.abs(hash) % BADGE_PALETTE.length];
}

function normalizeExternalUrl(value?: string | null) {
  if (!value?.trim()) return undefined;

  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function toJobViewModel(dto: JobApiDto): JobWithCompanyMeta {
  const daysAgo = getPostedDays(dto.postedAt);
  const externalUrl = normalizeExternalUrl(dto.externalUrl);
  const isExternal = Boolean(externalUrl);
  const badge = badgeFor(dto.company.id);

  return {
    id: dto.id,
    companyId: dto.company.id,
    companySlug: dto.company.slug,
    companyName: dto.company.name,
    companyRating: dto.company.rating ?? undefined,
    companyLogoUrl: dto.company.logoUrl ?? undefined,
    companyInitials: initials(dto.company.name),
    companyBadgeBg: badge.background,
    companyBadgeText: badge.foreground,
    companySize: dto.company.size,
    companySector: dto.company.industry,
    companyHq: dto.company.hq,
    title: dto.title,
    location: dto.location,
    remote: dto.remote,
    modality: dto.remote ? 'remoto' : 'presencial',
    schedule: null,
    experienceLevel: null,
    salaryMin: dto.salaryMin,
    salaryMax: dto.salaryMax,
    salarySource: dto.salarySource,
    quickApply: isExternal ? false : dto.quickApply,
    applyMethod: isExternal ? 'external' : 'quick',
    externalUrl,
    skills: dto.skills,
    lookingFor: dto.lookingFor,
    responsibilities: dto.responsibilities,
    postedAt: dto.postedAt,
    postedDaysAgo: daysAgo,
    postedShortLabel: daysAgo > 30 ? '+30 d' : daysAgo === 0 ? 'Hoy' : `${daysAgo} d`,
    status: dto.status,
  };
}
