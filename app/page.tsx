"use client";

import { useEffect, useMemo, useState } from "react";
import {motion} from "framer-motion";
import Image from "next/image";
import Image1 from "../Media/Background_Remover_1-removebg-preview.png"
import Image2 from "../Media/Yellow Circle 2.png"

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
  // Track overlay visibility per candle by ID so each overlay behaves independently
  const [inViewMap, setInViewMap] = useState<Record<number, boolean>>({});

  // Overlay positions (percent strings) stored per candle id. These control
  // the top/left CSS used to place each overlay responsively.
  const defaultPositions: Record<number, { top: string; left: string }> = {
    1: { top: "20%", left: "39%" },
    2: { top: "12%", left: "59%" },
    3: { top: "40%", left: "45%" },
    4: { top: "33%", left: "66%" },
  };

  const [overlayPositions, setOverlayPositions] = useState<Record<number, { top: string; left: string }>>(() => {
    try {
      const raw = localStorage.getItem("overlayPositions");
      if (raw) return JSON.parse(raw);
    } catch (e) {
      // ignore parse errors
    }
    return defaultPositions;
  });

  const [showTuner, setShowTuner] = useState<boolean>(false);

  // Track which candles have been clicked by the user so overlays stay visible.
  // Once a candle is clicked, it remains visible permanently (inViewMap[id] = true).
  const [userClickedCandles, setUserClickedCandles] = useState<Set<number>>(new Set());

  // Track which text popup is currently open (one at a time)
  const [openTextPopup, setOpenTextPopup] = useState<number | null>(null);

  // Text content per candle (customizable in tuner or editable inline)
  const defaultTexts: Record<number, string> = {
    1: "Primera Semana de Adviento: Esperanza. La luz de Cristo comienza a brillar en la oscuridad.",
    2: "Segunda Semana de Adviento: Fe. Preparamos nuestros corazones para recibir al Salvador.",
    3: "Tercera Semana de Adviento: Alegría. Nos regocijamos porque el Señor está cerca.",
    4: "Cuarta Semana de Adviento: Amor. Celebramos el amor infinito de Dios por la humanidad.",
  };

  const [candleTexts, setCandleTexts] = useState<Record<number, string>>(() => {
    try {
      const raw = localStorage.getItem("candleTexts");
      if (raw) return JSON.parse(raw);
    } catch (e) {
      // ignore parse errors
    }
    return defaultTexts;
  });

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
      // Initialize per-candle visibility from the backend `touched` flag,
      // but PRESERVE any candles the user has already clicked (keep them visible forever).
      setInViewMap((prev) => {
        const fromBackend = Object.fromEntries(data.map((c) => [c.id, Boolean(c.touched)]));
        // Merge: keep any that the user clicked (inViewMap[id] = true)
        return { ...fromBackend, ...prev };
      });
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
    // eslint-disable-next-line react-hooks/exhaustive-depsv
  }, []);

  return (
    <main className="flex flex-col items-center justify-items-center bg-NavyBlue text-white overflow-hidden min-h-screen">
      <section className="relative flex flex-col lg:flex-row items-start justify-center gap-8 w-full max-w-7xl px-4 py-8">
        {/* Wrapper for image and text boxes with absolute positioning context */}
        <div className="relative w-full flex flex-col lg:flex-row items-center justify-center gap-8">
          {/*
            Responsive image container:
            - parent is `relative` and given responsive width/height so child
              absolutely-positioned overlay stays in the same place relative to
              the background image when the page resizes.
            - adjust the `topPercent` and `leftPercent` values below to align
              the overlay on the candle for your layout.
          */}
          <div className="relative m-4 w-[320px] h-[320px] sm:w-[420px] sm:h-[420px] md:w-[500px] md:h-[500px] lg:w-[500px] lg:h-[500px]" id="candle-container">
          {/* Background image fills the container */}
          <Image src={Image1} alt="Candle Image" fill className="object-cover object-center" />

            {/* Overlay: use absolute + percentages so overlays stay positioned over each candle.
                Render overlays programmatically from `overlayPositions` so it's easy
                to scale to 4 candles and tweak positions per candle. */}
            {/**
             * Position map: adjust `top` / `left` percentages until each overlay
             * lines up with the candle in the background image. Keys are candle ids.
             */}
            {Object.entries(overlayPositions).map(([idStr, pos]) => {
              const id = Number(idStr);
              const candle = sortedCandles.find((c) => c.id === id);
              return (
                <motion.div
                  key={id}
                  role="button"
                  aria-label={`Toggle candle ${id}`}
                  initial={{ opacity: 0 }}
                  animate={inViewMap[id] ? { opacity: 0.9} : { opacity: 0}}
                  onClick={() => {
                    if (candle) toggleCandle(candle);
                    setInViewMap((prev) => ({ ...prev, [id]: true }));
                    setUserClickedCandles((prev) => new Set([...prev, id]));
                  }}
                  className="absolute w-[15%] aspect-square max-w-[120px] max-h-[120px] cursor-pointer pointer-events-auto"
                  style={{
                    top: pos.top,
                    left: pos.left,
                    transform: "translate(-50%, -50%)",
                    willChange: "opacity",
                    position: "absolute",
                  }}
                >
                  <Image src={Image2} alt={`Overlay ${id}`} className="w-full h-full object-contain" />
                </motion.div>
              );
            })}

          </div>

          {/* Text boxes positioned to the right of the image */}
          <div className="relative flex flex-col gap-4 w-full max-w-md lg:max-w-lg">
            {[1, 2, 3, 4].map((id) => (
              <motion.div
                key={`textbox-${id}`}
                initial={{ opacity: 0, x: 20 }}
                animate={inViewMap[id] ? { opacity: 1, x: 0 } : { opacity: 0, x: 20 }}
                transition={{ duration: 0.4, delay: 0.2 }}
                className={`relative rounded-xl bg-gradient-to-br from-red-600 to-red-800 p-5 shadow-xl border-2 border-yellow-400/30 ${
                  inViewMap[id] ? "block" : "hidden"
                }`}
                id={`textbox-${id}`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-10 h-10 rounded-full bg-yellow-400 flex items-center justify-center text-red-900 font-bold text-lg shadow-lg">
                    {id}
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold mb-2 text-yellow-100">Semana {id}</h3>
                    <p className="text-sm leading-relaxed text-white/95">{candleTexts[id]}</p>
                  </div>
                </div>
                {/* Decorative connecting dot */}
                <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-yellow-400 shadow-lg"></div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mt-auto text-center text-gray-500 opacity-90 p-2">
      La Corona de Adviento es una tradición cristiana centenaria, un círculo de ramas verdes con cuatro velas (generalmente tres moradas y una rosa) que se encienden progresivamente cada domingo de Adviento para simbolizar la preparación y la espera de la Navidad, representando la luz de Cristo que vence a la oscuridad, la esperanza, la vida y la eternidad de Dios, con el círculo sin fin y las velas que crecen en luz.  
      </footer>
    </main>
  );
}
