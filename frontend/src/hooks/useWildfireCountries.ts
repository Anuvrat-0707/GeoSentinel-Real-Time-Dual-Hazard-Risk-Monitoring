import { useQuery } from '@tanstack/react-query';
import { fetchWildfireCountries } from '../api/wildfireEndpoints';

export function useWildfireCountries(continent: string = 'Asia') {
  return useQuery({
    queryKey: ['wildfireCountries', continent],
    queryFn: () => fetchWildfireCountries(continent),
    staleTime: 30 * 1000,        // 30s
    refetchInterval: 20 * 1000,  // refetch every 20s — picks up background scan quickly
    retry: 3,
  });
}
