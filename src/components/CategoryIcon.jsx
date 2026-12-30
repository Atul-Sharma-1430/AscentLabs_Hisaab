import {
  Utensils,
  Car,
  BedDouble,
  ShoppingBag,
  Compass,
  Receipt,
  Tag,
  ArrowLeftRight,
  Ticket,
  Layers,
} from "lucide-react";

export function CategoryIcon({ category = "", size = 16 }) {
  const key = String(category).trim().toLowerCase();

  let Icon = Layers;
  if (key === "settlement") Icon = ArrowLeftRight;
  else if (
    key === "hotel" ||
    key === "stay" ||
    key === "accommodation" ||
    key === "lodging"
  )
    Icon = BedDouble;
  else if (
    key === "travel" ||
    key === "transport" ||
    key === "flight" ||
    key === "cab"
  )
    Icon = Car;
  else if (
    key === "food" ||
    key === "dining" ||
    key === "drinks" ||
    key === "meals"
  )
    Icon = Utensils;
  else if (key === "shopping" || key === "groceries") Icon = ShoppingBag;
  else if (key === "activities" || key === "fun" || key === "entertainment")
    Icon = Compass;
  else if (key === "tickets" || key === "entry") Icon = Ticket;
  else if (key === "bills" || key === "utilities") Icon = Receipt;
  else if (key === "other expenses" || key === "other") Icon = Tag;

  return <Icon size={size} strokeWidth={2} />;
}
