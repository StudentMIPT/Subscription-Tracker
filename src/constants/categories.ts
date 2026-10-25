/** Starter categories, each with its subcategories, in display order. */
export const STARTER_CATEGORY_TREE: { name: string; subcategories: string[] }[] = [
  { name: 'Entertainment', subcategories: ['Video', 'Music', 'Games', 'Books', 'News'] },
  { name: 'Software & AI', subcategories: ['Apps', 'AI tools', 'Cloud storage', 'VPN'] },
  { name: 'Home & utilities', subcategories: ['Rent', 'Electricity', 'Water', 'Gas', 'Security'] },
  { name: 'Phone & internet', subcategories: ['Mobile plan', 'eSIM', 'Home internet'] },
  { name: 'Finance & banking', subcategories: ['Card fees', 'Account fees', 'Insurance'] },
  { name: 'Health & fitness', subcategories: ['Gym', 'Fitness apps', 'Wellbeing'] },
  { name: 'Education', subcategories: ['Courses', 'Languages'] },
  { name: 'Shopping & delivery', subcategories: ['Memberships', 'Delivery'] },
  { name: 'Transport', subcategories: ['Car', 'Parking', 'Public transport', 'Taxi'] },
  { name: 'Other', subcategories: [] },
];

/** Where the categories of earlier versions move: old name → category and subcategory. */
export const LEGACY_CATEGORIES: Record<string, { category: string; subcategory: string }> = {
  Video: { category: 'Entertainment', subcategory: 'Video' },
  Music: { category: 'Entertainment', subcategory: 'Music' },
  Software: { category: 'Software & AI', subcategory: 'Apps' },
  Cloud: { category: 'Software & AI', subcategory: 'Cloud storage' },
  News: { category: 'Entertainment', subcategory: 'News' },
  Fitness: { category: 'Health & fitness', subcategory: 'Fitness apps' },
  Other: { category: 'Other', subcategory: '' },
};
