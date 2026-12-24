import { useCallback, useEffect, useState } from 'react';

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
        try {
            const res = await fetch('/api/logs');
            if (!res.ok) return;
            const data = await res.json();
            if (Array.isArray(data.logs)) setBackendLogs(data.logs);
        } catch {
            // Silencioso si el servidor aún está iniciando
        }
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
        syncLogs();
    }, [syncLogs]);

    const logs = [...localLogs, ...backendLogs];
    return { logs, addLocalLog, syncLogs, clearAllLogs };
}
