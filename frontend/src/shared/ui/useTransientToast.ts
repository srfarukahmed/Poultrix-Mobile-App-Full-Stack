import { useCallback, useEffect, useState, type SetStateAction } from "react";

export function useTransientToast() {
  const [notice, setNotice] = useState({ message: "", duration: 4000, revision: 0 });
  const setToast = useCallback((value: SetStateAction<string>) => {
    setNotice(current => ({
      message: typeof value === "function" ? value(current.message) : value,
      duration: 4000,
      revision: current.revision + 1,
    }));
  }, []);
  const showToast = useCallback((message: string, duration: number) => {
    setNotice(current => ({ message, duration, revision: current.revision + 1 }));
  }, []);
  useEffect(() => {
    if (!notice.message || notice.duration === 0) return;
    const timer = setTimeout(() => {
      setNotice(current => current.revision === notice.revision
        ? { ...current, message: "" }
        : current);
    }, notice.duration);
    return () => clearTimeout(timer);
  }, [notice]);
  return [notice.message, setToast, showToast] as const;
}
