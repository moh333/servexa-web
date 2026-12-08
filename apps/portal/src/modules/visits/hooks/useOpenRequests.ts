import { useEffect, useState } from 'react';
import { listOpenRequests } from '../api/visits.api';
import type { ServiceRequest } from '../types';

/** The device's open requests, which a new visit may follow up. */
export function useOpenRequests(deviceId: number | ''): {
  requests: ServiceRequest[];
  loading: boolean;
} {
  const [result, setResult] = useState<{ deviceId: number; requests: ServiceRequest[] } | null>(null);

  useEffect(() => {
    if (deviceId === '') {
      return;
    }
    let cancelled = false;
    listOpenRequests(deviceId)
      .then((requests) => {
        if (!cancelled) {
          setResult({ deviceId, requests });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResult({ deviceId, requests: [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [deviceId]);

  if (deviceId === '') {
    return { requests: [], loading: false };
  }
  return result?.deviceId === deviceId
    ? { requests: result.requests, loading: false }
    : { requests: [], loading: true };
}
