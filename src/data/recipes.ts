export type RecipeType = 'rice' | 'mains' | 'pasta' | 'desserts';

export interface Ingredient { name: string; qty: string; product?: string; optional?: boolean }

export interface Recipe {
  slug: string;
  name: string;
  type: RecipeType;
  typeLabel: string;
  minutes: number;
  prep: string;
  serves: number;
  difficulty: 'Easy' | 'Medium';
  rating: number;
  uses: string; // main Ruvia product slug
  intro: string;
  ingredients: Ingredient[];
  steps: string[];
  tip: string;
  palette: [string, string, string]; // plate illustration colours
}

export const RECIPE_TYPES: { id: RecipeType | 'all'; name: string }[] = [
  { id: 'all', name: 'All recipes' },
  { id: 'rice', name: 'Rice dishes' },
  { id: 'mains', name: 'Mains' },
  { id: 'pasta', name: 'Pasta' },
  { id: 'desserts', name: 'Desserts' },
];

export const RECIPES: Recipe[] = [
  {
    slug: 'xoi-gac',
    name: 'Xôi Gấc (Red Sticky Rice)',
    type: 'rice',
    typeLabel: 'Rice & breakfast',
    minutes: 45,
    prep: '15 min + overnight soak',
    serves: 4,
    difficulty: 'Easy',
    rating: 4.9,
    uses: 'gac-fruit-paste',
    intro:
      'A traditional festive rice dish coloured naturally with Gac. Our Fruit Paste skips the fruit prep and gives the same deep red colour.',
    ingredients: [
      { name: 'Glutinous rice', qty: '500 g' },
      { name: 'Gac Fruit Paste', qty: '2 tbsp', product: 'gac-fruit-paste' },
      { name: 'Gac Nano Powder', qty: '1 tsp', product: 'gac-nano-powder', optional: true },
      { name: 'Coconut milk', qty: '100 ml' },
      { name: 'Sugar', qty: '3 tbsp' },
      { name: 'Salt', qty: 'a pinch' },
      { name: 'Cooking oil', qty: '1 tbsp' },
    ],
    steps: [
      'Soak the glutinous rice overnight, then drain well.',
      'Mix the rice with the Gac Fruit Paste and a pinch of salt until every grain is red.',
      'Steam for 20 minutes.',
      'Stir in the sugar, coconut milk and a little oil.',
      'Steam for another 15 minutes until soft and glossy.',
      'Serve warm. Press into a mould for a festive shape.',
    ],
    tip: "Gac's lycopene and beta-carotene are fat-soluble. Cooking the paste with a little coconut milk or oil helps your body absorb them.",
    palette: ['#c8202f', '#f5e6d8', '#8db58f'],
  },
  {
    slug: 'stir-fry-chicken-sausage',
    name: 'Stir-fry Chicken Sausage & Vegetables',
    type: 'mains',
    typeLabel: 'Mains',
    minutes: 20,
    prep: '10 min',
    serves: 2,
    difficulty: 'Easy',
    rating: 4.7,
    uses: 'antioxidant-chili-sauce',
    intro: 'A fast weeknight wok with a glossy, spicy Gac chili glaze.',
    ingredients: [
      { name: 'Chicken sausages, sliced', qty: '4' },
      { name: 'Antioxidant Chili Sauce', qty: '3 tbsp', product: 'antioxidant-chili-sauce' },
      { name: 'Mixed vegetables', qty: '300 g' },
      { name: 'Garlic, chopped', qty: '2 cloves' },
      { name: 'Soy sauce', qty: '1 tbsp' },
    ],
    steps: [
      'Fry the garlic in a hot wok until fragrant.',
      'Add the sausage and cook until browned at the edges.',
      'Add the vegetables and stir-fry for 3 minutes.',
      'Stir in the chili sauce and soy sauce; toss until glossy.',
    ],
    tip: 'Add the chili sauce at the end so its colour stays bright.',
    palette: ['#e2532b', '#f2c14e', '#6d9f71'],
  },
  {
    slug: 'gac-basil-pasta',
    name: 'Gac Basil Pasta',
    type: 'pasta',
    typeLabel: 'Pasta',
    minutes: 25,
    prep: '5 min',
    serves: 2,
    difficulty: 'Easy',
    rating: 4.8,
    uses: 'gac-fruit-paste',
    intro: 'A silky orange sauce made from Gac paste, garlic and basil. Ready in the time the pasta boils.',
    ingredients: [
      { name: 'Spaghetti', qty: '200 g' },
      { name: 'Gac Fruit Paste', qty: '3 tbsp', product: 'gac-fruit-paste' },
      { name: 'Olive oil', qty: '2 tbsp' },
      { name: 'Garlic, sliced', qty: '3 cloves' },
      { name: 'Fresh basil', qty: '1 handful' },
      { name: 'Parmesan', qty: 'to serve', optional: true },
    ],
    steps: [
      'Boil the pasta in salted water. Keep a cup of the water.',
      'Warm the oil and garlic gently until golden.',
      'Stir in the Gac paste and a splash of pasta water to make a sauce.',
      'Toss with the pasta and basil. Serve with parmesan.',
    ],
    tip: 'The starch in the pasta water helps the paste cling to every strand.',
    palette: ['#f07a2b', '#f5d9a8', '#4f8a55'],
  },
  {
    slug: 'teriyaki-gac-chicken-bowl',
    name: 'Teriyaki Gac Chicken Bowl',
    type: 'rice',
    typeLabel: 'Rice & mains',
    minutes: 30,
    prep: '10 min',
    serves: 2,
    difficulty: 'Medium',
    rating: 4.8,
    uses: 'lycopene-rich-ketchup',
    intro: 'Sticky teriyaki chicken with a lycopene boost, served over rice with pickled cucumber.',
    ingredients: [
      { name: 'Chicken thigh', qty: '400 g' },
      { name: 'Lycopene-Rich Ketchup', qty: '3 tbsp', product: 'lycopene-rich-ketchup' },
      { name: 'Soy sauce', qty: '2 tbsp' },
      { name: 'Honey', qty: '1 tbsp' },
      { name: 'Cooked rice', qty: '2 bowls' },
      { name: 'Cucumber', qty: '1' },
    ],
    steps: [
      'Mix the ketchup, soy sauce and honey into a glaze.',
      'Pan-fry the chicken skin-side down until crisp, then flip.',
      'Pour in the glaze and simmer until thick and sticky.',
      'Slice and serve over rice with thin cucumber slices.',
    ],
    tip: 'Let the glaze bubble for a full minute; it thickens as the ketchup caramelises.',
    palette: ['#a8322a', '#f5e6d8', '#7fae7a'],
  },
  {
    slug: 'gac-cake',
    name: 'Gac Cake',
    type: 'desserts',
    typeLabel: 'Desserts',
    minutes: 60,
    prep: '20 min',
    serves: 8,
    difficulty: 'Medium',
    rating: 4.6,
    uses: 'gac-nano-powder',
    intro: 'A soft sponge coloured sunset-orange with Gac Nano Powder. No food colouring needed.',
    ingredients: [
      { name: 'Plain flour', qty: '200 g' },
      { name: 'Gac Nano Powder', qty: '2 tbsp', product: 'gac-nano-powder' },
      { name: 'Eggs', qty: '4' },
      { name: 'Sugar', qty: '150 g' },
      { name: 'Butter, melted', qty: '100 g' },
      { name: 'Baking powder', qty: '1 tsp' },
    ],
    steps: [
      'Whisk the eggs and sugar until pale and thick.',
      'Sift in the flour, baking powder and Gac powder; fold gently.',
      'Fold in the melted butter.',
      'Bake at 170°C for 35 minutes, until a skewer comes out clean.',
    ],
    tip: 'Sift the powder with the flour so the colour spreads evenly without streaks.',
    palette: ['#ff9a4a', '#f7e3c6', '#c8202f'],
  },
];

export const recipeBySlug = (slug: string) => RECIPES.find((r) => r.slug === slug);
export const recipesUsing = (productSlug: string) =>
  RECIPES.filter((r) => r.ingredients.some((i) => i.product === productSlug));
