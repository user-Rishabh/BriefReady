/** Turns a backend name such as "design_preference" into "Design preference". */
export function formatCategory(category: string) {
  if (category === "ui_component") return "UI component";
  const words = category.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
