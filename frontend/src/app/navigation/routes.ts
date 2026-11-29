export const roleNavigation: Record<string, string[][]> = {
  Farmer: [
    ["Dashboard", "grid-outline"],
    ["My farm", "barn"],
    ["Sell", "sell-tag"],
    ["Reports", "bar-chart-outline"],
    ["More", "ellipsis-horizontal"],
  ],
  Seller: [
    ["Dashboard", "grid-outline"],
    ["Products", "cube-outline"],
    ["Orders", "receipt-outline"],
    ["Market prices", "trending-up-outline"],
    ["Profile", "person-outline"],
  ],
  Buyer: [
    ["Dashboard", "grid-outline"],
    ["Marketplace", "storefront-outline"],
    ["Cart", "bag-outline"],
    ["Orders", "receipt-outline"],
    ["Profile", "person-outline"],
  ],
  Admin: [
    ["Dashboard", "grid-outline"],
    ["Users", "people-outline"],
    ["Reviews", "shield-checkmark-outline"],
    ["Management", "options-outline"],
    ["Settings", "settings-outline"],
  ],
};
export const farmModules = [
  "farms",
  "sheds",
  "batches",
  "logs",
  "feed",
  "medicines",
  "treatments",
  "eggs",
  "finance",
  "tasks",
];
