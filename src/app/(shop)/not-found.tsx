import { NotFoundView } from "@/components/not-found/not-found-view";

export const metadata = { title: "Not found" };

/** A shop page asked for something that isn't there (a group buy, an order...). Shown inside the shop layout. */
export default function ShopNotFound() {
  return <NotFoundView variant="shop" />;
}
