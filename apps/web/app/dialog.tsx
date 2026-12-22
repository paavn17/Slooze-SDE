import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

export function Dialog({ title, close, children, drawer = false }: {
  title: string; close: () => void; children: ReactNode; drawer?: boolean;
}) {
  const element = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = element.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return <dialog ref={element} className={drawer ? 'drawer' : 'modal'} aria-label={title}
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="dialog-body">
      <div className="dialog-heading"><h2>{title}</h2><button onClick={close} className="icon-button" aria-label="Close"><X size={20} /></button></div>
      {children}
    </div>
  </dialog>;
}
