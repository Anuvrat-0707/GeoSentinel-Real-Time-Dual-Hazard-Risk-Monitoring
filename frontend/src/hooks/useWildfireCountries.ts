import { useQuery } from '@tanstack/react-query';
import { fetchWildfireCountries } from '../api/wildfireEndpoints';

export function useWildfireCountries(continent: string = 'Asia') {
  return useQuery({
    queryKey: ['wildfireCountries', continent],
    queryFn: () => fetchWildfireCountries(continent),
    staleTime: 60 * 1000,        // 1 min — refetch to pick up NDVI enrichment
    refetchInterval: 90 * 1000,  // auto-refetch every 90s
  });
}
