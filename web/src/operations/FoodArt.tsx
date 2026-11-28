import classic from "./photos/silpancho-clasico.webp?inline";
import special from "./photos/silpancho-especial.webp?inline";
import sandwich from "./photos/trancapecho.webp?inline";
import juice from "./photos/jugo-de-naranja.webp?inline";
import soda from "./photos/soda-personal.webp?inline";

// Vite coloca las fotos en el JS que la PWA guarda para usar sin conexión.
const photos: Readonly<Partial<Record<string, string>>> = {
  "PROD-01": classic,
  "PROD-02": special,
  "PROD-03": sandwich,
  "PROD-04": juice,
  "PROD-05": soda,
};

export function FoodArt({ id }: { id: string }) {
  const photo = photos[id];
  return photo ? <img className="ops-food-art" src={photo} alt="" /> : null;
}
