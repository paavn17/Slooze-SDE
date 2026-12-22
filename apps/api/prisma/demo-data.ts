import { Country, Role } from '../src/generated/prisma/client.js';

export const profiles = [
  { id: 'nick', name: 'Nick Fury', role: Role.ADMIN, country: null },
  { id: 'marvel', name: 'Captain Marvel', role: Role.MANAGER, country: Country.IN },
  { id: 'america', name: 'Captain America', role: Role.MANAGER, country: Country.US },
  { id: 'thanos', name: 'Thanos', role: Role.MEMBER, country: Country.IN },
  { id: 'thor', name: 'Thor', role: Role.MEMBER, country: Country.IN },
  { id: 'travis', name: 'Travis', role: Role.MEMBER, country: Country.US },
].map(profile => ({ ...profile, email: `${profile.id}@slooze-demo.example` }));

type CatalogEntry = {
  id: string;
  name: string;
  cuisine: string;
  city: string;
  country: Country;
  description: string;
  image: string;
  items: [name: string, description: string, price: number][];
};

export const catalog: CatalogEntry[] = [
  {
    id: 'copper', name: 'The Copper Tandoor', cuisine: 'North Indian', city: 'Bengaluru', country: 'IN',
    description: 'Slow-cooked curries and bread straight from the tandoor.', image: '/food/copper.webp',
    items: [['Butter Chicken', 'Tandoor chicken in a silky tomato and butter gravy.', 36900], ['Paneer Tikka', 'Charred cottage cheese with peppers and mint.', 29900], ['Garlic Naan', 'Tandoor bread brushed with garlic butter.', 6900]],
  },
  {
    id: 'idli', name: 'The Idli Club', cuisine: 'South Indian', city: 'Bengaluru', country: 'IN',
    description: 'Crisp dosas, soft idlis, and freshly ground chutneys.', image: '/food/idli.webp',
    items: [['Masala Dosa', 'Crisp rice crepe with spiced potato, sambar, and chutney.', 18900], ['Podi Idli', 'Steamed idlis tossed in podi and ghee.', 13900], ['Filter Coffee', 'Chicory coffee frothed with hot milk.', 7900]],
  },
  {
    id: 'bombay', name: 'Bombay Canteen', cuisine: 'Mumbai Street Food', city: 'Mumbai', country: 'IN',
    description: 'The Mumbai street-food classics worth sharing.', image: '/food/bombay.webp',
    items: [['Vada Pav', 'Spiced potato fritters with dry garlic chutney.', 9900], ['Pav Bhaji', 'Buttered buns and slow-cooked vegetable masala.', 21900], ['Masala Chai', 'Black tea with ginger, cardamom, and milk.', 6900]],
  },
  {
    id: 'smash', name: 'Smash Union', cuisine: 'American', city: 'Brooklyn', country: 'US',
    description: 'Griddled burgers with crisp edges and hand-cut fries.', image: '/food/smash.webp',
    items: [['Union Smash', 'Two beef patties, American cheese, and house sauce.', 1290], ['Crinkle Fries', 'Crisp fries with sea salt.', 450], ['Chocolate Shake', 'Chocolate ice cream blended with whole milk.', 650]],
  },
  {
    id: 'oven', name: 'Little Oven', cuisine: 'Italian', city: 'Brooklyn', country: 'US',
    description: 'Wood-fired pizza made with slow-fermented dough.', image: '/food/oven.webp',
    items: [['Margherita', 'Tomato, fresh mozzarella, and torn basil.', 1600], ['Spicy Pepperoni', 'Pepperoni with Calabrian chili and hot honey.', 1950], ['House Salad', 'Baby greens and lemon vinaigrette.', 850]],
  },
  {
    id: 'harvest', name: 'Harvest & Grain', cuisine: 'Grain Bowls', city: 'Seattle', country: 'US',
    description: 'Seasonal vegetables, grains, and bright house dressings.', image: '/food/harvest.webp',
    items: [['Salmon Grain Bowl', 'Roasted salmon with farro, avocado, and herbs.', 1790], ['Green Goddess Bowl', 'Greens, quinoa, chickpeas, and herb dressing.', 1490], ['Ginger Lemonade', 'Fresh lemon and house ginger syrup.', 550]],
  },
];
