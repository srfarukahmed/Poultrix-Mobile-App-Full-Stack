import type React from "react";
import type { summary } from "../domain";
import type { Entity, Language, User, Workspace } from "../domain/types";
import type { PdfSection } from "../services/pdfDocument";
import type { AppStyles } from "../shared/ui/styles";
import type { Palette } from "./providers/ThemeProvider";
export type Row = Record<string, any>;
export interface WorkspaceController {
  signOut: () => void;
  act: (fn: () => any, success?: string) => boolean;
  ask: (
    title: string,
    description: string,
    fn: (reason: string) => void,
    reason?: boolean,
  ) => void;
  batchCard: (b: any) => React.JSX.Element;
  C: Palette;
  db: Workspace;
  detail: any;
  draft: Record<string, any>;
  exportPdfDocument: (
    title: string,
    sections: PdfSection[],
    subtitle?: string,
  ) => Promise<void>;
  exportData: (key?: string) => Promise<void>;
  exportText: (name: string, text: string, mime?: string) => Promise<void>;
  farmKeys: string[];
  filter: string;
  go: (next: string, nextFilter?: string) => void;
  lang: Language;
  mutate: (
    action: string,
    description: string,
    fn: (copy: any) => void,
    reason?: string,
  ) => void;
  newForm: (key: string, row?: any) => void;
  notify: (message: string) => void;
  orderRows: (rows: any[]) => React.JSX.Element | React.JSX.Element[];
  own: (key: string) => Entity[];
  pageTitle: (heading: string, sub: string, action?: any) => React.JSX.Element;
  pendingRequest: React.RefObject<boolean>;
  pickPhoto: (onChange: (v: string) => void) => Promise<void>;
  productCard: (p: any) => React.JSX.Element;
  reset: () => void;
  rowSummary: (key: string, r: any) => any;
  search: string;
  sectionHead: (
    name: string,
    action?: string,
    target?: string,
  ) => React.JSX.Element;
  setApiError: React.Dispatch<React.SetStateAction<string>>;
  setDb: (next: Workspace, complete?: (saved: boolean, error?: string) => void) => void;
  refreshWorkspace: () => Promise<void>;
  setDbState: React.Dispatch<any>;
  setDetail: React.Dispatch<any>;
  setDraft: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  setFilter: React.Dispatch<React.SetStateAction<string>>;
  setForm: React.Dispatch<any>;
  setLang: (_v: Language) => void;
  setPending: React.Dispatch<React.SetStateAction<boolean>>;
  setSearch: React.Dispatch<React.SetStateAction<string>>;
  setToast: React.Dispatch<React.SetStateAction<string>>;
  setUserId: React.Dispatch<React.SetStateAction<string | null>>;
  stat: (
    label: string,
    value: any,
    icon: string,
    tone?: boolean,
  ) => React.JSX.Element;
  stats: ReturnType<typeof summary>;
  styles: AppStyles;
  t: (v: string) => string;
  tr: (v: string) => string;
  user: User;
  wide: boolean;
}

