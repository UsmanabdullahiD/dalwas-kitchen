// Your menu. Names, descriptions and prices come from the menu Dalwa's Kitchen posted on TikTok on 27 August 2026.
//   id        short name, small letters and dashes only. Do not change it later: your statistics use it.
//   price     in naira, e.g. 2500. Use null and customers are told the price on WhatsApp.
//   photo     e.g. 'photos/shawarma.webp'. Leave '' to show your logo sticker instead.
//   cut       true for a cut-out bowl picture with a see-through background.
//   drink     true puts it under Drinks.
//   pepper    true shows the pepper choice. Write your own question instead of true to change its title.
//   extras    optional add-ons, e.g. extras: [{ id: 'cheese', name: 'Extra cheese', price: 300 }]
//   set       dishes with the same set share one card, and the customer picks one of them. 'pick' is the short name on that button,
//             'cover' an optional picture for the card. Each one keeps its own price and sales.
//   soldOut   set to true to stop orders for that dish.
window.DK_MENU = [
  { id: 'loaded-awara', name: 'Loaded awara', price: 4800, photo: 'photos/load-7.webp', cut: true, pepper: true,
    about: 'Crispy, spicy sauced awara topped with beef and sausages, then our signature sauces and creams.' },
  { id: 'awara-spicy-sauce', name: 'Awara with hot and spicy sauce', price: 2500, photo: 'photos/awara-spicy.webp', pepper: 'Sauce spice level',
    about: 'Crispy fried awara with a cup of bold pepper sauce, fresh cabbage and a dry pepper mix.' },
  { id: 'shawarma', name: 'Shawarma', price: 2500, photo: 'photos/shawarma.webp', pepper: true, set: 'Shawarma', pick: 'Without sausage',
    about: 'Juicy fillings, wrapped and toasted.' },
  { id: 'shawarma-sausage', name: 'Shawarma with sausage', price: 3000, photo: 'photos/shawarma-sausage.webp', pepper: true, set: 'Shawarma', pick: 'With sausage',
    about: 'The same shawarma with a whole sausage inside.' },
  { id: 'corn-dogs', name: 'Corn dogs', price: 2500, photo: 'photos/corn-dogs.webp',
    about: 'Crispy, cheesy and golden, on a stick.' },
  { id: 'samosas', name: 'Samosa with dip', price: 3500, photo: 'photos/samosas.webp',
    about: 'Crispy outside, delicious inside. Served with dip.' },
  { id: 'iced-latte-cream', name: 'Iced latte with cream', price: 2700, photo: 'photos/iced-latte-cream.webp', drink: true,
    about: 'Creamy iced latte topped with whipped cream and a chocolate drizzle.' },
  { id: 'iced-latte', name: 'Iced latte, no cream', price: 1700, photo: 'photos/iced-latte.webp', drink: true,
    about: 'Smooth espresso over ice, in a bottle.' },
  { id: 'zobo', name: 'Zobo', price: 700, photo: 'photos/zobo.svg', drink: true, set: 'Zobo, ginger and tamarind', cover: 'photos/drinks.svg',
    about: 'Natural and refreshing.' },
  { id: 'ginger', name: 'Ginger drink', price: 700, photo: 'photos/ginger.svg', drink: true, set: 'Zobo, ginger and tamarind', pick: 'Ginger',
    about: 'Natural and refreshing.' },
  { id: 'tamarind', name: 'Tamarind drink', price: 700, photo: 'photos/tamarind.svg', drink: true, set: 'Zobo, ginger and tamarind', pick: 'Tamarind',
    about: 'Natural and refreshing.' }
];
