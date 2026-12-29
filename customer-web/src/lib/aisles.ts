/** Each aisle's own colour and giant piece of produce. The paints are defined in globals.css. */
type Paint = 'red' | 'yellow' | 'rind' | 'ink' | 'peach' | 'leaf' | 'carrot';
type Aisle = { paint: Paint; art: string | null };

// Phones list the aisles in this order, chosen so neighbours never share a colour.
const aisles: Record<string, Aisle> = {
  'Veggies': { paint: 'red', art: 'tomato' },
  'Fruits': { paint: 'yellow', art: 'melon' },
  'Roots & Tubers': { paint: 'rind', art: 'onion' },
  'Leafy Vegetables': { paint: 'ink', art: 'greens' },
  'Creeper Veggies': { paint: 'peach', art: 'gourd' },
  'Salad Veggies': { paint: 'leaf', art: 'carrot' },
  'Other Farm Produce': { paint: 'carrot', art: 'corn' },
  'Exotics': { paint: 'ink', art: 'capsicum' },
  'Herbals': { paint: 'rind', art: 'sprig' },
};
const order = Object.keys(aisles);

/** A category added later still gets a colour; it just has no picture yet. */
export const aisleOf = (name: string): Aisle => aisles[name] ?? { paint: 'peach', art: null };

export const inAisleOrder = <T extends { name: string }>(categories: T[]) => {
  const place = (item: T) => (order.includes(item.name) ? order.indexOf(item.name) : order.length);
  return categories.toSorted((a, b) => place(a) - place(b));
};

/** The logo keeps its own colours, so the header only takes on paints it can be read on. */
export const barOf = (paint: Paint) => (['yellow', 'rind', 'peach'].includes(paint) ? paint : undefined);
