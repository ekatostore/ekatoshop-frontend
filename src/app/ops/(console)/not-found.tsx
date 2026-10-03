import { NotFoundView } from "@/components/not-found/not-found-view";

export const metadata = { title: "Not found" };

/** An Ops page asked for a record that isn't there. Shown inside the console layout. */
export default function OpsNotFound() {
  return <NotFoundView variant="ops" />;
}
