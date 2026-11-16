import { randomUUID } from "node:crypto";
export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
export const today = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
export const uid = () => randomUUID();
export const money = (n: number | string) =>
  `৳${Number(n || 0).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;
