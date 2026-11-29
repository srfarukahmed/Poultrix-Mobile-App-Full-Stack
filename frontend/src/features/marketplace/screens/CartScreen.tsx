import {useState} from "react";
import { View } from "react-native";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { Text } from "../../../app/providers/LocaleProvider";
import { cartChange, checkout, money } from "../../../domain";
import { Button, Card, Empty, Field } from "../../../shared/ui";
export function CartScreen({
  act, setDb, notify, pendingRequest,
  db,
  draft,
  go,
  pageTitle,
  setDraft,
  styles,
  user,
}: Pick<
  WorkspaceController,
  "setDb" | "notify" | "pendingRequest" | "act" | "db" | "draft" | "go" | "pageTitle" | "setDraft" | "styles" | "user"
>) {
  const [checkingOut,setCheckingOut]=useState(false);
  if (user.role !== "Buyer") return <Empty title="Buyer access only" />;
  const rows = db.cart.filter((x: any) => x.owner === user.id);
  const total = rows.reduce(
    (a: number, r: any) =>
      a +
      (db.products.find((x: any) => x.id === r.productId)?.price || 0) *
        r.quantity,
    0,
  );
  return (
    <>
      {pageTitle(
        "Cart",
        "Each product creates a separate seller order. Delivery charges require seller agreement.",
      )}
      {rows.map((r: any) => {
        const p = db.products.find((x: any) => x.id === r.productId);
        return (
          <Card key={r.productId}>
            <Text style={styles.h3}>{p?.name || "Unavailable product"}</Text>
            <Text style={[styles.muted, { marginTop: 6 }]}>
              {money(p?.price)} / {p?.unit} · {p?.location}
            </Text>
            <View
              style={[
                styles.row,
                { justifyContent: "space-between", marginTop: 18 },
              ]}
            >
              <View style={styles.row}>
                <Button
                  secondary
                  small
                  onPress={() =>
                    act(
                      () => cartChange(db, user, r.productId, r.quantity - 1),
                      "Cart updated",
                    )
                  }
                >
                  −
                </Button>
                <Text style={styles.h3}>{r.quantity}</Text>
                <Button
                  secondary
                  small
                  onPress={() =>
                    act(
                      () => cartChange(db, user, r.productId, r.quantity + 1),
                      "Cart updated",
                    )
                  }
                >
                  +
                </Button>
              </View>
              <Text style={styles.h3}>
                {money((p?.price || 0) * r.quantity)}
              </Text>
              <Button
                danger
                secondary
                small
                onPress={() =>
                  act(() => cartChange(db, user, r.productId, 0), "Removed")
                }
              >
                Remove
              </Button>
            </View>
          </Card>
        );
      })}
      {rows.length > 0 ? (
        <Card>
          <View
            style={[
              styles.row,
              { justifyContent: "space-between", marginBottom: 15 },
            ]}
          >
            <Text style={styles.h3}>Subtotal</Text>
            <Text style={styles.h3}>{money(total)}</Text>
          </View>
          <Field
            label="Delivery address / pickup instructions"
            value={draft.delivery ?? user.address}
            onChange={(v: string) => setDraft({ ...draft, delivery: v })}
            multiline
          />
          <Text style={[styles.muted, { marginBottom: 18 }]}>
            Payment method: cash / manually confirmed payment. No money is
            transferred by this frontend.
          </Text>
          <Button
            disabled={checkingOut || pendingRequest.current}
            onPress={() => {
              try{
                const next=checkout(db,user,draft.delivery ?? user.address);
                setCheckingOut(true);
                setDb(next,(saved,error)=>{setCheckingOut(false);if(saved)go("Orders");else notify(error || "The server could not complete this request.");});
              }catch(error){notify(error instanceof Error?error.message:"Check the submitted information.");}
            }}
            icon="checkmark"
          >
            Place orders
          </Button>
        </Card>
      ) : (
        <Empty
          title="Your cart is empty"
          text="Browse the marketplace to find your next purchase."
          action="Explore marketplace"
          onPress={() => go("Marketplace")}
        />
      )}
    </>
  );
}
