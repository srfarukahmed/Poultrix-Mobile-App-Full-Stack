export type Role = "Farmer" | "Seller" | "Buyer" | "Admin";
export type Language = "en" | "bn";
/** Dynamic module rows retain additional category-specific fields. API DTOs below specify security-critical data. */
export interface Entity {
  id: string;
  owner: string;
  [field: string]: any;
}
export interface User extends Entity {
  name: string;
  email: string;
  role: Role;
  status: "Active" | "Suspended";
  password?: string;
  phone?: string;
  address?: string;
}
export interface Workspace {
  version: number;
  feedUnitVersion?: 1 | 2;
  revision?: string;
  users: User[];
  farms: Entity[];
  sheds: Entity[];
  batches: Entity[];
  logs: Entity[];
  feed: Entity[];
  medicines: Entity[];
  treatments: Entity[];
  eggs: Entity[];
  finance: Entity[];
  tasks: Entity[];
  products: Entity[];
  orders: Entity[];
  prices: Entity[];
  complaints: Entity[];
  reviews: Entity[];
  cart: Entity[];
  saved: Entity[];
  audit: Entity[];
  notifications: Entity[];
  categories: Entity[];
  movements: Entity[];
  wastage: Entity[];
  [collection: string]: any;
}
export type FieldKind =
  | "select"
  | "ref"
  | "optionalRef"
  | "number"
  | "optionalNumber"
  | "date"
  | "optionalDate"
  | "image"
  | "optional";
export interface ModuleSchema {
  title: string;
  icon: string;
  roles: string[];
  adminOnly?: boolean;
  fields: [string, string, FieldKind?, string?][];
}
export interface Credentials {
  email: string;
  password: string;
}
export interface Registration extends Credentials {
  name: string;
  role: Exclude<Role, "Admin">;
}
export interface SessionResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
  workspace: Workspace;
}
export interface ApiFailure {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
}
export interface RecordPatch {
  collection: string;
  id: string;
  operation: "create" | "update" | "delete";
  data?: Record<string, unknown>;
}
export interface WorkspaceMutation {
  revision: string;
  requestId: string;
  changes: RecordPatch[];
  action?: string;
  reason?: string;
}
export interface GeoPlace {
  name: string;
  latitude: number;
  longitude: number;
  timezone: string;
  source: "manual" | "device";
}
export interface CurrentWeather {
  temperature: number;
  humidity: number;
  code: number;
  observedAt: string;
  fetchedAt: number;
  timezone: string;
}
