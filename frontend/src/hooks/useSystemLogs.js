import { useCallback, useEffect, useState } from 'react';

async function fetchBackendLogs() {
    try {
        const res = await fetch('/api/logs');
        if (!res.ok) return null;
        const data = await res.json();
        return Array.isArray(data.logs) ? data.logs : null;
    } catch {
        return null;
    }
}

export function useSystemLogs() {
    const [backendLogs, setBackendLogs] = useState([]);
    const [localLogs, setLocalLogs] = useState([]);

    const addLocalLog = useCallback((level, source, message, detail = null) => {
        const entry = {
            id: `fe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toLocaleTimeString('es-PA', { hour12: false }),
            level,
            source,
            message: String(message),
            detail: detail ? String(detail).slice(0, 300) : null,
        };
        setLocalLogs((prev) => [entry, ...prev].slice(0, 30));
    }, []);

    const syncLogs = useCallback(async () => {
        const nextLogs = await fetchBackendLogs();
        if (nextLogs) setBackendLogs(nextLogs);
    }, []);

    const clearAllLogs = useCallback(async () => {
        setLocalLogs([]);
        setBackendLogs([]);
        try {
            await fetch('/api/logs', { method: 'DELETE' });
        } catch {
            // Ignora error de red al limpiar
        }
    }, []);

    useEffect(() => {
        let active = true;
        fetchBackendLogs().then((nextLogs) => {
            if (active && nextLogs) setBackendLogs(nextLogs);
        });
        return () => { active = false; };
    }, []);

    const logs = [...localLogs, ...backendLogs];
    return { logs, addLocalLog, syncLogs, clearAllLogs };
}
