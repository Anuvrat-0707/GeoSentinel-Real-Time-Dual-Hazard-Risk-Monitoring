import { useQuery } from '@tanstack/react-query';
import { fetchScanStatus } from '../api/endpoints';

export function useScanStatus(continent: string = 'Asia') {
  return useQuery({
    queryKey: ['scanStatus', continent],
    queryFn: () => fetchScanStatus(continent),
    staleTime: 2 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
}
