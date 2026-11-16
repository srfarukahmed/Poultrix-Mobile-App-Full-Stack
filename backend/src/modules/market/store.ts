import mongoose, { Schema } from "mongoose";
import type { OfficialReport } from "./service.js";
const schema = new Schema(
  {
    sourceId: { type: String, required: true },
    marketId: { type: String, required: true },
    basis: { type: String, required: true },
    date: { type: String, required: true },
    fetchedAt: { type: Date, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
  },
  { versionKey: false },
);
schema.index({ sourceId: 1, marketId: 1, basis: 1, date: 1 }, { unique: true });
export const MarketReports = mongoose.model("MarketReport", schema);
export interface PriceStore {
  save(report: OfficialReport): Promise<void>;
  latest(
    sourceId: string,
    marketId: string,
    basis: string,
    date: string,
  ): Promise<OfficialReport | null>;
}
export class MongoPriceStore implements PriceStore {
  async save(report: OfficialReport) {
    if (report.status !== "published" || !report.prices.length || report.stale)
      return;
    const key = {
      sourceId: report.sourceId || "dam",
      marketId: report.market.id,
      basis: report.basis,
      date: report.date,
    };
    await MarketReports.updateOne(
      key,
      { $set: { payload: report, fetchedAt: new Date(report.fetchedAt) } },
      { upsert: true },
    );
  }
  async latest(
    sourceId: string,
    marketId: string,
    basis: string,
    date: string,
  ) {
    const row = await MarketReports.findOne({
      sourceId,
      marketId,
      basis,
      date: { $lte: date },
    })
      .sort({ date: -1, fetchedAt: -1 })
      .lean();
    return row ? (structuredClone(row.payload) as OfficialReport) : null;
  }
}
