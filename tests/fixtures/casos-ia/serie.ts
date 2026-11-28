import { addDays } from "../../../web/src/ai/model-state.ts";
import fixture from "./demanda.json" with { type: "json" };
export function generateSeries() {
  let seed = fixture.seed;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  function poisson(rate: number) {
    const threshold = Math.exp(-rate);
    let k = 0,
      p = 1;
    do {
      k++;
      p *= random();
    } while (p > threshold);
    return k - 1;
  }
  return Array.from({ length: fixture.days }, (_, d) => {
    const date = addDays(fixture.start, d);
    const dayOfWeek = new Date(date + "T12:00:00Z").getUTCDay();
    const traffic =
      (0.75 + 0.5 * random()) *
      ([0, 6].includes(dayOfWeek) ? fixture.weekendMultiplier : 1);
    const orders: {
      product: number;
      early: boolean;
      takeaway: boolean;
      sequence: number;
    }[] = [];
    for (const [p, rate] of fixture.weekdayUnits.entries()) {
      const n = poisson(rate * traffic);
      for (let k = 0; k < n; k++)
        orders.push({
          product: p,
          early: random() < fixture.middayShare,
          takeaway: random() < fixture.takeawayShare,
          sequence: random(),
        });
    }
    return {
      date,
      orders: orders.sort(
        (a, b) => Number(b.early) - Number(a.early) || a.sequence - b.sequence,
      ),
    };
  });
}
