import { Pressable } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { removeRecord } from "../../../domain";
import { Button, Card, Empty, Pill } from "../../../shared/ui";
export function ReviewsScreen({
  ask,
  db,
  pageTitle,
  productCard,
  sectionHead,
  setDb,
  setDetail,
  styles,
  user,
}: Pick<
  WorkspaceController,
  | "ask"
  | "db"
  | "pageTitle"
  | "productCard"
  | "sectionHead"
  | "setDb"
  | "setDetail"
  | "styles"
  | "user"
>) {
  return (
    <>
      {pageTitle(
        "Reviews",
        "Listings awaiting moderation and buyer complaints.",
      )}
      {sectionHead("Pending product listings")}
      {db.products
        .filter((x: any) => x.status === "Pending Review")
        .map(productCard)}
      {!db.products.some((x: any) => x.status === "Pending Review") && (
        <Empty
          title="Listing queue is clear"
          text="New submissions will appear here."
        />
      )}
      {sectionHead("Complaints")}
      {db.complaints.map((x: any) => (
        <Pressable
          accessibilityRole="button"
          key={x.id}
          onPress={() =>
            setDetail({ kind: "record", key: "complaints", row: x })
          }
        >
          <Card>
            <Text style={styles.h3}>{x.name}</Text>
            <Text style={styles.muted}>{x.description}</Text>
            <Pill>{x.status}</Pill>
          </Card>
        </Pressable>
      ))}
      {!db.complaints.length && (
        <Text style={styles.muted}>No complaints submitted.</Text>
      )}
      {sectionHead("Purchase reviews")}
      {db.reviews.map((r: any) => (
        <Card key={r.id}>
          <Text style={styles.h3}>{r.rating} / 5</Text>
          <Text style={styles.body}>{r.description}</Text>
          <Button
            secondary
            small
            onPress={() =>
              ask(
                "Moderate review",
                "Remove an inappropriate review and record the reason.",
                (reason) => {
                  const next = removeRecord(db, user, "reviews", r.id, reason);
                  setDb(next);
                },
                true,
              )
            }
          >
            Remove review
          </Button>
        </Card>
      ))}
    </>
  );
}
