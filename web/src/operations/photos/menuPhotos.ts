import classic from "./silpancho-clasico.webp";
import special from "./silpancho-especial.webp";
import trancapecho from "./trancapecho.webp";
import orangeJuice from "./jugo-naranja.webp";

type MenuPhoto = {
  src: string;
  title: string;
  author: string;
  license: "3.0" | "4.0";
};

export const menuPhotos: Partial<Record<string, MenuPhoto>> = {
  "PROD-01": {
    src: classic,
    title: "Silpancho cochabambino.jpg",
    author: "Ever Lecoña Hilari",
    license: "4.0",
  },
  "PROD-02": {
    src: special,
    title: "Sillpancho.jpg",
    author: "Wawitasny",
    license: "3.0",
  },
  "PROD-03": {
    src: trancapecho,
    title: "Tranca pecho.jpg",
    author: "Ever Lecoña Hilari",
    license: "4.0",
  },
  "PROD-04": {
    src: orangeJuice,
    title: "Glass of Fresh Orange Juice.jpg",
    author: "Rebeloasisx",
    license: "4.0",
  },
};
