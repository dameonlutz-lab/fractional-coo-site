"use client";

import { useEffect, useRef } from "react";
import {
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Candle } from "@/lib/trading/types";

const COLORS = {
  text: "#3b4458",
  grid: "#ece8df",
  up: "#2f855a",
  down: "#c53030",
  sma20: "#c9a54a",
  sma50: "#1f2a44",
};

function sma(candles: Candle[], period: number) {
  const out: { time: UTCTimestamp; value: number }[] = [];
  let sum = 0;
  candles.forEach((c, i) => {
    sum += c.close;
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) out.push({ time: c.time as UTCTimestamp, value: +(sum / period).toFixed(4) });
  });
  return out;
}

export interface Overlays {
  volume: boolean;
  sma20: boolean;
  sma50: boolean;
}

/** Candlestick chart on TradingView's open-source Lightweight Charts, fed by /api/candles. */
export function NativeChart({ candles, overlays }: { candles: Candle[]; overlays: Overlays }) {
  const host = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  useEffect(() => {
    if (!host.current) return;
    const chart = createChart(host.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#ffffff" },
        textColor: COLORS.text,
        fontFamily: "var(--font-sans), system-ui, sans-serif",
      },
      grid: { vertLines: { color: COLORS.grid }, horzLines: { color: COLORS.grid } },
      timeScale: { timeVisible: true, secondsVisible: false, borderColor: COLORS.grid },
      rightPriceScale: { borderColor: COLORS.grid },
    });
    chartRef.current = chart;
    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const series = [
      chart.addSeries(CandlestickSeries, {
        upColor: COLORS.up,
        downColor: COLORS.down,
        wickUpColor: COLORS.up,
        wickDownColor: COLORS.down,
        borderVisible: false,
      }),
    ];
    series[0].setData(
      candles.map((c) => ({ time: c.time as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close })),
    );

    if (overlays.volume) {
      const vol = chart.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "" });
      vol.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
      vol.setData(
        candles.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.volume ?? 0,
          color: c.close >= c.open ? "rgba(47,133,90,0.35)" : "rgba(197,48,48,0.35)",
        })),
      );
      series.push(vol as never);
    }
    for (const [key, period] of [["sma20", 20], ["sma50", 50]] as const) {
      if (!overlays[key]) continue;
      const line = chart.addSeries(LineSeries, {
        color: COLORS[key],
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      line.setData(sma(candles, period));
      series.push(line as never);
    }
    chart.timeScale().fitContent();
    return () => {
      // Skip if the chart itself was already torn down on unmount.
      if (chartRef.current === chart) for (const s of series) chart.removeSeries(s);
    };
  }, [candles, overlays]);

  return <div ref={host} className="h-full w-full" />;
}
