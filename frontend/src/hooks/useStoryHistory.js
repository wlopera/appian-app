import { useCallback, useEffect, useRef, useState } from 'react';
import {
  appendPendingTurn,
  collectImageUrls,
  createStoryImage,
  resolveTurnError,
  resolveTurnSuccess,
} from '../utils/storyHistory.js';

function revokeUrlList(urls) {
  if (typeof URL?.revokeObjectURL !== 'function') return;
  for (const url of urls) {
    if (typeof url === 'string' && url) URL.revokeObjectURL(url);
  }
}

function startHistoryTurn(turnsRef, activeUrlsRef, setTurns, params) {
  const image = params?.imageFile ? createStoryImage(params.imageFile) : (params?.image || null);
  const { turns: nextTurns, turn, revokedUrls } = appendPendingTurn(turnsRef.current, { ...params, image });
  if (revokedUrls.length > 0) {
    revokeUrlList(revokedUrls);
    for (const url of revokedUrls) activeUrlsRef.current.delete(url);
  }
  if (image?.url) activeUrlsRef.current.add(image.url);
  turnsRef.current = nextTurns;
  setTurns(nextTurns);
  return turn.id;
}

function finishHistoryTurn(turnsRef, setTurns, turnId, outcome) {
  const nextTurns = resolveTurnSuccess(turnsRef.current, turnId, outcome);
  turnsRef.current = nextTurns;
  setTurns(nextTurns);
}

function failHistoryTurn(turnsRef, setTurns, turnId, errorInfo) {
  const nextTurns = resolveTurnError(turnsRef.current, turnId, errorInfo);
  turnsRef.current = nextTurns;
  setTurns(nextTurns);
}

function resetHistoryState(turnsRef, activeUrlsRef, setTurns) {
  const urls = new Set([...activeUrlsRef.current, ...collectImageUrls(turnsRef.current)]);
  revokeUrlList(urls);
  activeUrlsRef.current.clear();
  turnsRef.current = [];
  setTurns([]);
}

function registerStrictSafeCleanup(mountedRef, activeUrlsRef) {
  mountedRef.current = true;
  return () => {
    mountedRef.current = false;
    queueMicrotask(() => {
      if (mountedRef.current) return;
      revokeUrlList(activeUrlsRef.current);
      activeUrlsRef.current.clear();
    });
  };
}

export function useStoryHistory() {
  const [turns, setTurns] = useState([]);
  const turnsRef = useRef([]);
  const activeUrlsRef = useRef(new Set());
  const mountedRef = useRef(true);

  useEffect(() => registerStrictSafeCleanup(mountedRef, activeUrlsRef), []);

  const beginTurn = useCallback((params) => startHistoryTurn(turnsRef, activeUrlsRef, setTurns, params), []);
  const completeTurn = useCallback((turnId, outcome) => finishHistoryTurn(turnsRef, setTurns, turnId, outcome), []);
  const failTurn = useCallback((turnId, errorInfo) => failHistoryTurn(turnsRef, setTurns, turnId, errorInfo), []);
  const clearHistory = useCallback(() => resetHistoryState(turnsRef, activeUrlsRef, setTurns), []);

  return { turns, beginTurn, completeTurn, failTurn, clearHistory };
}
