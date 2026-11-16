import { View } from "react-native";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { available } from "../../../domain";
import { Button, Choices, Empty, Field } from "../../../shared/ui";
export function ProductListScreen({
  db,
  draft,
  filter,
  go,
  newForm,
  own,
  pageTitle,
  productCard,
  search,
  setDraft,
  setFilter,
  setSearch,
  styles,
  user,
  market = false,
}: Pick<
  WorkspaceController,
  | "db"
  | "draft"
  | "filter"
  | "go"
  | "newForm"
  | "own"
  | "pageTitle"
  | "productCard"
  | "search"
  | "setDraft"
  | "setFilter"
  | "setSearch"
  | "styles"
  | "user"
> & { market?: boolean }) {
  const rows = (
    market
      ? db.products.filter((x: any) => x.status === "Published")
      : own("products")
  ).filter(
    (p: any) =>
      `${p.name} ${p.location} ${p.category}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (filter === "All" ||
        (filter === "Saved" &&
          db.saved.some(
            (x: any) => x.owner === user.id && x.productId === p.id,
          )) ||
        filter === p.category) &&
      (!market ||
        ((!draft.minPrice || p.price >= Number(draft.minPrice)) &&
          (!draft.maxPrice || p.price <= Number(draft.maxPrice)) &&
          (!draft.inStock || available(db, p) > 0))),
  );
  return (
    <>
      {pageTitle(
        market ? "Marketplace" : "Products",
        market
          ? "Find poultry products and supplies from local businesses."
          : "Manage listings, stock and approval status.",
        !market && (
          <Button icon="add" onPress={() => newForm("products")}>
            Add product
          </Button>
        ),
      )}
      <Field
        label="Search products or location"
        placeholder="Try eggs, feed, Gazipur…"
        value={search}
        onChange={setSearch}
      />
      {market && (
        <View style={{ marginBottom: 15 }}>
          <View style={styles.twoColumns}>
            <View style={{ flex: 1 }}>
              <Field
                label="Minimum unit price (BDT)"
                numeric
                value={draft.minPrice}
                onChange={(v: string) => setDraft({ ...draft, minPrice: v })}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label="Maximum unit price (BDT)"
                numeric
                value={draft.maxPrice}
                onChange={(v: string) => setDraft({ ...draft, maxPrice: v })}
              />
            </View>
          </View>
          <Choices
            options={[
              { value: false, label: "All availability" },
              { value: true, label: "In stock only" },
            ]}
            value={!!draft.inStock}
            onChange={(v: boolean) => setDraft({ ...draft, inStock: v })}
          />
        </View>
      )}
      <Choices
        options={[
          "All",
          ...(market ? ["Saved"] : []),
          ...db.categories.map((x: any) => x.name),
        ]}
        value={filter}
        onChange={setFilter}
      />
      <View style={[styles.productGrid, { marginTop: 20 }]}>
        {rows.map(productCard)}
      </View>
      {!rows.length && (
        <Empty
          title="No products found"
          text="Change your search or create a listing."
        />
      )}
      {market && (
        <Button secondary onPress={() => go("prices")}>
          Check reference market prices
        </Button>
      )}
    </>
  );
}
