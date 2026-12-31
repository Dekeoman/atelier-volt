/** Clients de l'atelier : personnages originaux, inventés pour le jeu. */

export interface Client {
  id: string;
  name: string;
  job: string;
  avatar: string;
  /** Petite phrase quand il dépose l'appareil. */
  request: string;
  /** Petite phrase quand il récupère l'appareil réparé. */
  thanks: string;
}

export const CLIENTS: Client[] = [
  { id: "nadia", name: "Nadia B.", job: "infirmière de nuit", avatar: "🌙", request: "Je rentre de garde, j'ai besoin de lumière pour dormir le jour.", thanks: "Parfait, je vais enfin dormir tranquille. Merci !" },
  { id: "karim", name: "Karim L.", job: "chauffeur de taxi", avatar: "🚕", request: "Sans ça, mes soirées de travail sont bien longues.", thanks: "Excellent travail, je te recommanderai à mes collègues." },
  { id: "sofia", name: "Sofia M.", job: "étudiante en médecine", avatar: "📚", request: "J'ai des révisions urgentes, tu peux regarder vite ?", thanks: "Tu me sauves mes révisions, merci mille fois !" },
  { id: "hugo", name: "Hugo P.", job: "professeur des écoles", avatar: "🍎", request: "Mes élèves comptent dessus demain matin.", thanks: "La classe entière te dit merci !" },
  { id: "lea", name: "Léa D.", job: "photographe", avatar: "📷", request: "C'est mon outil de travail, je suis bloquée sans lui.", thanks: "Travail impeccable, comme toujours." },
  { id: "yanis", name: "Yanis R.", job: "joueur passionné", avatar: "🎮", request: "La finale du tournoi, c'est samedi. Pitié, sauve-la !", thanks: "Tu es un héros. La victoire sera aussi la tienne !" },
  { id: "chloe", name: "Chloé V.", job: "boulangère", avatar: "🥐", request: "Je me lève à 4 h, j'ai besoin que ça remarche.", thanks: "Demain, croissants offerts pour l'atelier !" },
  { id: "mamadou", name: "Mamadou S.", job: "mécanicien", avatar: "🔧", request: "Moi je répare les voitures, l'électronique c'est ton rayon.", thanks: "Beau travail, confrère. Respect." },
  { id: "ines", name: "Inès F.", job: "architecte", avatar: "📐", request: "J'ai une présentation client demain, c'est urgent.", thanks: "Présentation sauvée, merci !" },
  { id: "theo", name: "Théo G.", job: "musicien", avatar: "🎸", request: "Sans son, plus de répétition avec le groupe.", thanks: "On entend à nouveau chaque note. Merci !" },
  { id: "aicha", name: "Aïcha N.", job: "commerçante", avatar: "🛍️", request: "Mes clientes attendent, la boutique ne peut pas s'arrêter.", thanks: "Rapide et soigné, je reviendrai." },
  { id: "paul", name: "Paul B.", job: "retraité bricoleur", avatar: "🧢", request: "J'ai essayé de regarder, mais je préfère un vrai spécialiste.", thanks: "Du beau travail à l'ancienne. Merci, jeune homme." },
];

export function clientById(id: string): Client | undefined {
  return CLIENTS.find((c) => c.id === id);
}
