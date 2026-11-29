import { AppImage as Image } from "../../../shared/media/AppImage";
import { Pressable, View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { available, money } from "../../../domain";
import type { Entity } from "../../../domain/types";
import { Icon, Pill } from "../../../shared/ui";
export function ProductCard({
  C,
  db,
  setDb,
  setDetail,
  styles,
  user,
  row: p,
}: Pick<
  WorkspaceController,
  "C" | "db" | "setDb" | "setDetail" | "styles" | "user"
> & { row: Entity }) {
  const saved = db.saved.some(
    (x: any) => x.owner === user.id && x.productId === p.id,
  );
  return (
    <View style={styles.product}>
      <Pressable
        accessibilityRole="button"
        key={p.id}
        onPress={() => setDetail({ kind: "product", row: p })}
      >
        <View style={styles.productArt}>
          {p.photo ? (
            <Image
              source={{ uri: p.photo }}
              style={{ width: "100%", height: "100%" }}
              resizeMode="cover"
            />
          ) : (
            <>
              <View style={styles.artCircle} />
              <Icon
                name={
                  p.category === "Eggs"
                    ? "egg-outline"
                    : p.category === "Feed"
                      ? "leaf-outline"
                      : p.category === "Live birds"
                        ? "paw-outline"
                        : "cube-outline"
                }
                size={56}
              />
              <Text style={styles.artLabel}>{p.category.toUpperCase()}</Text>
            </>
          )}
        </View>
        <View style={{ padding: 16, gap: 9 }}>
          <View style={[styles.row, { justifyContent: "space-between" }]}>
            <Text style={styles.small}>{p.location}</Text>
            <Pill>{p.status}</Pill>
          </View>
          <Text style={styles.h3}>{p.name}</Text>
          <Text style={styles.muted} numberOfLines={2}>
            {p.description}
          </Text>
          <View
            style={[
              styles.row,
              { justifyContent: "space-between", marginTop: 4 },
            ]}
          >
            <Text style={{ fontWeight: "800", fontSize: 19, color: C.green }}>
              {money(p.price)}
              <Text style={styles.small}> / {p.unit}</Text>
            </Text>
            <Icon name="arrow-forward" size={18} />
          </View>
          <Text style={styles.small}>
            {available(db, p)} available • minimum {p.minimum}
          </Text>
        </View>
      </Pressable>
      {user.role === "Buyer" && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? "Unsave product" : "Save product"}
          onPress={() =>
            setDb({
              ...db,
              saved: saved
                ? db.saved.filter(
                    (x: any) => !(x.owner === user.id && x.productId === p.id),
                  )
                : [
                    ...db.saved,
                    {
                      id: `${user.id}:${p.id}`,
                      owner: user.id,
                      productId: p.id,
                    },
                  ],
            })
          }
          style={styles.saveButton}
        >
          <Icon name={saved ? "heart" : "heart-outline"} size={18} />
        </Pressable>
      )}
    </View>
  );
}

