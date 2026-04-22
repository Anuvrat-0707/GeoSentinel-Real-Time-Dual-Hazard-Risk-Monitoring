import { useQuery } from '@tanstack/react-query';
import { fetchWildfireScan } from '../api/wildfireEndpoints';

export function useWildfireScan(continent: string = 'Asia') {
  return useQuery({
    queryKey: ['wildfireScan', continent],
    queryFn: () => fetchWildfireScan(continent),
    staleTime: 2 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
}
