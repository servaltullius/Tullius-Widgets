import { useEffect, useState } from 'react';

/** The last change of a value, for two seconds; 0 otherwise. */
export function useDelta(value: number) {
  const [previous, setPrevious] = useState(value);
  const [change, setChange] = useState<{ amount: number } | null>(null);
  if (value !== previous) {
    setPrevious(value);
    setChange({ amount: value - previous });
  }
  useEffect(() => {
    if (!change) return;
    const timer = window.setTimeout(() => setChange(null), 2000);
    return () => window.clearTimeout(timer);
  }, [change]);
  return change?.amount ?? 0;
}
