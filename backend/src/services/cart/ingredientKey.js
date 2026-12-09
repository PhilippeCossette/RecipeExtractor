/**
 * Fixed rules that turn an ingredient name into a key, so the same thing written differently in two
 * recipes lands on one shopping-list line:
 *
 *   ingredientKey("Fresh Tomatoes")              -> "tomato"
 *   ingredientKey("extra-virgin olive oil")      -> "olive oil"
 *   ingredientKey("huile d'olive")               -> "olive oil"
 *   ingredientKey("scallions")                   -> "green onion"
 *   ingredientKey("boneless skinless chicken breasts") -> "chicken breast"
 *
 * Names the rules don't know are left as they are (cleaned up); the AI pass (canonicalNames.js)
 * groups those. Things a shopper buys separately stay apart: "brown sugar" is not "sugar".
 */

/** Words that say how an ingredient is prepared or how big it is: they don't change what you buy. */
const DESCRIPTORS = new Set(
  `fresh freshly chopped finely roughly coarsely minced diced sliced thinly thickly grated shredded crushed
  large small medium big jumbo extra virgin organic ripe peeled seeded deseeded pitted softened melted
  cold warm lukewarm room temperature boneless skinless packed heaping heaped level about approximately
  divided optional good quality homemade storebought store bought raw cubed halved quartered trimmed rinsed
  drained beaten lightly whisked sifted toasted kosher sea fine table unsalted salted plain cooked uncooked
  frais fraiche fraiches hache hachee haches hachees emince emincee eminces emincees rape rapee rapes
  rapees gros grosse grosses petit petite petits petites moyen moyenne moyens moyennes finement tranche
  tranchee tranches coupe coupee coupes coupees mou molle fondu fondue battu battue tamise tamisee bio
  non sale salee doux douce casher`
    .split(/\s+/)
    .filter(Boolean),
);

/** Joining words dropped from names ("of", French "de", "du"...). Removed before lookups. */
const FILLER = new Set(["of", "the", "de", "d", "du", "des", "la", "le", "les", "l", "a", "au", "aux", "en"]);

/** Words a trailing "s" isn't a plural of. */
const NOT_PLURAL = new Set([
  "asparagus", "hummus", "couscous", "molasses", "swiss", "brussels", "citrus", "octopus", "bass",
  "grass", "lemongrass", "watercress", "cress", "anis", "mais", "radis", "ananas", "jus", "pois", "noix",
  "gras", "dos", "bras", "harissa", "series", "species", "chips", "oats", "grits", "greens", "herbes",
]);

/** Irregular plurals. */
const IRREGULAR = { leaves: "leaf", halves: "half", loaves: "loaf", knives: "knife", oeufs: "oeuf", yeux: "oeil" };

/** One English or French word in the singular: "tomatoes" -> "tomato", "berries" -> "berry". */
export function singular(word) {
  if (word.length <= 3 || NOT_PLURAL.has(word)) return word;
  if (IRREGULAR[word]) return IRREGULAR[word];
  if (word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.endsWith("oes")) return word.slice(0, -2);
  // "sses" is French more often than English in recipes: "gousses" -> "gousse", "saucisses" -> "saucisse"
  if (word.endsWith("sses")) return word.slice(0, -1);
  if (/(ches|shes|xes|zes)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith("ss") || word.endsWith("us") || word.endsWith("is")) return word;
  if (word.endsWith("s")) return word.slice(0, -1);
  return word;
}

/**
 * Different names for the same thing you buy, after the clean-up (singular, no descriptors).
 * Includes common French names, so a French and an English recipe share lines.
 */
const SAME_AS = {
  // English synonyms
  scallion: "green onion",
  "spring onion": "green onion",
  "coriander leaf": "cilantro",
  "garbanzo bean": "chickpea",
  "garbanzo": "chickpea",
  "confectioner sugar": "powdered sugar",
  "confectioners sugar": "powdered sugar",
  "icing sugar": "powdered sugar",
  "all purpose flour": "flour",
  "plain flour": "flour",
  "ap flour": "flour",
  "white flour": "flour",
  "granulated sugar": "sugar",
  "white sugar": "sugar",
  "superfine sugar": "caster sugar",
  courgette: "zucchini",
  aubergine: "eggplant",
  "bicarbonate soda": "baking soda",
  "bicarbonate sodium": "baking soda",
  "double cream": "heavy cream",
  "whipping cream": "heavy cream",
  "heavy whipping cream": "heavy cream",
  "garlic clove": "garlic",
  "clove garlic": "garlic",
  "black pepper": "pepper",
  "ground black pepper": "pepper",
  "ground pepper": "pepper",
  "chicken stock": "chicken broth",
  "beef stock": "beef broth",
  "vegetable stock": "vegetable broth",
  "fresh yeast": "yeast",
  "instant yeast": "yeast",
  "active dry yeast": "yeast",
  "dry yeast": "yeast",
  "lemon zest": "lemon",
  "lime zest": "lime",
  "orange zest": "orange",
  // French
  farine: "flour",
  "farine tout usage": "flour",
  sucre: "sugar",
  "sucre blanc": "sugar",
  "sucre glace": "powdered sugar",
  "sucre glacer": "powdered sugar",
  cassonade: "brown sugar",
  "sucre brun": "brown sugar",
  beurre: "butter",
  oeuf: "egg",
  sel: "salt",
  "sel mer": "salt",
  poivre: "pepper",
  "poivre noir": "pepper",
  lait: "milk",
  eau: "water",
  ail: "garlic",
  "gousse ail": "garlic",
  oignon: "onion",
  "oignon vert": "green onion",
  echalote: "shallot",
  tomate: "tomato",
  citron: "lemon",
  "jus citron": "lemon juice",
  lime: "lime",
  levure: "yeast",
  "levure seche": "yeast",
  "levure instantanee": "yeast",
  miel: "honey",
  creme: "cream",
  "creme 35": "heavy cream",
  "creme cuisson": "cooking cream",
  fromage: "cheese",
  parmesan: "parmesan",
  poulet: "chicken",
  "poitrine poulet": "chicken breast",
  "haut cuisse poulet": "chicken thigh",
  boeuf: "beef",
  "boeuf hache": "ground beef",
  porc: "pork",
  riz: "rice",
  "pomme terre": "potato",
  carotte: "carrot",
  celeri: "celery",
  persil: "parsley",
  basilic: "basil",
  thym: "thyme",
  romarin: "rosemary",
  coriandre: "cilantro",
  "huile olive": "olive oil",
  "huile vegetale": "vegetable oil",
  "huile canola": "canola oil",
  vinaigre: "vinegar",
  moutarde: "mustard",
  "moutarde dijon": "dijon mustard",
  cannelle: "cinnamon",
  muscade: "nutmeg",
  champignon: "mushroom",
  epinard: "spinach",
  poivron: "bell pepper",
  gingembre: "ginger",
  "sirop erable": "maple syrup",
  "lait coco": "coconut milk",
  "bouillon poulet": "chicken broth",
  "bouillon boeuf": "beef broth",
  "bouillon legume": "vegetable broth",
  "sauce soya": "soy sauce",
  "sauce soja": "soy sauce",
  "bicarbonate soude": "baking soda",
  "poudre pate": "baking powder",
  "levure chimique": "baking powder",
  "extrait vanille": "vanilla extract",
  "pepite chocolat": "chocolate chip",
  amande: "almond",
  noix: "walnut",
  pomme: "apple",
  banane: "banana",
  fraise: "strawberry",
  framboise: "raspberry",
  bleuet: "blueberry",
  myrtille: "blueberry",
  concombre: "cucumber",
  laitue: "lettuce",
  avocat: "avocado",
  mais: "corn",
  "pois chiche": "chickpea",
  lentille: "lentil",
  "haricot noir": "black bean",
  feta: "feta",
  mozzarella: "mozzarella",
  yogourt: "yogurt",
  yaourt: "yogurt",
  "yogourt grec": "greek yogurt",
  "yaourt grec": "greek yogurt",
  "creme sure": "sour cream",
  "fromage creme": "cream cheese",
};

/**
 * Lowercase, no accents, no punctuation, no descriptors or filler words, each word in the singular.
 * The shared base of every key, and what the AI pass is asked about.
 */
export function cleanName(name) {
  const words = String(name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // é -> e
    .toLowerCase()
    .replace(/[’'`]/g, " ") // d'olive -> d olive
    .replace(/[^a-z0-9\s]/g, " ") // extra-virgin -> extra virgin
    .split(/\s+/)
    .filter((w) => w && !DESCRIPTORS.has(w) && !FILLER.has(w))
    .map(singular);
  return words.join(" ");
}

/** The shopping-list key for an ingredient name: cleaned, then mapped through the synonyms. */
export function ingredientKey(name) {
  const cleaned = cleanName(name);
  if (!cleaned) return String(name).trim().toLowerCase();
  return SAME_AS[cleaned] ?? cleaned;
}
