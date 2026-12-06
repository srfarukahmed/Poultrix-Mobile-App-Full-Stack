import type React from "react";
export type AuthRoute = "landing" | "login" | "register" | "recovery" | "demo";
export interface AuthDraft {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: "Farmer" | "Seller" | "Buyer";
}
export interface PublicNavigatorProps {
  onGoogle: (
    proof: { idToken: string; challengeId: string },
    register: boolean,
  ) => Promise<void>;
  onGoogleError: (message: string) => void;
  route: AuthRoute;
  onBack: () => void;
  setRoute: (route: AuthRoute) => void;
  form: AuthDraft;
  setForm: React.Dispatch<React.SetStateAction<AuthDraft>>;
  error: string;
  clearError: () => void;
  busy: boolean;
  demo: boolean;
  onLogin: () => void;
  onRegister: () => void;
  onDemo: (id: string) => void;
  onRecover: () => Promise<void>;
}
export interface AuthFormProps {
  form: AuthDraft;
  update: <K extends keyof AuthDraft>(key: K, value: AuthDraft[K]) => void;
  error: string;
  busy: boolean;
  onSubmit: () => void;
  onBack: () => void;
}
