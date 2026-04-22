import { useQuery } from '@tanstack/react-query';
import { fetchRegions } from '../api/endpoints';

export function useRegions(iso3: string | null) {
  return useQuery({
    queryKey: ['regions', iso3],
    queryFn: () => fetchRegions(iso3!),
    enabled: !!iso3,
    staleTime: 5 * 60 * 1000,
  });
}
