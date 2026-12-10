/**
 * What a demo account starts with when no DEMO_TEMPLATE_EMAIL is set: a few recipes, one list,
 * and the first two recipes in the cart.
 */
export const SAMPLE_RECIPES = [
  {
    title: "One-pan lemon garlic chicken",
    description: "Crispy chicken thighs and potatoes roasted with lemon and garlic. One pan, little washing up.",
    yield: "4",
    timesMinutes: { prep: 15, cook: 40, total: 55 },
    ingredients: [
      "8 bone-in chicken thighs",
      "700 g baby potatoes, halved",
      "1 lemon, sliced",
      "6 cloves garlic, smashed",
      "3 tbsp olive oil",
      "1 tsp dried oregano",
      "1 tsp salt",
      "1/2 tsp black pepper",
    ],
    instructions: [
      { section: null, text: "Heat the oven to 220°C (425°F)." },
      { section: null, text: "Toss the potatoes, garlic and lemon with half the oil, salt and pepper on a large tray." },
      { section: null, text: "Rub the chicken with the rest of the oil and the oregano, and lay it skin up on the potatoes." },
      { section: null, text: "Roast 40 minutes, until the skin is crisp and the potatoes are golden." },
    ],
  },
  {
    title: "Creamy tomato pasta",
    description: "A fast weeknight pasta with a silky tomato sauce. Ready before the water's done boiling twice.",
    yield: "2",
    timesMinutes: { prep: 5, cook: 15, total: 20 },
    ingredients: [
      "200 g penne",
      "1 tbsp butter",
      "2 cloves garlic, minced",
      "400 g canned crushed tomatoes",
      "100 ml heavy cream",
      "30 g parmesan, grated",
      "1 handful fresh basil",
      "1/2 tsp salt",
    ],
    instructions: [
      { section: null, text: "Cook the penne in salted water until al dente. Keep a cup of the water." },
      { section: null, text: "Melt the butter, cook the garlic 1 minute, then add the tomatoes and simmer 8 minutes." },
      { section: null, text: "Stir in the cream and parmesan, then the pasta, loosening with pasta water." },
      { section: null, text: "Tear the basil over the top and serve." },
    ],
  },
  {
    title: "Banana oat pancakes",
    description: "Fluffy pancakes sweetened with ripe banana. Good for using up the brown ones.",
    yield: "10 pancakes",
    timesMinutes: { prep: 10, cook: 15, total: 25 },
    ingredients: [
      "2 ripe bananas",
      "2 eggs",
      "150 g rolled oats",
      "200 ml milk",
      "2 tsp baking powder",
      "1 pinch salt",
      "1 tbsp butter, for the pan",
      "Maple syrup, to serve",
    ],
    instructions: [
      { section: null, text: "Blend everything except the butter and syrup until smooth. Rest 5 minutes." },
      { section: null, text: "Melt a little butter in a pan over medium heat." },
      { section: null, text: "Pour small rounds of batter and cook until bubbles form, then flip and cook 1 more minute." },
      { section: null, text: "Serve warm with maple syrup." },
    ],
  },
  {
    title: "Crunchy chickpea salad",
    description: "Chickpeas, cucumber and herbs in a sharp lemon dressing. Keeps well for lunches.",
    yield: "3",
    timesMinutes: { prep: 15, cook: null, total: 15 },
    ingredients: [
      "2 cans chickpeas, drained",
      "1 cucumber, diced",
      "250 g cherry tomatoes, halved",
      "1/2 red onion, finely chopped",
      "1 handful parsley, chopped",
      "100 g feta, crumbled",
      "3 tbsp olive oil",
      "1 lemon, juiced",
    ],
    instructions: [
      { section: null, text: "Whisk the oil and lemon juice with a pinch of salt." },
      { section: null, text: "Toss the chickpeas, cucumber, tomatoes, onion and parsley with the dressing." },
      { section: null, text: "Top with feta just before serving." },
    ],
  },
];

/** The list each sample demo starts with, and which recipes (by index above) go in it. */
export const SAMPLE_LIST = { name: "Weeknight dinners", description: "Quick ones for busy evenings", recipes: [0, 1] };
