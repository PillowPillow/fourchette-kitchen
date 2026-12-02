export function quantity(n: number, dish: string): string {
  return `${n} × ${dish}`
}

export function shortName(dish: string): string {
  return dish.replace(/\s*«[^»]*»\s*$/, '') || dish
}
