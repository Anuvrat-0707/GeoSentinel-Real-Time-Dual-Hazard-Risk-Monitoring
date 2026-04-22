import { useQuery } from '@tanstack/react-query';
import { fetchCountries } from '../api/endpoints';

export function useCountries(continent: string = 'Asia') {
  return useQuery({
    queryKey: ['countries', continent],
    queryFn: () => fetchCountries(continent),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
  });
}
