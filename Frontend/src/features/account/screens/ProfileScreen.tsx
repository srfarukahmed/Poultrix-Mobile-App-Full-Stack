import { Image, Pressable, View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { api } from "../../../services/api";
import { config } from "../../../services/config";
import {
  AppearancePanel,
  Button,
  Card,
  Choices,
  Field,
  Icon,
  Pill,
} from "../../../shared/ui";
export function ProfileScreen({
  db,
  draft,
  lang,
  notify,
  pageTitle,
  pendingRequest,
  pickPhoto,
  setApiError,
  setDb,
  setDraft,
  setLang,
  setPending,
  setSearch,
  setToast,
  setUserId,
  signOut,
  styles,
  user,
}: Pick<
  WorkspaceController,
  | "db"
  | "draft"
  | "lang"
  | "notify"
  | "pageTitle"
  | "pendingRequest"
  | "pickPhoto"
  | "setApiError"
  | "setDb"
  | "setDraft"
  | "setLang"
  | "setPending"
  | "setSearch"
  | "setToast"
  | "setUserId"
  | "signOut"
  | "styles"
  | "user"
>) {
  const vals = draft.profile || user;
  const update = () => {
    if (!vals.name?.trim() || !/^\S+@\S+\.\S+$/.test(vals.email)) {
      notify("Enter a name and valid email.");
      return;
    }
    if (
      db.users.some(
        (x: any) =>
          x.id !== user.id &&
          x.email.toLowerCase() === vals.email.toLowerCase(),
      )
    ) {
      notify("Email already in use.");
      return;
    }
    setDb({
      ...db,
      users: db.users.map((x: any) =>
        x.id === user.id
          ? {
              ...x,
              name: vals.name,
              email: vals.email.toLowerCase(),
              phone: vals.phone,
              address: vals.address,
              business: vals.business,
              photo: vals.photo,
            }
          : x,
      ),
    });
    setDraft({ ...draft, profile: undefined });
    notify("Profile updated");
  };
  return (
    <>
      {pageTitle(
        "Profile",
        "",
        <Button small danger secondary icon="log-out-outline" onPress={signOut}>
          Sign out
        </Button>,
      )}
      <Card>
        <View style={[styles.row, { marginBottom: 20 }]}>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              pickPhoto((v: string) =>
                setDraft({ ...draft, profile: { ...vals, photo: v } }),
              )
            }
            style={[styles.avatar, { width: 70, height: 70, borderRadius: 24 }]}
          >
            {vals.photo ? (
              <Image
                source={{ uri: vals.photo }}
                style={{ width: 70, height: 70, borderRadius: 24 }}
              />
            ) : (
              <Icon name="camera-outline" size={30} />
            )}
          </Pressable>
          <View>
            <Text style={styles.h3}>{user.name}</Text>
            <Text style={styles.muted}>{user.role} account</Text>
            <Pill>
              {user.verification === "Verified"
                ? "Business identity reviewed"
                : "Identity review pending"}
            </Pill>
          </View>
        </View>
        {[
          ["name", "Full name"],
          ["email", "Email address"],
          ["phone", "Phone number"],
          ["address", "Address / default delivery address"],
          ["business", "Business / farm introduction"],
        ].map(([k, l]) => (
          <Field
            key={k}
            label={l}
            value={vals[k]}
            onChange={(v: string) =>
              setDraft({ ...draft, profile: { ...vals, [k]: v } })
            }
            multiline={k === "address" || k === "business"}
          />
        ))}
        <Button onPress={update}>Save profile</Button>
      </Card>
      <Card>
        <Text style={[styles.h3, { marginBottom: 20 }]}>
          {config.mode === "api"
            ? "Change password"
            : "Change local demo password"}
        </Text>
        <Field
          label="Current password"
          secure
          value={draft.currentPassword}
          onChange={(v: string) => setDraft({ ...draft, currentPassword: v })}
        />
        <Field
          label="New password"
          secure
          value={draft.newPassword}
          onChange={(v: string) => setDraft({ ...draft, newPassword: v })}
        />
        <Button
          secondary
          onPress={() => {
            if (config.mode === "api") {
              setPending(true);
              api
                .changePassword(draft.currentPassword, draft.newPassword)
                .then(() => {
                  setDraft({ ...draft, currentPassword: "", newPassword: "" });
                  setToast("Changes saved");
                  signOut();
                })
                .catch((error) => setApiError(error.message))
                .finally(() => {
                  pendingRequest.current = false;
                  setPending(false);
                });
              return;
            }
            if (
              draft.currentPassword !== user.password ||
              !draft.newPassword ||
              draft.newPassword.length < 8
            ) {
              notify(
                "Check current password; new password needs 8 characters.",
              );
              return;
            }
            setDb({
              ...db,
              users: db.users.map((x: any) =>
                x.id === user.id ? { ...x, password: draft.newPassword } : x,
              ),
            });
            setDraft({ ...draft, currentPassword: "", newPassword: "" });
            notify("Demo password changed");
          }}
        >
          Update password
        </Button>
      </Card>
      <AppearancePanel />
      <Card>
        <Text style={styles.h3}>Display language</Text>
        <Text style={[styles.muted, { marginVertical: 10 }]}>
          Choose one language for the entire interface.
        </Text>
        <Choices
          options={[
            { value: "en", label: "English" },
            { value: "bn", label: "Bangla" },
          ]}
          value={lang}
          onChange={setLang}
        />
      </Card>
      <Button danger secondary onPress={signOut}>
        Sign out
      </Button>
    </>
  );
}
