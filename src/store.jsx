import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

// Short messages in the corner: const { toast } = useStore(); toast('Saved', 'Details', 'ok' | 'bad' | 'warn')
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const toast = useCallback((title, body, tone = 'ok') => {
    const id = Math.random();
    setToasts(t => [...t, { id, title, body, tone }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4000);
  }, []);
  const value = useMemo(() => ({ toast }), [toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts">
        {toasts.map(t => (
          <div key={t.id} className="toast">
            <span className={`ic ${t.tone === 'ok' ? 'g' : t.tone === 'bad' ? 'r' : 'o'}`}>{t.tone === 'ok' ? '✓' : '!'}</span>
            <div><b>{t.title}</b>{t.body && <div className="sub sm">{t.body}</div>}</div>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
