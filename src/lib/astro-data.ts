import orion from "@/assets/orion.jpg";
import andromeda from "@/assets/andromeda.jpg";
import moon from "@/assets/moon.jpg";
import milkyway from "@/assets/milkyway.jpg";

export type Gear = { type: "Telescópio" | "Lente" | "Câmera" | "Montagem"; name: string; detail: string };
export type User = { username: string; name: string; bio: string; location: string; gear: Gear[]; kind?: string; baseFollowers?: number };
export type Post = {
  id: string;
  username: string;
  image: string;
  title: string;
  caption: string;
  likes: number;
  comments: { username: string; text: string }[];
  specs: { telescope: string; camera: string; mount: string; exposure: string };
  date: string;
};

export const users: User[] = [
  {
    username: "otavio.ceu",
    name: "Otávio Gonçalves",
    kind: "Conta de Astrofotografia",
    baseFollowers: 340,
    bio: "Caçador de nebulosas sob céus Bortle 3. Processamento em PixInsight.",
    location: "Serra da Mantiqueira, BR",
    gear: [
      { type: "Telescópio", name: "Sky-Watcher Esprit 100ED", detail: "Refrator APO · f/5.5" },
      { type: "Telescópio", name: "Celestron C8", detail: "Schmidt-Cassegrain · f/10" },
      { type: "Lente", name: "Samyang 135mm f/2", detail: "Grande campo" },
      { type: "Câmera", name: "ZWO ASI2600MC Pro", detail: "Refrigerada · APS-C" },
      { type: "Montagem", name: "Sky-Watcher EQ6-R Pro", detail: "Equatorial GoTo" },
    ],
  },
  {
    username: "luna.lab",
    name: "Marina Luz",
    bio: "Fotografia lunar e planetária. Lucky imaging é vida 🌙",
    location: "Florianópolis, BR",
    gear: [
      { type: "Telescópio", name: "Celestron EdgeHD 9.25", detail: "SCT aplanático · f/10" },
      { type: "Câmera", name: "ZWO ASI462MC", detail: "Planetária" },
      { type: "Montagem", name: "iOptron CEM40", detail: "Equatorial central" },
    ],
  },
  {
    username: "deepfield.rafa",
    name: "Rafael Nunes",
    bio: "Galáxias e mosaicos de campo amplo. Observatório remoto no Atacama.",
    location: "San Pedro de Atacama, CL",
    gear: [
      { type: "Telescópio", name: "Takahashi FSQ-106EDX4", detail: "Astrógrafo · f/5" },
      { type: "Câmera", name: "QHY268M", detail: "Mono · filtros LRGB" },
      { type: "Lente", name: "Sigma 14mm f/1.8 Art", detail: "Via Láctea" },
      { type: "Montagem", name: "10Micron GM1000 HPS", detail: "Encoders absolutos" },
    ],
  },
];

users.push({
  username: "otavio.pessoal",
  name: "Otávio G.",
  kind: "Conta Pessoal",
  baseFollowers: 87,
  bio: "Conta pessoal. Observação visual e passeios sob as estrelas.",
  location: "São Paulo, BR",
  gear: [{ type: "Lente", name: "Binóculo Celestron 10x50", detail: "Observação visual" }],
});
users[1]!.baseFollowers = 1210;
users[2]!.baseFollowers = 5480;

export const initialFollows: Record<string, string[]> = {
  "otavio.ceu": ["deepfield.rafa"],
  "otavio.pessoal": ["luna.lab"],
  "luna.lab": ["otavio.ceu", "deepfield.rafa"],
  "deepfield.rafa": ["luna.lab"],
};

export const posts: Post[] = [
  {
    id: "1", username: "deepfield.rafa", image: andromeda, title: "M31 · Galáxia de Andrômeda",
    caption: "12 horas integradas em 3 noites. As faixas de poeira finalmente apareceram!",
    likes: 1284, date: "há 2h",
    comments: [{ username: "luna.lab", text: "Que nitidez nos braços! 🤩" }],
    specs: { telescope: "Takahashi FSQ-106", camera: "QHY268M", mount: "10Micron GM1000", exposure: "144 × 300s (12h)" },
  },
  {
    id: "2", username: "otavio.ceu", image: orion, title: "M42 · Nebulosa de Órion",
    caption: "HDR combinando 30s e 180s para preservar o Trapézio.",
    likes: 932, date: "há 5h",
    comments: [{ username: "deepfield.rafa", text: "Cores perfeitas, bem natural." }],
    specs: { telescope: "Esprit 100ED", camera: "ASI2600MC Pro", mount: "EQ6-R Pro", exposure: "60 × 180s + 40 × 30s" },
  },
  {
    id: "3", username: "luna.lab", image: moon, title: "Terminador lunar · Mare Imbrium",
    caption: "Melhor seeing do ano. Stack dos 15% melhores frames de 8000.",
    likes: 611, date: "ontem",
    comments: [],
    specs: { telescope: "EdgeHD 9.25", camera: "ASI462MC", mount: "iOptron CEM40", exposure: "8000 frames · 4ms" },
  },
  {
    id: "4", username: "deepfield.rafa", image: milkyway, title: "Núcleo da Via Láctea",
    caption: "Rastreamento com star tracker sobre o deserto.",
    likes: 2050, date: "há 2 dias",
    comments: [{ username: "otavio.ceu", text: "Esse céu do Atacama é surreal." }],
    specs: { telescope: "Sigma 14mm f/1.8", camera: "Sony A7 III (mod)", mount: "Star Adventurer GTi", exposure: "20 × 120s · ISO 800" },
  },
];

export const getUser = (u: string) => users.find((x) => x.username === u);
export const initials = (name: string) => name.split(" ").map((p) => p[0]).slice(0, 2).join("");
