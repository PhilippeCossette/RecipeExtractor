/** 1 -> "1 recipe", 4 -> "4 recipes". */
export const recipesLabel = (count: number) => `${count} ${count === 1 ? "recipe" : "recipes"}`;
