import { View } from "react-native";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { Choices, Field } from "../../../shared/ui";
export function OrderListScreen({
  db,
  filter,
  orderRows,
  pageTitle,
  search,
  setFilter,
  setSearch,
  user,
}: Pick<
  WorkspaceController,
  | "db"
  | "filter"
  | "orderRows"
  | "pageTitle"
  | "search"
  | "setFilter"
  | "setSearch"
  | "user"
>) {
  const rows = db.orders
    .filter(
      (o: any) =>
        user.role === "Admin" ||
        (user.role === "Buyer" ? o.buyer === user.id : o.owner === user.id),
    )
    .filter(
      (o: any) =>
        `${o.name} ${o.id}`.toLowerCase().includes(search.toLowerCase()) &&
        (filter === "All" || o.status === filter),
    );
  return (
    <>
      {pageTitle(
        "Orders",
        user.role === "Buyer"
          ? "Track your purchases, delivery and payments."
          : "Manage fulfillment and outstanding payments.",
      )}
      <Field label="Search orders" value={search} onChange={setSearch} />
      <Choices
        options={[
          "All",
          "Placed",
          "Accepted",
          "Preparing",
          "Dispatched",
          "Delivered",
          "Completed",
          "Cancelled",
        ]}
        value={filter}
        onChange={setFilter}
      />
      <View style={{ marginTop: 18 }}>{orderRows(rows)}</View>
    </>
  );
}
