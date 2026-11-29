import { View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { roles } from "../../../domain";
import { Button, Card, Choices, Field, Pill } from "../../../shared/ui";
export function UsersScreen({
  ask,
  db,
  filter,
  mutate,
  pageTitle,
  search,
  setDetail,
  setFilter,
  setSearch,
  styles,
  user,
}: Pick<
  WorkspaceController,
  | "ask"
  | "db"
  | "filter"
  | "mutate"
  | "pageTitle"
  | "search"
  | "setDetail"
  | "setFilter"
  | "setSearch"
  | "styles"
  | "user"
>) {
  return (
    <>
      {pageTitle(
        "Users",
        "Review identity information and manage account access.",
      )}
      <Field label="Search users" value={search} onChange={setSearch} />
      <Choices
        options={["All", ...roles]}
        value={filter}
        onChange={setFilter}
      />
      <View style={{ marginTop: 18 }}>
        {db.users
          .filter(
            (x: any) =>
              (filter === "All" || x.role === filter) &&
              (x.name + " " + x.email)
                .toLowerCase()
                .includes(search.toLowerCase()),
          )
          .map((u: any) => (
            <Card key={u.id}>
              <View style={[styles.row, { justifyContent: "space-between" }]}>
                <View>
                  <Text style={styles.h3}>{u.name}</Text>
                  <Text raw style={styles.muted}>
                    {u.email}
                  </Text>
                  <Text style={[styles.small, { marginTop: 6 }]}>
                    {u.role} · {u.phone || "No phone"} ·{" "}
                    {u.address || "No address"}
                  </Text>
                </View>
                <Pill>{u.status}</Pill>
              </View>
              <Text style={[styles.small, { marginTop: 12 }]}>
                {u.verification === "Verified"
                  ? "Business identity reviewed"
                  : "Identity review pending"}
              </Text>
              {u.id !== user.id && (
                <View style={[styles.wrap, { marginTop: 16 }]}>
                  <Button
                    secondary
                    small
                    onPress={() =>
                      ask(
                        "Update account access",
                        `${u.status === "Active" ? "Suspend" : "Restore"} ${u.name}?`,
                        (reason) =>
                          mutate(
                            "Account access updated",
                            u.name,
                            (s) => {
                              s.users.find((x: any) => x.id === u.id).status =
                                u.status === "Active" ? "Suspended" : "Active";
                            },
                            reason,
                          ),
                        true,
                      )
                    }
                  >
                    {u.status === "Active" ? "Suspend" : "Restore"}
                  </Button>
                  <Button
                    secondary
                    small
                    onPress={() =>
                      ask(
                        "Review business identity",
                        `Confirm identity review for ${u.name}. This is not product certification.`,
                        (reason) =>
                          mutate(
                            "Identity reviewed",
                            u.name,
                            (s) => {
                              s.users.find(
                                (x: any) => x.id === u.id,
                              ).verification = "Verified";
                            },
                            reason,
                          ),
                        true,
                      )
                    }
                  >
                    Mark identity reviewed
                  </Button>
                  <Button
                    secondary
                    small
                    onPress={() => setDetail({ kind: "user", row: u })}
                  >
                    Manage role
                  </Button>
                </View>
              )}
            </Card>
          ))}
      </View>
    </>
  );
}
