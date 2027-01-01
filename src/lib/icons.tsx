/**
 * Íconos de las categorías: emojis, para que tengan color propio. La clave es
 * exactamente el string que se guarda en `Categoria.icono` (nombres en inglés
 * por historia: antes eran íconos de lucide-react). Para agregar más, éste es
 * el único lugar que hay que tocar.
 */
const EMOJIS: Record<string, string> = {
  Utensils: "🍽️",
  Coffee: "☕",
  ShoppingCart: "🛒",
  ShoppingBag: "🛍️",
  Car: "🚗",
  Bus: "🚌",
  Bike: "🚲",
  Fuel: "⛽",
  Home: "🏠",
  Building2: "🏢",
  Lightbulb: "💡",
  Droplet: "💧",
  Wifi: "🛜",
  Smartphone: "📱",
  Laptop: "💻",
  Tv: "📺",
  Music: "🎵",
  Film: "🎬",
  Gamepad2: "🎮",
  Tenis: "🎾",
  Futbol: "⚽",
  Dumbbell: "🏋️",
  HeartPulse: "💓",
  Stethoscope: "🩺",
  Pill: "💊",
  GraduationCap: "🎓",
  BookOpen: "📖",
  Briefcase: "💼",
  Banknote: "💵",
  TrendingUp: "📈",
  TrendingDown: "📉",
  PiggyBank: "🐷",
  Gift: "🎁",
  PartyPopper: "🎉",
  Plane: "✈️",
  Hotel: "🏨",
  MapPin: "📍",
  Shirt: "👕",
  Scissors: "✂️",
  Dog: "🐶",
  Cat: "🐱",
  PawPrint: "🐾",
  Baby: "👶",
  Users: "👥",
  Heart: "❤️",
  ShieldCheck: "🛡️",
  Wrench: "🔧",
  Tag: "🏷️",
  MoreHorizontal: "📦",
  Sparkles: "✨",
  Trophy: "🏆",
  Pizza: "🍕",
  Wine: "🍷",
  Beer: "🍺",
  Receipt: "🧾",
  CreditCard: "💳",
  Camera: "📷",
  Palette: "🎨",
  Truck: "🚚",
  ArrowRightLeft: "🔁",
  Bone: "🦴",
  Cake: "🎂",
  IceCreamCone: "🍦",
  Salad: "🥗",
  Drama: "🎭",
  BedDouble: "🛏️",
  Sofa: "🛋️",
  Hammer: "🔨",
  Glasses: "👓",
  Watch: "⌚",
  Gem: "💎",
  Flower2: "🌸",
  TreePalm: "🌴",
  Umbrella: "☂️",
};

type Icono = (props: { size: number; className?: string }) => JSX.Element;

function crearIcono(emoji: string): Icono {
  return function IconoEmoji({ size, className = "" }) {
    return (
      <span aria-hidden className={`leading-none ${className}`} style={{ fontSize: size }}>
        {emoji}
      </span>
    );
  };
}

const ICONOS: Record<string, Icono> = Object.fromEntries(
  Object.entries(EMOJIS).map(([nombre, emoji]) => [nombre, crearIcono(emoji)])
);

/** Íconos que el usuario puede elegir al crear/editar una categoría (se excluye ArrowRightLeft: reservado para Transferencia). */
export const ICONOS_DISPONIBLES: string[] = Object.keys(EMOJIS).filter(
  (nombre) => nombre !== "ArrowRightLeft"
);

/** Devuelve el ícono para un nombre guardado; si no existe (dato viejo o corrupto), uno genérico en vez de romper la UI. */
export function obtenerIconoCategoria(nombreIcono: string): Icono {
  return ICONOS[nombreIcono] ?? ICONOS.Tag;
}
