import { useQuery } from '@tanstack/react-query';
import { fetchWildfireRegions } from '../api/wildfireEndpoints';

export function useWildfireRegions(iso3: string | null) {
  return useQuery({
    queryKey: ['wildfireRegions', iso3],
    queryFn: () => fetchWildfireRegions(iso3!),
    enabled: !!iso3,
    staleTime: 2 * 60 * 1000,    // 2 min
    refetchInterval: 90 * 1000,  // auto-refetch every 90s to pick up NDVI enrichment
    retry: 1,
  });
}
