"use client";

import { useEffect, useMemo, useState } from "react";

type Candle = {
  id: number;
  label: string;
  state: boolean;
  touched: boolean;
  updated_at: string;
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

export default function Home() {
  const [candles, setCandles] = useState<Candle[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const sortedCandles = useMemo(
    () => [...candles].sort((a, b) => a.id - b.id),
    [candles]
  );

  const fetchCandles = async () => {
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/candles`);
      if (!res.ok) {
        throw new Error(`Backend responded with ${res.status}`);
      }
      const data: Candle[] = await res.json();
      setCandles(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  const toggleCandle = async (candle: Candle) => {
    // Optimistic UI update keeps the button snappy.
    setCandles((prev) =>
      prev.map((c) =>
        c.id === candle.id ? { ...c, state: !c.state, touched: true } : c
      )
    );

    try {
      const res = await fetch(`${API_BASE}/candles/${candle.id}/toggle`, {
        method: "POST",
      });
      if (!res.ok) {
        throw new Error(`Toggle failed with ${res.status}`);
      }
      const updated: Candle = await res.json();
      setCandles((prev) =>
        prev.map((c) => (c.id === candle.id ? updated : c))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Toggle failed");
      // Roll back the optimistic change on error.
      setCandles((prev) =>
        prev.map((c) =>
          c.id === candle.id ? { ...c, state: candle.state } : c
        )
      );
    }
  };

  useEffect(() => {
    fetchCandles();
    const interval = setInterval(fetchCandles, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 py-12 font-sans text-zinc-900 dark:bg-black dark:text-zinc-100">
      <main className="w-full max-w-3xl rounded-3xl bg-white p-10 shadow-2xl shadow-zinc-200 transition dark:bg-zinc-900 dark:shadow-none">
        <header className="mb-10 flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
              Crown Control
            </p>
            <h1 className="text-3xl font-semibold leading-tight">
              Button states powered by the backend
            </h1>
          </div>
          <button
            onClick={fetchCandles}
            className="inline-flex items-center gap-2 self-start rounded-full border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            Refresh
          </button>
        </header>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200">
            {error}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading state…</p>
        ) : (
          <section className="grid gap-4 sm:grid-cols-2">
            {sortedCandles.map((candle) => {
              const isOn = candle.state;
              const buttonClasses = isOn
                ? "bg-emerald-500 text-white hover:bg-emerald-600"
                : "bg-zinc-200 text-zinc-800 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700";

              return (
                <div
                  key={candle.id}
                  className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm uppercase tracking-[0.08em] text-zinc-500 dark:text-zinc-400">
                        {candle.label}
                      </p>
                      <p className="text-lg font-semibold">
                        {isOn ? "ON" : "OFF"}
                      </p>
                    </div>
                    {candle.touched && (
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700 dark:bg-amber-900/60 dark:text-amber-100">
                        touched
                      </span>
                    )}
                  </div>

                  <button
                    className={`w-full rounded-xl px-4 py-3 text-base font-semibold transition ${buttonClasses}`}
                    onClick={() => toggleCandle(candle)}
                  >
                    Toggle
                  </button>

                  <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                    Updated {new Date(candle.updated_at).toLocaleTimeString()}
                  </p>
                </div>
              );
            })}
          </section>
        )}

        <footer className="mt-10 text-sm text-zinc-500 dark:text-zinc-400">
          Backend base URL: <code className="font-mono">{API_BASE}</code>
        </footer>
      </main>
    </div>
  );
}
