import type { Company } from '../types/jobly';
import type { CompanyApiDto, CompanySearchParams, PaginatedResult } from '../types/api';
import { apiRequest, buildQueryString } from './apiClient';

function toCompanyViewModel(dto: CompanyApiDto): Company {
  return {
    ...dto,
    logoUrl: dto.logoUrl ?? undefined,
    founded: dto.founded ?? undefined,
    type: dto.type ?? undefined,
    website: dto.website ?? undefined,
    description: dto.description ?? undefined,
  };
}

export function getCompanies(parameters: CompanySearchParams = {}) {
  return apiRequest<PaginatedResult<CompanyApiDto>>(`api/companies${buildQueryString(parameters)}`)
    .then((page): PaginatedResult<Company> => ({ ...page, items: page.items.map(toCompanyViewModel) }));
}

export function getCompany(slug: string) {
  return apiRequest<CompanyApiDto>(`api/companies/${encodeURIComponent(slug)}`).then(toCompanyViewModel);
}
