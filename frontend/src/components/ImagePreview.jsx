import { useEffect, useState } from 'react';

export default function ImagePreview({ file, onRemove }) {
    const [url, setUrl] = useState('');

    useEffect(() => {
        if (!file) return setUrl('');
        const objectUrl = URL.createObjectURL(file);
        setUrl(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [file]);

    if (!url) return null;

    return (
        <div className="relative mt-3 inline-block rounded-lg border border-slate-600 bg-slate-800 p-1.5">
            <img src={url} alt="Vista previa" className="max-h-36 rounded object-contain" />
            <button
                type="button"
                onClick={onRemove}
                className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-xs font-bold text-white hover:bg-rose-500"
                title="Quitar imagen"
            >
                ×
            </button>
        </div>
    );
}
