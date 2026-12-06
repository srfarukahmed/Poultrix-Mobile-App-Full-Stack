import { AppImage as Image } from "../shared/media/AppImage";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  modules as catalog,
  initialState,
  normalizeFeedUnits,
  related,
  saveRecord,
  clone as structuredClone,
  summary,
  today,
  uid,
  visible,
} from "../domain";
import { type SessionResponse, type Workspace } from "../domain/types";
import { MoreScreen } from "../features/account/screens/MoreScreen";
import { NotificationsScreen } from "../features/account/screens/NotificationsScreen";
import { ProfileScreen } from "../features/account/screens/ProfileScreen";
import { SettingsScreen } from "../features/account/screens/SettingsScreen";
import { ReviewsScreen } from "../features/admin/screens/ReviewsScreen";
import { UsersScreen } from "../features/admin/screens/UsersScreen";
import { PublicNavigator } from "../features/auth/navigation/PublicNavigator";
import type { AuthDraft, AuthRoute } from "../features/auth/types";
import { DashboardScreen } from "../features/dashboard/screens/DashboardScreen";
import { BatchCard } from "../features/farm/components/BatchCard";
import { FarmHubScreen } from "../features/farm/screens/FarmHubScreen";
import { RecordListScreen } from "../features/farm/screens/RecordListScreen";
import { ReportsScreen } from "../features/farm/screens/ReportsScreen";
import { formatRecordSummary } from "../features/farm/utils/recordSummary";
import { OrderRows } from "../features/marketplace/components/OrderRows";
import { ProductCard } from "../features/marketplace/components/ProductCard";
import { CartScreen } from "../features/marketplace/screens/CartScreen";
import { MarketPricesScreen } from "../features/marketplace/screens/MarketPricesScreen";
import { OrderListScreen } from "../features/marketplace/screens/OrderListScreen";
import { ProductListScreen } from "../features/marketplace/screens/ProductListScreen";
import { RecordDetails } from "../features/records/components/RecordDetails";
import { api, changesBetween, request } from "../services/api";
import { config } from "../services/config";
import { exportPdf } from "../services/pdf";
import { prepareImageUpload } from "../services/imageUpload";
import { collectionSection, type PdfSection } from "../services/pdfDocument";
import ChickenLogo from "../shared/branding/ChickenLogo";
import {
  Button,
  Card,
  Choices,
  Empty,
  Field,
  Icon,
  ThemeToggle,
  useVisuals,
} from "../shared/ui";
import {
  farmModules as farmKeys,
  roleNavigation as nav,
} from "./navigation/routes";
import { Text, useLocale } from "./providers/LocaleProvider";
import type { Row, WorkspaceController } from "./WorkspaceController";
const KEY = "poultrix.frontend.v1";
export default function WorkspaceApp() {
  const [authForm, setAuthForm] = useState<AuthDraft>({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "Farmer",
  });
  const { language: lang, setLanguage: setLang, t } = useLocale();
  const [pending, setPending] = useState(false),
    [apiError, setApiError] = useState("");
  const pendingRequest = useRef(false);
  function setDb(
    next: Workspace,
    complete?: (saved: boolean, error?: string) => void,
  ) {
    if (config.mode === "demo") {
      setDbState(next);
      complete?.(true);
      return;
    }
    if (pendingRequest.current || !db) {
      complete?.(false, "Wait for the current change to finish.");
      return;
    }
    const changes = changesBetween(db, next);
    if (!changes.length) {
      complete?.(true);
      return;
    }
    pendingRequest.current = true;
    setPending(true);
    setApiError("");
    api
      .mutate({
        revision: db.revision || "",
        requestId: uid(),
        changes,
        action: next.audit[0]?.name,
        reason: next.audit[0]?.description,
      })
      .then((server) => {
        setDbState(server);
        setToast("Changes saved");
        pendingRequest.current = false;
        complete?.(true);
      })
      .catch(async (error) => {
        if (error.code === "SESSION_CHANGED") return;
        setApiError(error.message);
        complete?.(false, error.message);
        if (error.status === 401) {
          setAuthError(error.message);
          setUserId(null);
          void api.logout().catch(() => {});
        }
        if (error.status === 409) {
          try {
            setDbState(await api.workspace());
          } catch {}
        }
      })
      .finally(() => {
        pendingRequest.current = false;
        setPending(false);
      });
  }
  async function apiSession(
    operation: Promise<SessionResponse>,
    rethrow = false,
  ) {
    setPending(true);
    setAuthError("");
    try {
      const session = await operation;
      setDbState(session.workspace);
      setUserId(session.user.id);
      go("Dashboard");
      navigationHistory.current = [];
      navigationFuture.current = [];
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : "Unable to reach the server. Check your connection and try again.",
      );
      if (rethrow) throw error;
    } finally {
      setPending(false);
    }
  }

  const { C, styles } = useVisuals();
  const [db, setDbState] = useState<any>(null),
    [userId, setUserId] = useState<string | null>(null),
    [screen, setScreen] = useState("Dashboard"),
    [toast, setToast] = useState(""),
    [form, setForm] = useState<any>(null),
    [detail, setDetail] = useState<any>(null),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("All"),
    [modalError, setModalError] = useState(""),
    [confirm, setConfirm] = useState<any>(null),
    [storageError, setStorageError] = useState("");
  const [authMode, setAuthMode] = useState<AuthRoute>("landing"),
    [draft, setDraft] = useState<Record<string, any>>({}),
    [authError, setAuthError] = useState("");
  const { width } = useWindowDimensions();
  const pendingFilter = useRef<string | null>(null);
  const pendingSearch = useRef<string | null>(null);
  const navigationHistory = useRef<
    { screen: string; filter: string; search: string }[]
  >([]);
  const navigationFuture = useRef<
    { screen: string; filter: string; search: string }[]
  >([]);
  const publicHistory = useRef<AuthRoute[]>([]);
  function navigateAuth(next: AuthRoute) {
    if (next !== authMode) {
      publicHistory.current.push(authMode);
      setAuthMode(next);
    }
  }
  function authBack() {
    setAuthMode(publicHistory.current.pop() || "landing");
    setAuthError("");
  }
  function back() {
    const previous = navigationHistory.current.pop();
    if (!previous) return false;
    navigationFuture.current.push({ screen, filter, search });
    pendingFilter.current = previous.filter;
    pendingSearch.current = previous.search;
    setScreen(previous.screen);
    setFilter(previous.filter);
    setSearch(previous.search);
    setDetail(null);
    return true;
  }
  function forward() {
    const next = navigationFuture.current.pop();
    if (!next) return;
    navigationHistory.current.push({ screen, filter, search });
    pendingFilter.current = next.filter;
    pendingSearch.current = next.search;
    setScreen(next.screen);
    setFilter(next.filter);
    setSearch(next.search);
    setDetail(null);
  }

  const browserIndex = useRef(0);
  const pdfBusy = useRef(false);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    window.history.replaceState({ poultrix: true, index: 0 }, "");
  }, []);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const pop = (event: PopStateEvent) => {
      const index = event.state?.poultrix ? event.state.index : 0;
      if (user) {
        if (index < browserIndex.current) back();
        else if (index > browserIndex.current) forward();
      }
      browserIndex.current = index;
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [screen, filter, search, userId]);
  const wide = width >= 1000;
  const user = db?.users.find((u: any) => u.id === userId);
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!user && authMode !== "landing") {
        authBack();
        setAuthError("");
        return true;
      }
      if (user) return back();
      return false;
    });
    return () => listener.remove();
  }, [user?.id, authMode, screen, filter, search]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(Promise.resolve());
  const tr = t;
  useEffect(() => {
    if (config.mode === "api") {
      const empty = initialState();
      for (const key of Object.keys(empty))
        if (Array.isArray(empty[key])) empty[key] = [];
      setDbState(empty);
      api
        .restore()
        .then((session) => {
          if (session) {
            setDbState(session.workspace);
            setUserId(session.user.id);
          }
        })
        .catch((error) => setApiError(error.message));
      return;
    }
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) {
          setDbState(initialState());
          return;
        }
        const parsed = JSON.parse(raw);
        if (parsed.version !== 1 || !Array.isArray(parsed.users))
          throw new Error("Invalid local data");
        setDbState(
          normalizeFeedUnits({
            ...parsed,
            users: parsed.users.map((person: any) => {
              const sample = initialState().users.find(
                (u) => u.id === person.id,
              );
              return sample && person.email.endsWith("@poultrix.demo")
                ? { ...person, name: sample.name, email: sample.email }
                : person;
            }),
            movements: parsed.movements || [],
            wastage: parsed.wastage || [],
            categories: parsed.categories || initialState().categories,
          }),
        );
      })
      .catch(() =>
        setStorageError(
          "Local data could not be loaded. Export or clear browser storage before resetting.",
        ),
      );
  }, []);
  useEffect(() => {
    if (!db || config.mode === "api") return;
    saving.current = saving.current
      .then(() => AsyncStorage.setItem(KEY, JSON.stringify(db)))
      .catch(() => {
        setStorageError(
          "Changes could not be saved. Storage may be full. Export your records before closing.",
        );
      });
  }, [db]);
  useEffect(() => {
    setSearch(pendingSearch.current || "");
    pendingSearch.current = null;
    setFilter(pendingFilter.current || "All");
    pendingFilter.current = null;
    setDetail(null);
  }, [screen, userId]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const notify = (message: string) => {
    setToast(
      config.mode === "api" && pendingRequest.current
        ? "Submitting changes"
        : message,
    );
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 4000);
  };
  const act = (fn: () => any, success = "Saved successfully") => {
    if (config.mode === "api" && pendingRequest.current) {
      notify("Wait for the current change to finish.");
      return false;
    }
    try {
      const next = fn();
      if (next) setDb(next);
      if (success) notify(success);
      return true;
    } catch (e: any) {
      notify(e.message);
      return false;
    }
  };
  const go = (next: string, nextFilter = "All") => {
    if (next !== screen || nextFilter !== filter) {
      navigationHistory.current.push({ screen, filter, search });
      navigationFuture.current = [];
      if (Platform.OS === "web" && user) {
        browserIndex.current++;
        window.history.pushState(
          { poultrix: true, index: browserIndex.current },
          "",
        );
      }
    }
    setSearch("");
    pendingSearch.current = null;
    pendingFilter.current = nextFilter;
    setFilter(nextFilter);
    setScreen(next);
    setDetail(null);
  };
  const own = (key: string) => visible(db, user, key);
  const newForm = (key: string, row?: any) => {
    const values: Row = { ...row };
    if (!row)
      for (const [k, , type, opts] of catalog[key].fields) {
        values[k] =
          type === "date"
            ? today()
            : type === "select"
              ? (opts || "").split("|")[0]
              : type === "number"
                ? "0"
                : "";
      }
    setModalError("");
    setForm({ key, id: row?.id, values });
  };
  const saveForm = () => {
    try {
      let next = saveRecord(db, user, form.key, form.values, form.id);
      setDb(next, (saved, error) => {
        if (saved) {
          setForm(null);
          setDetail(null);
          notify("Record saved");
        } else
          setModalError(
            error || "Record could not be saved. Please try again.",
          );
      });
    } catch (e: any) {
      setModalError(e.message);
    }
  };
  const mutate = (
    action: string,
    description: string,
    fn: (copy: any) => void,
    reason = "",
  ) => {
    if (user.role === "Admin" && !reason.trim())
      throw new Error("Enter an administrative reason.");
    const next = structuredClone(db);
    fn(next);
    next.audit.unshift({
      id: uid(),
      owner: user.id,
      name: action,
      description: `${description}${reason ? " • " + reason : ""}`,
      date: new Date().toISOString(),
    });
    setDb(next);
    notify(action);
  };
  const ask = (
    title: string,
    description: string,
    fn: (reason: string) => void,
    reason = false,
  ) => setConfirm({ title, description, fn, reason, value: "", error: "" });
  const pickPhoto = async (onChange: (v: string) => void) => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        notify("Photo access is required to choose an image.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.55,
        base64: true,
      });
      if (!result.canceled) {
        const a = result.assets[0];
        if (config.mode === "api") {
          const payload = await prepareImageUpload(a);
          const uploaded = await request<{ url: string }>(
            "/media",
            "POST",
            payload,
          );
          if (!/^https?:\/\//.test(uploaded?.url || ""))
            throw new Error("Invalid server response.");
          onChange(uploaded.url);
          return;
        }
        onChange(
          a.base64
            ? `data:${a.mimeType || "image/jpeg"};base64,${a.base64}`
            : a.uri,
        );
      }
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Image selection is unavailable on this device.",
      );
    }
  };
  const exportText = async (name: string, text: string, mime = "text/csv") => {
    try {
      if (Platform.OS === "web") {
        const a = document.createElement("a");
        const url = URL.createObjectURL(new Blob([text], { type: mime }));
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const file = new FileSystem.File(FileSystem.Paths.cache, name);
        file.write(text);
        if (await Sharing.isAvailableAsync())
          await Sharing.shareAsync(file.uri, { mimeType: mime });
        else notify("Sharing is unavailable on this device.");
      }
    } catch (e: any) {
      notify("Export failed: " + e.message);
    }
  };
  const exportPdfDocument = async (
    title: string,
    sections: PdfSection[],
    subtitle?: string,
  ) => {
    if (pdfBusy.current) return;
    pdfBusy.current = true;
    if (timer.current) clearTimeout(timer.current);
    try {
      setToast("Generating PDF…");
      const result = await exportPdf({
        title,
        sections,
        subtitle,
        language: lang,
      });
      setToast(
        result === "saved"
          ? "PDF saved"
          : result === "shared"
            ? "Save the PDF from the share menu."
            : "PDF save cancelled",
      );
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Export failed");
    } finally {
      pdfBusy.current = false;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(""), 6000);
    }
  };
  const exportData = async (key?: string) => {
    const keys = key
      ? [key]
      : Object.keys(db).filter(
          (k) =>
            Array.isArray(db[k]) &&
            (!["audit", "users"].includes(k) || user.role === "Admin") &&
            (!catalog[k] ||
              user.role === "Admin" ||
              catalog[k].roles.includes(user.role)),
        );
    const sections = keys
      .filter((k) => Array.isArray(db[k]))
      .map((k) =>
        collectionSection(
          k,
          k === "orders"
            ? db.orders.filter(
                (r: any) =>
                  user.role === "Admin" ||
                  r.owner === user.id ||
                  r.buyer === user.id,
              )
            : visible(db, user, k),
          db,
        ),
      );
    if (!key && user.role !== "Admin")
      sections.unshift({
        title: "Profile",
        columns: ["Full name", "Email address", "Role"],
        rows: [[user.name, user.email, user.role]],
      });
    await exportPdfDocument(
      key ? catalog[key]?.title || key : "My data",
      sections,
      user.name,
    );
  };
  const reset = () =>
    ask(
      "Reset demonstration data?",
      "This removes all locally created records and restores the sample workspace.",
      () => {
        setUserId(null);
        if (config.mode === "api") void api.logout().catch(() => {});
        setDb(initialState());
        go("Dashboard");
        notify("Demo workspace reset");
      },
    );

  if (storageError && !db)
    return (
      <SafeAreaView style={styles.loading}>
        <Icon name="warning-outline" size={40} />
        <Text style={styles.h3}>Unable to open local workspace</Text>
        <Text style={styles.muted}>{storageError}</Text>
        <Button
          onPress={() => {
            setDb(initialState());
            setStorageError("");
          }}
        >
          Reset local demo
        </Button>
      </SafeAreaView>
    );
  if (!db)
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator color={C.green} />
        <Text style={styles.muted}>Preparing your workspace…</Text>
      </SafeAreaView>
    );

  function signIn(id?: string) {
    if (config.mode === "api") {
      void apiSession(
        api.login({
          email: authForm.email.trim(),
          password: authForm.password,
        }),
      );
      return;
    }
    const selected = id
      ? db.users.find((x: any) => x.id === id)
      : db.users.find(
          (x: any) =>
            x.email.toLowerCase() === authForm.email.trim().toLowerCase() &&
            x.password === authForm.password,
        );
    if (!selected) {
      setAuthError("Incorrect demo email or password.");
      return;
    }
    if (selected.status === "Suspended") {
      setAuthError(
        "This account is suspended. Contact the platform administrator.",
      );
      return;
    }
    setUserId(selected.id);
    setAuthError("");
    go("Dashboard");
    navigationHistory.current = [];
    navigationFuture.current = [];
  }
  function register() {
    if (authForm.password !== authForm.confirmPassword) {
      setAuthError("Passwords do not match.");
      return;
    }
    if (config.mode === "api") {
      void apiSession(
        api.register({
          email: authForm.email.trim(),
          password: authForm.password,
          name: authForm.name,
          role: authForm.role,
        }),
      );
      return;
    }
    if (!authForm.name.trim() || !/^\S+@\S+\.\S+$/.test(authForm.email)) {
      setAuthError("Enter your name and a valid email address.");
      return;
    }
    if (authForm.password.length < 8) {
      setAuthError("Use a password with at least 8 characters.");
      return;
    }
    if (
      db.users.some(
        (x: any) =>
          x.email.toLowerCase() === authForm.email.toLowerCase().trim(),
      )
    ) {
      setAuthError("This email is already registered.");
      return;
    }
    const id = uid();
    setDb({
      ...db,
      users: [
        ...db.users,
        {
          id,
          name: authForm.name.trim(),
          email: authForm.email.toLowerCase().trim(),
          password: authForm.password,
          role: authForm.role,
          status: "Active",
          verification: "Pending",
          address: "",
          phone: "",
        },
      ],
    });
    setUserId(id);
    go("Dashboard");
    navigationHistory.current = [];
    navigationFuture.current = [];
    notify("Local demo account created");
  }
  if (!user)
    return (
      <PublicNavigator
        onGoogle={(proof, register) =>
          apiSession(
            api.google({
              ...proof,
              ...(register ? { role: authForm.role } : {}),
            }),
            true,
          )
        }
        onGoogleError={setAuthError}
        route={authMode}
        setRoute={navigateAuth}
        onBack={authBack}
        form={authForm}
        setForm={setAuthForm}
        error={authError}
        clearError={() => setAuthError("")}
        busy={pending}
        demo={config.mode === "demo"}
        onLogin={() => signIn()}
        onRegister={register}
        onDemo={signIn}
        onRecover={async () => {
          if (config.mode === "demo") {
            setAuthError("Recovery is available when connected to a server.");
            return;
          }
          setPending(true);
          try {
            await api.recover(authForm.email);
            setAuthError(
              "If the account exists, recovery instructions will be sent.",
            );
          } catch (error) {
            setAuthError(
              error instanceof Error
                ? error.message
                : "Unable to reach the server. Check your connection and try again.",
            );
          } finally {
            setPending(false);
          }
        }}
      />
    );

  const title = catalog[screen]?.title || screen;
  const stats = summary(db, user);
  const dashboardLinks: Row = {
    "Live birds": "batches",
    "Active batches": "batches",
    "Recorded costs": "finance",
    "Active batch costs": "finance",
    "Active batch revenue": "Reports",
    "Active batch mortality": "logs",
    "Active profit / loss": "Reports",
    "Estimated margin": "Reports",
    "Active products": "products",
    "Pending review": "products",
    "New orders": "Orders",
    "Delivered sales": "Orders",
    "Active orders": "Orders",
    "Completed purchases": "Orders",
    "Saved products": "Marketplace",
    "Total ordered": "Orders",
    "Platform users": "Users",
    "Pending listings": "Reviews",
    "Open complaints": "complaints",
    "Total orders": "Orders",
  };
  const pageTitle = (heading: string, sub: string, action?: any) => (
    <View
      style={[
        styles.pageTitle,
        (wide || heading === "Profile") && {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.eyebrow}>{user.role.toUpperCase()} WORKSPACE</Text>
        <Text style={styles.h1}>{tr(heading)}</Text>
        {sub ? (
          <Text style={[styles.muted, { marginTop: 7 }]}>{sub}</Text>
        ) : null}
      </View>
      {action}
    </View>
  );
  const stat = (label: string, value: any, icon: string, tone = false) => (
    <Card
      onPress={
        dashboardLinks[label]
          ? () =>
              go(
                dashboardLinks[label],
                label === "Saved products" ? "Saved" : "All",
              )
          : undefined
      }
      accessibilityLabel={
        dashboardLinks[label] ? `Open ${label.toLowerCase()}` : undefined
      }
      style={[
        styles.stat,
        tone && { backgroundColor: C.green, borderColor: C.green },
      ]}
      key={label}
    >
      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <Text
          style={[
            styles.muted,
            tone && { color: C.onPrimary },
            { fontSize: 12 },
          ]}
        >
          {label}
        </Text>
        <Icon name={icon} color={tone ? C.onPrimary : C.green} size={19} />
      </View>
      <Text
        style={{
          fontSize:
            t(String(value)).length > 10
              ? 19
              : t(String(value)).length > 8
                ? 22
                : 28,
          fontWeight: "700",
          color: tone ? C.onPrimary : C.ink,
          marginTop: 18,
        }}
      >
        {value}
      </Text>
      {dashboardLinks[label] && (
        <Text
          style={[
            styles.small,
            {
              color: tone ? C.onPrimary : C.green,
              marginTop: 10,
              fontWeight: "600",
            },
          ]}
        >
          View details →
        </Text>
      )}
    </Card>
  );
  const sectionHead = (name: string, action?: string, target?: string) => (
    <View
      style={[
        styles.row,
        { justifyContent: "space-between", marginTop: 8, marginBottom: 14 },
      ]}
    >
      {target ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${name.toLowerCase()}`}
          onPress={() => go(target)}
        >
          <Text style={styles.h3}>{name}</Text>
        </Pressable>
      ) : (
        <Text style={styles.h3}>{name}</Text>
      )}
      {action && (
        <Pressable accessibilityRole="button" onPress={() => go(target!)}>
          <Text style={styles.link}>{action} →</Text>
        </Pressable>
      )}
    </View>
  );
  function productCard(p: any) {
    return <ProductCard key={p.id} {...screenProps} row={p} />;
  }
  function batchCard(b: any) {
    return <BatchCard key={b.id} {...screenProps} row={b} />;
  }
  function dashboard() {
    return <DashboardScreen {...screenProps} />;
  }

  function moduleHub(admin = false) {
    return <FarmHubScreen {...screenProps} admin={admin} />;
  }
  function rowSummary(key: string, r: any) {
    return formatRecordSummary({ ...screenProps, collection: key, row: r });
  }
  function records(key: string) {
    return <RecordListScreen {...screenProps} collection={key} />;
  }

  function products(market = false) {
    return <ProductListScreen {...screenProps} market={market} />;
  }
  function orderRows(rows: any[]) {
    return <OrderRows {...screenProps} rows={rows} />;
  }
  function orders() {
    return <OrderListScreen {...screenProps} />;
  }
  function cart() {
    return <CartScreen {...screenProps} />;
  }
  function prices() {
    return <MarketPricesScreen {...screenProps} />;
  }

  function reports() {
    return <ReportsScreen {...screenProps} />;
  }

  function profile() {
    return <ProfileScreen {...screenProps} />;
  }
  function users() {
    return <UsersScreen {...screenProps} />;
  }
  function adminReviews() {
    return <ReviewsScreen {...screenProps} />;
  }
  function more() {
    return <MoreScreen {...screenProps} />;
  }
  function settings() {
    return <SettingsScreen {...screenProps} />;
  }
  function notifications() {
    return <NotificationsScreen {...screenProps} />;
  }

  function signOut() {
    setUserId(null);
    if (config.mode === "api") void api.logout().catch(() => {});
    setDraft({});
    setAuthForm({
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      role: "Farmer",
    });
    setAuthMode("landing");
    publicHistory.current = [];
    navigationHistory.current = [];
    navigationFuture.current = [];
    setSearch("");
    setForm(null);
    setDetail(null);
    go("Dashboard");
    navigationHistory.current = [];
    navigationFuture.current = [];
  }
  const screenProps: WorkspaceController = {
    refreshWorkspace: async () => {
      if (config.mode === "api") setDbState(await api.workspace());
    },
    C,
    act,
    ask,
    batchCard,
    db,
    detail,
    draft,
    exportText,
    exportPdfDocument,
    exportData,
    farmKeys,
    filter,
    go,
    lang,
    mutate,
    newForm,
    notify,
    orderRows,
    own,
    pageTitle,
    pendingRequest,
    pickPhoto,
    productCard,
    reset,
    rowSummary,
    search,
    sectionHead,
    setApiError,
    setDb,
    setDbState,
    setDetail,
    setDraft,
    setFilter,
    setForm,
    setLang,
    setPending,
    setSearch,
    setToast,
    setUserId,
    signOut,
    stat,
    stats,
    styles,
    t,
    tr,
    user,
    wide,
  };
  function content() {
    if (user.status === "Suspended")
      return (
        <Empty
          title="Account suspended"
          text="Contact the administrator to restore access."
        />
      );
    switch (screen) {
      case "Dashboard":
        return dashboard();
      case "My farm":
        return user.role === "Farmer" ? (
          moduleHub()
        ) : (
          <Empty title="Farmer access only" />
        );
      case "Management":
        return user.role === "Admin" ? (
          moduleHub(true)
        ) : (
          <Empty title="Admin access only" />
        );
      case "Sell":
      case "Products":
        return ["Farmer", "Seller", "Admin"].includes(user.role) ? (
          products()
        ) : (
          <Empty title="Selling is restricted" />
        );
      case "Marketplace":
        return user.role === "Buyer" ? (
          products(true)
        ) : (
          <Empty title="Buyer access only" />
        );
      case "Orders":
        return orders();
      case "Cart":
        return cart();
      case "prices":
      case "Market prices":
        return prices();
      case "Reports":
        return reports();
      case "Profile":
        return profile();
      case "Users":
        return user.role === "Admin" ? (
          users()
        ) : (
          <Empty title="Admin access only" />
        );
      case "Reviews":
        return user.role === "Admin" ? (
          adminReviews()
        ) : (
          <Empty title="Admin access only" />
        );
      case "Settings":
        return settings();
      case "More":
        return more();
      case "Notifications":
        return notifications();
      default:
        return catalog[screen] ? records(screen) : <Empty />;
    }
  }
  const activeNav = nav[user.role].some(([n]: any) => n === screen)
    ? screen
    : farmKeys.includes(screen)
      ? user.role === "Admin"
        ? "Management"
        : "My farm"
      : screen === "prices"
        ? "Market prices"
        : "More";

  function detailContent() {
    return <RecordDetails {...screenProps} />;
  }

  return (
    <SafeAreaView
      testID="poultrix-workspace"
      style={{ flex: 1, backgroundColor: C.cream }}
      edges={["top", "left", "right"]}
    >
      <View style={{ flex: 1, flexDirection: "row" }}>
        {wide && (
          <View testID="primary-navigation" style={styles.sidebar}>
            <View style={[styles.row, { marginBottom: 34 }]}>
              <View style={[styles.logo, { backgroundColor: C.green }]}>
                <ChickenLogo size={34} />
              </View>
              <Text style={styles.brand}>Poultrix</Text>
            </View>
            <Text style={[styles.eyebrow, { marginBottom: 15 }]}>
              WORKSPACE
            </Text>
            {nav[user.role].map(([n, ic]: any) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(n)}
                key={n}
                onPress={() => go(n)}
                style={[
                  styles.sideItem,
                  activeNav === n && { backgroundColor: C.mint },
                ]}
              >
                <Icon name={ic} color={activeNav === n ? C.green : C.muted} />
                <Text
                  style={{
                    color: activeNav === n ? C.green : C.muted,
                    fontWeight: activeNav === n ? "700" : "500",
                  }}
                >
                  {tr(n)}
                </Text>
              </Pressable>
            ))}
            <View style={{ marginTop: "auto", paddingTop: 25, gap: 16 }}>
              <View style={styles.sideNote}>
                <Icon name="leaf-outline" />
                <Text
                  style={[styles.body, { fontWeight: "600", marginTop: 8 }]}
                >
                  Small records.{"\n"}Better decisions.
                </Text>
                <Text style={[styles.small, { marginTop: 7 }]}>
                  Your poultry business, connected.
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => go("Profile")}
                style={styles.row}
              >
                <View style={styles.avatar}>
                  {user.photo ? (
                    <Image
                      source={{ uri: user.photo }}
                      style={{ width: 40, height: 40, borderRadius: 14 }}
                    />
                  ) : (
                    <Text style={{ fontWeight: "800", color: C.green }}>
                      {t(user.name).charAt(0)}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{ fontSize: 12, fontWeight: "700", color: C.ink }}
                  >
                    {user.name}
                  </Text>
                  <Text style={styles.small}>{user.role}</Text>
                </View>
                <Icon name="chevron-forward" size={16} />
              </Pressable>
            </View>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <View style={styles.topbar}>
            {!wide ? (
              <View style={styles.row}>
                <View
                  style={[
                    styles.logo,
                    {
                      width: 32,
                      height: 32,
                      backgroundColor: C.green,
                      borderRadius: 10,
                    },
                  ]}
                >
                  <ChickenLogo size={28} />
                </View>
                <Text style={[styles.brand, { fontSize: 22 }]}>Poultrix</Text>
              </View>
            ) : (
              <Text style={styles.muted}>
                Workspace <Text style={{ color: C.line }}> / </Text>
                <Text style={{ color: C.ink }}>{tr(title)}</Text>
              </Text>
            )}
            <View style={[styles.row, { gap: wide ? 12 : 6 }]}>
              <ThemeToggle />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Change navigation language")}
                onPress={() => setLang(lang === "en" ? "bn" : "en")}
              >
                <Text style={styles.link}>
                  {lang === "en" ? "EN" : "বাংলা"}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Notifications")}
                onPress={() => go("Notifications")}
                style={styles.headerIcon}
              >
                <Icon name="notifications-outline" color={C.ink} />
                {user.notifications !== false &&
                  db.notifications.some(
                    (x: any) => x.owner === user.id && !x.read,
                  ) && <View style={styles.dot} />}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Open profile")}
                onPress={() => go("Profile")}
                style={styles.avatar}
              >
                <Text style={{ fontWeight: "700", color: C.green }}>
                  {t(user.name).charAt(0)}
                </Text>
              </Pressable>
            </View>
          </View>
          {!!apiError && (
            <View style={styles.notice}>
              <Text accessibilityRole="alert" style={styles.error}>
                {apiError}
              </Text>
            </View>
          )}
          {!!storageError && (
            <View style={styles.notice}>
              <Text style={styles.error}>{storageError}</Text>
            </View>
          )}
          <View
            pointerEvents="none"
            accessible={false}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                position: "absolute",
                top: 90,
                right: -95,
                width: 240,
                height: 240,
                borderRadius: 150,
                backgroundColor: C.mint,
                opacity: 0.45,
              }}
            />
            <View
              pointerEvents="none"
              accessible={false}
              style={{
                position: "absolute",
                bottom: 110,
                left: -100,
                width: 210,
                height: 210,
                borderRadius: 120,
                backgroundColor: C.mint,
                opacity: 0.24,
              }}
            />
          </View>
          <ScrollView
            key={screen + "-" + user.id}
            contentContainerStyle={[styles.page, wide && { padding: 32 }]}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={{ width: "100%", maxWidth: 1160, alignSelf: "center" }}
            >
              {content()}
            </View>
          </ScrollView>
          {!wide && (
            <SafeAreaView edges={["bottom"]} style={styles.bottomWrap}>
              <View testID="bottom-navigation" style={styles.bottomNav}>
                {nav[user.role].map(([n, ic]: any) => (
                  <Pressable
                    accessibilityRole="button"

                    accessibilityLabel={t(n)}
                    key={n}
                    onPress={() => go(n)}
                    style={styles.bottomItem}
                  >
                    <View
                      style={[
                        styles.navIcon,
                        activeNav === n && { backgroundColor: C.mint },
                      ]}
                    >
                      <Icon
                        name={ic}
                        size={22}
                        color={activeNav === n ? C.green : C.muted}
                      />
                    </View>
                    <Text
                      numberOfLines={2}
                      style={{
                        fontSize: 9,
                        lineHeight: 12,
                        minHeight: 24,
                        maxWidth: 60,
                        textAlign: "center",
                        color: activeNav === n ? C.green : C.muted,
                        fontWeight: activeNav === n ? "700" : "500",
                      }}
                    >
                      {tr(n)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </SafeAreaView>
          )}
        </View>
      </View>
      {!!toast && (
        <View accessibilityRole="alert" style={styles.toast}>
          <Icon
            name="information-circle-outline"
            color={C.heroText}
            size={18}
          />
          <Text style={{ color: C.heroText, flexShrink: 1, fontSize: 13 }}>
            {toast}
          </Text>
        </View>
      )}
      <Modal
        visible={!!form}
        transparent
        animationType="fade"
        onRequestClose={() => setForm(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.overlay}
        >
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.eyebrow}>
                  {form?.id ? "UPDATE RECORD" : "NEW RECORD"}
                </Text>
                <Text style={styles.h2}>{form && catalog[form.key].title}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Close form")}
                onPress={() => setForm(null)}
                style={styles.headerIcon}
              >
                <Icon name="close" color={C.ink} />
              </Pressable>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 24 }}
            >
              {form &&
                catalog[form.key].fields.map(
                  ([key, label, type, opts]: any) => {
                    const v = form.values[key],
                      change = (value: any) => {
                        setModalError("");
                        setForm({
                          ...form,
                          values: { ...form.values, [key]: value },
                        });
                      };
                    if (type === "select")
                      return (
                        <View key={key} style={{ marginBottom: 19 }}>
                          <Text style={[styles.label, { marginBottom: 8 }]}>
                            {label}
                          </Text>
                          <Choices
                            options={
                              form.key === "products" && key === "category"
                                ? db.categories
                                    .filter(
                                      (x: any) =>
                                        x.status === "Active" &&
                                        (user.role !== "Farmer" ||
                                          x.group === "Farm produce"),
                                    )
                                    .map((x: any) => x.name)
                                : opts.split("|")
                            }
                            value={v}
                            onChange={change}
                          />
                        </View>
                      );
                    if (type === "ref" || type === "optionalRef") {
                      let rows = related(db, user, opts);
                      if (form.key === "products" && user.role === "Seller")
                        return null;
                      if (
                        form.key === "products" &&
                        form.values.category === "Eggs"
                      )
                        rows = rows.filter((x: any) => x.type === "Layer");
                      return (
                        <View key={key} style={{ marginBottom: 19 }}>
                          <Text style={[styles.label, { marginBottom: 8 }]}>
                            {label}
                            {type === "optionalRef" ? " (optional)" : ""}
                          </Text>
                          <Choices
                            options={[
                              ...(type === "optionalRef"
                                ? [{ value: "", label: "Not linked" }]
                                : []),
                              ...rows.map((r: any) => ({
                                value: r.id,
                                label: r.name || `#${r.id.slice(-6)}`,
                              })),
                            ]}
                            value={v}
                            onChange={change}
                          />
                          {!rows.length && (
                            <Text style={styles.small}>
                              Create an eligible{" "}
                              {opts === "layerBatches" ? "layer batch" : opts}{" "}
                              record first.
                            </Text>
                          )}
                        </View>
                      );
                    }
                    if (type === "image")
                      return (
                        <View key={key} style={{ marginBottom: 20 }}>
                          <Text style={[styles.label, { marginBottom: 8 }]}>
                            {label} (optional)
                          </Text>
                          {!!v && (
                            <Image
                              source={{ uri: v }}
                              style={{
                                width: 120,
                                height: 100,
                                borderRadius: 12,
                                marginBottom: 8,
                              }}
                            />
                          )}
                          <View style={styles.wrap}>
                            <Button
                              secondary
                              small
                              icon="image-outline"
                              onPress={() => pickPhoto(change)}
                            >
                              Choose photo
                            </Button>
                            {!!v && (
                              <Button
                                secondary
                                small
                                onPress={() => change("")}
                              >
                                Remove
                              </Button>
                            )}
                          </View>
                        </View>
                      );
                    return (
                      <Field
                        key={key}
                        label={`${label}${["date", "optionalDate"].includes(type) ? " (YYYY-MM-DD)" : ""}${["optional", "optionalNumber", "optionalDate"].includes(type) ? " · optional" : ""}`}
                        value={v}
                        onChange={change}
                        numeric={["number", "optionalNumber"].includes(type)}
                        multiline={[
                          "notes",
                          "description",
                          "instruction",
                        ].includes(key)}
                      />
                    );
                  },
                )}
              {!!form && user.role === "Admin" && !!form.id && (
                <Field
                  label="Administrative correction reason"
                  value={form.values.reason}
                  onChange={(v: string) =>
                    setForm({ ...form, values: { ...form.values, reason: v } })
                  }
                  multiline
                />
              )}
              {!!modalError && (
                <View style={styles.errorBox}>
                  <Text accessibilityRole="alert" style={styles.error}>
                    {modalError}
                  </Text>
                </View>
              )}
            </ScrollView>
            <View style={styles.modalActions}>
              <Button secondary onPress={() => setForm(null)}>
                Cancel
              </Button>
              <Button onPress={saveForm} icon="checkmark">
                Save record
              </Button>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <Modal
        visible={!!detail && !form && !confirm}
        transparent
        animationType="fade"
        onRequestClose={() => setDetail(null)}
      >
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <Text style={styles.eyebrow}>RECORD DETAILS</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Close details")}
                onPress={() => {
                  setDetail(null);
                  setDraft({ ...draft, productQuantity: undefined });
                }}
                style={styles.headerIcon}
              >
                <Icon name="close" color={C.ink} />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={{ padding: 24 }}
              keyboardShouldPersistTaps="handled"
            >
              {detailContent()}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <Modal
        visible={!!confirm}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirm(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.overlay}
        >
          <View style={[styles.modal, { maxWidth: 450, padding: 25, gap: 18 }]}>
            <Icon name="help-circle-outline" size={35} />
            <Text style={styles.h2}>{confirm?.title}</Text>
            <Text style={styles.body}>{confirm?.description}</Text>
            {confirm?.reason && (
              <Field
                label="Reason / decision details"
                multiline
                value={confirm.value}
                onChange={(v: string) => setConfirm({ ...confirm, value: v })}
              />
            )}
            {!!confirm?.error && (
              <Text accessibilityRole="alert" style={styles.error}>
                {confirm.error}
              </Text>
            )}
            <View style={[styles.row, { justifyContent: "flex-end" }]}>
              <Button secondary onPress={() => setConfirm(null)}>
                Cancel
              </Button>
              <Button
                onPress={() => {
                  try {
                    if (confirm.reason && !confirm.value.trim())
                      throw new Error("Please enter a reason.");
                    confirm.fn(confirm.value);
                    setConfirm(null);
                  } catch (e: any) {
                    setConfirm({ ...confirm, error: e.message });
                  }
                }}
              >
                Confirm
              </Button>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
