import { AppImage as Image } from "../../../shared/media/AppImage";
import { View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type {
  Row,
  WorkspaceController,
} from "../../../app/WorkspaceController";
import {
  available,
  batchPerformance,
  birds,
  cartChange,
  modules as catalog,
  eggStock,
  money,
  related,
  removeRecord,
  clone as structuredClone,
  transition,
  uid,
} from "../../../domain";
import { Button, Card, Choices, Field, Icon, Pill } from "../../../shared/ui";
import { batchReportSections } from "../../farm/utils/batchReport";
export function RecordDetails({
  C,
  exportPdfDocument,
  act,
  ask,
  db,
  detail,
  draft,
  go,
  mutate,
  newForm,
  notify,
  setDb,
  setDetail,
  setDraft,
  setForm,
  styles,
  user,
}: Pick<
  WorkspaceController,
  | "exportPdfDocument"
  | "C"
  | "act"
  | "ask"
  | "db"
  | "detail"
  | "draft"
  | "go"
  | "mutate"
  | "newForm"
  | "notify"
  | "setDb"
  | "setDetail"
  | "setDraft"
  | "setForm"
  | "styles"
  | "user"
>) {
  if (!detail) return null;
  const r = detail.row;
  if (detail.kind === "product") {
    const owner = db.users.find((x: any) => x.id === r.owner);
    return (
      <>
        <View
          style={[
            styles.productArt,
            { height: 190, borderRadius: 16, marginBottom: 20 },
          ]}
        >
          {r.photo ? (
            <Image
              source={{ uri: r.photo }}
              style={{ width: "100%", height: "100%" }}
            />
          ) : (
            <Icon
              name={r.category === "Eggs" ? "egg-outline" : "cube-outline"}
              size={70}
            />
          )}
        </View>
        <Pill>{r.status}</Pill>
        <Text style={[styles.h2, { marginTop: 12 }]}>{r.name}</Text>
        <Text style={[styles.body, { marginVertical: 14 }]}>
          {r.description}
        </Text>
        <Text style={{ fontSize: 25, color: C.green, fontWeight: "800" }}>
          {money(r.price)} / {r.unit}
        </Text>
        <Text style={[styles.muted, { marginVertical: 12 }]}>
          {available(db, r)} available · minimum {r.minimum}
          {"\n"}
          {r.location} · {r.delivery}
          {"\n"}Available from {r.date}
        </Text>
        <Card>
          <Text style={styles.h3}>{owner?.name}</Text>
          <Text style={[styles.small, { marginTop: 5 }]}>
            {owner?.verification === "Verified"
              ? "Business identity reviewed; product not independently certified"
              : "Identity review pending"}
          </Text>
        </Card>
        {user.role === "Buyer" && (
          <>
            <Field
              label="Order quantity"
              numeric
              value={draft.productQuantity ?? String(r.minimum)}
              onChange={(v: string) =>
                setDraft({ ...draft, productQuantity: v })
              }
            />
            <Button
              icon="bag-add-outline"
              onPress={() => {
                if (
                  act(
                    () =>
                      cartChange(
                        db,
                        user,
                        r.id,
                        Number(draft.productQuantity ?? r.minimum),
                      ),
                    "Added to cart",
                  )
                ) {
                  setDetail(null);
                  setDraft({ ...draft, productQuantity: undefined });
                }
              }}
            >
              Add to cart
            </Button>
          </>
        )}
        {(r.owner === user.id || user.role === "Admin") && (
          <View style={styles.wrap}>
            <Button
              secondary
              onPress={() => {
                setDetail(null);
                newForm("products", r);
              }}
            >
              Edit listing
            </Button>
            <Button
              secondary
              danger
              onPress={() =>
                ask(
                  "Delete listing?",
                  "Listings referenced by orders are retained.",
                  (reason) => {
                    const next = removeRecord(
                      db,
                      user,
                      "products",
                      r.id,
                      reason,
                    );
                    setDb(next);
                    setDetail(null);
                  },
                  user.role === "Admin",
                )
              }
            >
              Delete
            </Button>
            {r.status === "Published" && (
              <Button
                secondary
                onPress={() =>
                  ask(
                    "Pause listing",
                    "Hide this product from buyers.",
                    (reason) => {
                      mutate(
                        "Listing paused",
                        r.name,
                        (s) => {
                          s.products.find((x: any) => x.id === r.id).status =
                            "Paused";
                        },
                        reason,
                      );
                      setDetail(null);
                    },
                    user.role === "Admin",
                  )
                }
              >
                Pause
              </Button>
            )}
          </View>
        )}
        {user.role === "Admin" && (
          <View style={[styles.wrap, { marginTop: 15 }]}>
            {["Published", "Rejected"].map((status) => (
              <Button
                key={status}
                secondary={status === "Rejected"}
                onPress={() =>
                  ask(
                    status === "Published"
                      ? "Approve listing"
                      : "Reject listing",
                    r.name,
                    (reason) => {
                      mutate(
                        "Listing " + status,
                        r.name,
                        (s) => {
                          s.products.find((x: any) => x.id === r.id).status =
                            status;
                        },
                        reason,
                      );
                      setDetail(null);
                    },
                    true,
                  )
                }
              >
                {status === "Published" ? "Approve & publish" : "Reject"}
              </Button>
            ))}
          </View>
        )}
      </>
    );
  }
  if (detail.kind === "batch") {
    const logs = db.logs.filter((x: any) => x.batchId === r.id);
    const financial = batchPerformance(db, user, [r.id]);
    return (
      <>
        <Pill>{r.status}</Pill>
        <Text style={[styles.h2, { marginVertical: 15 }]}>{r.name}</Text>
        <Text style={styles.bigNumber}>
          {birds(db, r.id).toLocaleString()} birds
        </Text>
        <Text style={[styles.muted, { marginVertical: 12 }]}>
          {r.breed} · {r.type}
          {"\n"}Placed {r.date} · {r.quantity} birds · age {r.age} days at
          arrival{"\n"}Expected sale {r.expected}
          {"\n"}Chick cost {money(r.cost)}
        </Text>
        <Card>
          <Text style={styles.h3}>Batch financial summary</Text>
          <Text style={[styles.small, { marginTop: 8 }]}>
            {r.status === "Closed" ? "Final" : "To date"}
          </Text>
          {[
            ["Chick cost", financial.placement],
            ["Feed cost", financial.feed],
            ["Medicine cost", financial.medicine],
            ["Other expenses", financial.expenses],
            ["Costs", financial.costs],
            ["Revenue", financial.revenue],
            ["Profit", Math.max(0, financial.profit)],
            ["Loss", Math.max(0, -financial.profit)],
          ].map(([label, value]) => (
            <View
              key={label}
              style={[
                styles.listRow,
                { justifyContent: "space-between", gap: 12 },
              ]}
            >
              <Text style={styles.body}>{label}</Text>
              <Text style={styles.h3}>{money(value)}</Text>
            </View>
          ))}
          <View style={{ marginTop: 15 }}>
            <Button
              small
              secondary
              icon="download-outline"
              onPress={() =>
                exportPdfDocument(
                  "Batch report",
                  batchReportSections(db, user, [r]),
                  r.name,
                )
              }
            >
              Export PDF
            </Button>
          </View>
        </Card>
        <Card>
          <Text style={styles.h3}>Flock record summary</Text>
          <Text style={[styles.body, { marginTop: 10 }]}>
            Mortality: {logs.reduce((a: number, x: any) => a + x.mortality, 0)}
            {"\n"}
            {logs.some((x: any) => x.feedUnit === "kg-legacy")
              ? "Feed conversion pending"
              : `Feed used: ${logs.reduce((a: number, x: any) => a + x.feed, 0)} bags`}
            {r.type === "Layer"
              ? `\nEgg stock: ${eggStock(db, r.id)} eggs`
              : ""}
          </Text>
        </Card>
        <Button
          onPress={() => {
            setDetail(null);
            newForm("logs");
            setForm((f: any) => ({
              ...f,
              values: { ...f.values, batchId: r.id },
            }));
          }}
        >
          Add daily record
        </Button>
        <View style={{ marginTop: 12 }}>
          <View style={[styles.wrap, { marginBottom: 12 }]}>
            <Button
              secondary
              onPress={() => {
                setDetail(null);
                newForm("movements");
                setForm((f: any) => ({
                  ...f,
                  values: { ...f.values, batchId: r.id },
                }));
              }}
            >
              Record bird movement
            </Button>
            <Button
              secondary
              onPress={() => {
                setDetail(null);
                go("movements");
              }}
            >
              Movement history
            </Button>
          </View>
          <Button
            secondary
            disabled={birds(db, r.id) > 0 || r.status === "Closed"}
            onPress={() =>
              ask(
                "Close batch",
                "Close this depleted flock and retain all records.",
                (reason) => {
                  mutate(
                    "Batch closed",
                    r.name,
                    (s) => {
                      s.batches.find((x: any) => x.id === r.id).status =
                        "Closed";
                    },
                    reason,
                  );
                  setDetail(null);
                },
                user.role === "Admin",
              )
            }
          >
            Close depleted batch
          </Button>
        </View>
        <Text style={[styles.small, { marginTop: 10 }]}>
          Placement records are immutable. Bird balance changes through
          arrivals, transfers, removals, mortality and dispatch records.
        </Text>
      </>
    );
  }
  if (detail.kind === "order") {
    const current = db.orders.find((x: any) => x.id === r.id) || r;
    const seller = user.role === "Admin" || current.owner === user.id,
      buyer = current.buyer === user.id;
    return (
      <>
        <Text style={styles.h2}>{current.name}</Text>
        <Text style={[styles.small, { marginVertical: 10 }]}>
          #{current.id.toUpperCase()} · {current.date}
        </Text>
        <View style={styles.wrap}>
          <Pill>{current.status}</Pill>
          <Pill>
            {current.paid >= current.total
              ? "Paid"
              : current.paid
                ? "Partially paid"
                : "Unpaid"}
          </Pill>
        </View>
        <Card style={{ marginTop: 18 }}>
          <Text style={styles.body}>
            {current.quantity} {current.unit} × {money(current.price)}
            {"\n"}Buyer:{" "}
            {db.users.find((x: any) => x.id === current.buyer)?.name}
            {"\n"}Seller:{" "}
            {db.users.find((x: any) => x.id === current.owner)?.name}
            {"\n"}Address: {current.address}
          </Text>
          <View
            style={[
              styles.row,
              { justifyContent: "space-between", marginTop: 15 },
            ]}
          >
            <Text style={styles.h3}>Total</Text>
            <Text style={styles.h3}>{money(current.total)}</Text>
          </View>
          <Text style={[styles.muted, { marginTop: 8 }]}>
            Paid: {money(current.paid)} · Due:{" "}
            {money(current.total - current.paid)}
          </Text>
          {current.settlement && (
            <Text style={[styles.small, { marginTop: 10 }]}>
              Settlement: {current.settlement.kg} kg ×{" "}
              {money(current.settlement.rate)}/kg. Original estimate{" "}
              {money(current.settlement.original)}. Buyer acknowledged locally:{" "}
              {current.settlement.acknowledged ? "Yes" : "No"}.
            </Text>
          )}
        </Card>
        <Text style={[styles.h3, { marginBottom: 12 }]}>Order timeline</Text>
        {current.history.map((h: any, i: number) => (
          <View key={i} style={styles.listRow}>
            <Icon name="checkmark-circle" size={18} />
            <View>
              <Text style={styles.body}>{h.status}</Text>
              <Text style={styles.small}>
                {h.date.slice(0, 16).replace("T", " ")}
              </Text>
            </View>
          </View>
        ))}
        <View style={[styles.wrap, { marginVertical: 20 }]}>
          {(seller
            ? (
                {
                  Placed: ["Accepted", "Rejected"],
                  Accepted: ["Preparing", "Cancelled"],
                  Preparing: ["Dispatched"],
                  Dispatched: ["Delivered"],
                } as Row
              )[current.status] || []
            : buyer
              ? ({ Placed: ["Cancelled"], Delivered: ["Completed"] } as Row)[
                  current.status
                ] || []
              : []
          ).map((next: string) => (
            <Button
              key={next}
              secondary={["Rejected", "Cancelled"].includes(next)}
              onPress={() =>
                ask(
                  `Mark ${next.toLowerCase()}?`,
                  current.name,
                  (reason) => {
                    const updated = transition(
                      db,
                      user,
                      current.id,
                      next,
                      reason,
                    );
                    setDb(updated);
                    setDetail({
                      kind: "order",
                      row: updated.orders.find((x: any) => x.id === current.id),
                    });
                    notify("Order updated");
                  },
                  user.role === "Admin",
                )
              }
            >
              {(
                {
                  Accepted: "Accept order",
                  Rejected: "Reject order",
                  Preparing: "Start preparation",
                  Dispatched: "Mark dispatched",
                  Delivered: "Mark delivered",
                  Completed: "Confirm receipt & complete",
                  Cancelled: "Cancel order",
                } as Row
              )[next] || next}
            </Button>
          ))}
        </View>
        {seller && !["Cancelled", "Rejected"].includes(current.status) && (
          <Card>
            <Text style={styles.h3}>Record a received payment</Text>
            <Text style={[styles.small, { marginVertical: 10 }]}>
              Manual confirmation only. The app does not transfer money.
            </Text>
            <Field
              label="Additional amount received (BDT)"
              numeric
              value={draft.payment}
              onChange={(v: string) => setDraft({ ...draft, payment: v })}
            />
            <Field
              label="Payment reference / receipt details"
              value={draft.paymentRef}
              onChange={(v: string) => setDraft({ ...draft, paymentRef: v })}
            />
            <Button
              secondary
              onPress={() =>
                ask(
                  "Confirm received payment",
                  "Record only funds actually received.",
                  (reason) => {
                    const amount = Number(draft.payment);
                    if (
                      !Number.isFinite(amount) ||
                      amount <= 0 ||
                      amount > current.total - current.paid
                    )
                      throw new Error(
                        "Enter a positive amount within the outstanding balance.",
                      );
                    if (!draft.paymentRef?.trim())
                      throw new Error("A payment reference is required.");
                    mutate(
                      "Payment recorded",
                      `${money(amount)} • ${draft.paymentRef}`,
                      (s) => {
                        const o = s.orders.find(
                          (x: any) => x.id === current.id,
                        );
                        o.paid += amount;
                        o.payments = [
                          ...(o.payments || []),
                          {
                            amount,
                            reference: draft.paymentRef,
                            by: user.id,
                            date: new Date().toISOString(),
                          },
                        ];
                      },
                      reason,
                    );
                    setDraft({ ...draft, payment: "", paymentRef: "" });
                    setDetail(null);
                  },
                  user.role === "Admin",
                )
              }
            >
              Record payment
            </Button>
          </Card>
        )}
        {seller &&
          current.category === "Live birds" &&
          current.status === "Preparing" &&
          !current.settlement && (
            <Card>
              <Text style={styles.h3}>Propose final weight settlement</Text>
              <Text style={[styles.small, { marginVertical: 10 }]}>
                Bird stock still uses bird count. Final invoice uses agreed kg
                pricing. Buyer must acknowledge before dispatch.
              </Text>
              <Field
                label="Net live weight (kg)"
                numeric
                value={draft.settleKg}
                onChange={(v: string) => setDraft({ ...draft, settleKg: v })}
              />
              <Field
                label="Agreed price per kg (BDT)"
                numeric
                value={draft.settleRate}
                onChange={(v: string) => setDraft({ ...draft, settleRate: v })}
              />
              <Button
                secondary
                onPress={() =>
                  ask(
                    "Propose settlement",
                    "Preserve original estimate and request buyer acknowledgment.",
                    (reason) => {
                      if (!(
                        Number(draft.settleKg) > 0 &&
                        Number(draft.settleRate) > 0
                      ))
                        throw new Error("Enter positive weight and price.");
                      mutate(
                        "Settlement proposed",
                        current.name,
                        (s) => {
                          s.orders.find(
                            (x: any) => x.id === current.id,
                          ).settlement = {
                            kg: Number(draft.settleKg),
                            rate: Number(draft.settleRate),
                            original: current.total,
                            acknowledged: false,
                          };
                        },
                        reason,
                      );
                      setDetail(null);
                    },
                    user.role === "Admin",
                  )
                }
              >
                Propose settlement
              </Button>
            </Card>
          )}
        {buyer && current.settlement && !current.settlement.acknowledged && (
          <Button
            onPress={() =>
              ask(
                "Accept final invoice?",
                "Confirm the recorded weight and price with your seller.",
                () => {
                  const next = structuredClone(db),
                    o = next.orders.find((x: any) => x.id === current.id);
                  if (!o) throw new Error("Order unavailable");
                  const final = o.settlement.kg * o.settlement.rate;
                  if (final < o.paid)
                    throw new Error(
                      "Already paid amount exceeds settlement; seller must reconcile first.",
                    );
                  o.total = final;
                  o.settlement.acknowledged = true;
                  o.history.push({
                    status: "Final weight accepted",
                    date: new Date().toISOString(),
                  });
                  setDb(next);
                  setDetail(null);
                },
              )
            }
          >
            Accept final weight invoice
          </Button>
        )}
        {buyer && current.status === "Completed" && (
          <View style={[styles.wrap, { marginTop: 10 }]}>
            <Button
              secondary
              onPress={() => {
                setDetail(null);
                newForm("reviews");
                setForm((f: any) => ({
                  ...f,
                  values: { ...f.values, orderId: current.id },
                }));
              }}
            >
              Write review
            </Button>
            <Button
              secondary
              onPress={() => {
                setDetail(null);
                newForm("complaints");
                setForm((f: any) => ({
                  ...f,
                  values: { ...f.values, orderId: current.id },
                }));
              }}
            >
              Report issue
            </Button>
          </View>
        )}
      </>
    );
  }
  if (detail.kind === "user")
    return (
      <>
        <Text style={styles.h2}>{r.name}</Text>
        <Text style={[styles.body, { marginVertical: 15 }]}>
          Current role: {r.role}. Changing a role changes access but retains
          historical records.
        </Text>
        <Choices
          options={["Farmer", "Seller", "Buyer"]}
          value={draft.newRole || r.role}
          onChange={(v: string) => setDraft({ ...draft, newRole: v })}
        />
        <View style={{ marginTop: 20 }}>
          <Button
            onPress={() =>
              ask(
                "Change user role",
                `Assign ${draft.newRole || r.role} to ${r.name}.`,
                (reason) => {
                  if (
                    db.orders.some(
                      (x: any) =>
                        (x.owner === r.id || x.buyer === r.id) &&
                        !["Completed", "Cancelled", "Rejected"].includes(
                          x.status,
                        ),
                    )
                  )
                    throw new Error(
                      "Resolve active orders before changing this role.",
                    );
                  mutate(
                    "Role changed",
                    r.name,
                    (s) => {
                      s.users.find((x: any) => x.id === r.id).role =
                        draft.newRole || r.role;
                    },
                    reason,
                  );
                  setDetail(null);
                  setDraft({ ...draft, newRole: undefined });
                },
                true,
              )
            }
          >
            Save role
          </Button>
        </View>
      </>
    );
  const key = detail.key,
    m = catalog[key];
  return (
    <>
      <Text style={styles.h2}>{r.name || m.title}</Text>
      {m.fields.map(([field, label, type, ref]: any) => {
        const value =
          type === "ref" || type === "optionalRef"
            ? related(db, user, ref).find((x: any) => x.id === r[field])
                ?.name || r[field]
            : r[field];
        return (
          value !== "" &&
          value !== undefined && (
            <View key={field} style={{ marginTop: 15 }}>
              <Text style={styles.small}>{label}</Text>
              {type === "image" ? (
                <Image
                  source={{ uri: value }}
                  style={{ width: "100%", height: 170, borderRadius: 12 }}
                  resizeMode="contain"
                />
              ) : (
                <Text selectable style={[styles.body, { marginTop: 4 }]}>
                  {String(value)}
                </Text>
              )}
            </View>
          )
        );
      })}
      <View style={[styles.wrap, { marginTop: 25 }]}>
        <Button
          secondary
          onPress={() => {
            setDetail(null);
            newForm(key, r);
          }}
        >
          Edit record
        </Button>
        <Button
          secondary
          danger
          onPress={() =>
            ask(
              "Delete record?",
              "Linked and historical records cannot be deleted.",
              (reason) => {
                const next = removeRecord(db, user, key, r.id, reason);
                setDb(next);
                setDetail(null);
              },
              user.role === "Admin",
            )
          }
        >
          Delete
        </Button>
        {key === "tasks" && r.status !== "Completed" && (
          <Button
            onPress={() =>
              ask(
                "Complete task?",
                r.name,
                (reason) => {
                  mutate(
                    "Task completed",
                    r.name,
                    (s) => {
                      const task = s.tasks.find((x: any) => x.id === r.id);
                      task.status = "Completed";
                      task.completedAt = new Date().toISOString();
                      if (task.recurrence !== "None") {
                        const date = new Date(task.date + "T12:00:00Z");
                        date.setUTCDate(
                          date.getUTCDate() +
                            (task.recurrence === "Daily" ? 1 : 7),
                        );
                        s.tasks.push({
                          ...task,
                          id: uid(),
                          date: date.toISOString().slice(0, 10),
                          status: "Pending",
                          completedAt: undefined,
                        });
                      }
                    },
                    reason,
                  );
                  setDetail(null);
                },
                user.role === "Admin",
              )
            }
          >
            Complete task
          </Button>
        )}
      </View>
      {key === "feed" && (
        <View style={{ marginTop: 15 }}>
          <Button
            secondary
            onPress={() => {
              setDetail(null);
              newForm("wastage");
              setForm((f: any) => ({
                ...f,
                values: { ...f.values, feedId: r.id },
              }));
            }}
          >
            Record feed wastage
          </Button>
          <View style={{ marginTop: 10 }}>
            <Button
              secondary
              onPress={() => {
                setDetail(null);
                go("wastage");
              }}
            >
              View wastage history
            </Button>
          </View>
        </View>
      )}
      {key === "farms" && (
        <View style={{ marginTop: 15 }}>
          <Button
            secondary
            onPress={() =>
              ask(
                r.status === "Archived" ? "Restore farm" : "Archive farm",
                "Archived farms retain their sheds and history.",
                (reason) => {
                  if (
                    r.status !== "Archived" &&
                    db.batches.some(
                      (b: any) =>
                        b.status !== "Closed" &&
                        db.sheds.find((sh: any) => sh.id === b.shedId)
                          ?.farmId === r.id,
                    )
                  )
                    throw new Error(
                      "Close active farm batches before archiving.",
                    );
                  mutate(
                    "Farm status updated",
                    r.name,
                    (s) => {
                      s.farms.find((x: any) => x.id === r.id).status =
                        r.status === "Archived" ? "Active" : "Archived";
                    },
                    reason,
                  );
                  setDetail(null);
                },
                user.role === "Admin",
              )
            }
          >
            {r.status === "Archived" ? "Restore farm" : "Archive farm"}
          </Button>
        </View>
      )}
      {key === "complaints" && user.role === "Admin" && (
        <View style={{ marginTop: 20 }}>
          <Text style={styles.label}>Update complaint status</Text>
          <Choices
            options={[
              "Under Review",
              "Waiting for Information",
              "Resolved",
              "Closed",
            ]}
            value={draft.complaintStatus}
            onChange={(v: string) => setDraft({ ...draft, complaintStatus: v })}
          />
          <Button
            onPress={() =>
              ask(
                "Update complaint",
                "Record investigation or resolution details.",
                (reason) => {
                  if (!draft.complaintStatus)
                    throw new Error("Select a status.");
                  mutate(
                    "Complaint updated",
                    r.name,
                    (s) => {
                      const c = s.complaints.find((x: any) => x.id === r.id);
                      c.status = draft.complaintStatus;
                      c.resolution = reason;
                    },
                    reason,
                  );
                  setDetail(null);
                },
                true,
              )
            }
          >
            Save status
          </Button>
          {!!r.resolution && <Text style={styles.body}>{r.resolution}</Text>}
        </View>
      )}
    </>
  );
}

