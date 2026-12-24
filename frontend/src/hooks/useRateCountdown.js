import { useCallback, useEffect, useRef, useState } from 'react';
import { TIMING } from '../config/uiConfig';
import { getRateStatus } from '../services/apiService';

const EMPTY_LIMIT = { remaining: 0, limit: 0, resetInSeconds: 0 };

export function useRateCountdown() {
  const [rateLimit, setRateLimit] = useState(EMPTY_LIMIT);
  const [countdown, setCountdown] = useState(0);
  const wasCountingDown = useRef(false);
  const isCountingDown = countdown > 0;

  const refresh = useCallback(async () => {
    const result = await getRateStatus();
    if (!result.ok || !result.body || typeof result.body.remaining !== 'number') return;
    setRateLimit(result.body);
    setCountdown(result.body.remaining === 0 ? (result.body.resetInSeconds || 0) : 0);
  }, []);

  const applyRateLimit = useCallback((nextLimit, retryAfterSeconds = 0) => {
    if (!nextLimit) return;
    setRateLimit(nextLimit);
    const wait = retryAfterSeconds || (nextLimit.remaining === 0 ? nextLimit.resetInSeconds : 0);
    setCountdown(Math.max(0, wait || 0));
  }, []);

  useEffect(() => {
    const timer = setTimeout(refresh, 0);
    return () => clearTimeout(timer);
  }, [refresh]);

  useEffect(() => {
    if (!isCountingDown) return undefined;
    const tick = setInterval(() => {
      setCountdown((current) => Math.max(0, current - 1));
    }, TIMING.countdownTickMs);
    return () => clearInterval(tick);
  }, [isCountingDown]);

  useEffect(() => {
    if (wasCountingDown.current && !isCountingDown) refresh();
    wasCountingDown.current = isCountingDown;
  }, [isCountingDown, refresh]);

  useEffect(() => {
    if (isCountingDown) return undefined;
    const poll = setInterval(refresh, TIMING.rateStatusRefreshMs);
    return () => clearInterval(poll);
  }, [isCountingDown, refresh]);

  return { rateLimit, countdown, applyRateLimit, refresh };
}
