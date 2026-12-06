import { useState } from "react";
import { DemoAccessScreen } from "../screens/DemoAccessScreen";
import { LandingScreen } from "../screens/LandingScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { RecoveryScreen } from "../screens/RecoveryScreen";
import { RegistrationScreen } from "../screens/RegistrationScreen";
import type { AuthDraft, AuthRoute, PublicNavigatorProps } from "../types";
import { ApiError } from "../../../services/api";
import { AuthLayout, AuthMessage } from "../components/AuthLayout";
import { GoogleButton, type GoogleProof } from "../components/GoogleButton";
import { Choices, Button } from "../../../shared/ui";
export function PublicNavigator(props: PublicNavigatorProps) {
  const [validation, setValidation] = useState("");
  const [googleNeedsRole, setGoogleNeedsRole] = useState(false);
  const [roleProof, setRoleProof] = useState<GoogleProof | null>(null);
  const navigate = (route: AuthRoute) => {
    setValidation("");
    setGoogleNeedsRole(false);
    setRoleProof(null);
    props.clearError();
    props.setRoute(route);
  };
  const update = <K extends keyof AuthDraft>(key: K, value: AuthDraft[K]) => {
    setValidation("");
    props.clearError();
    props.setForm((old) => ({ ...old, [key]: value }));
  };
  const submit = () => {
    if (!/^\S+@\S+\.\S+$/.test(props.form.email.trim())) {
      setValidation("Enter a valid email address.");
      return;
    }
    if (props.route === "recovery") {
      void props.onRecover();
      return;
    }
    if (!props.form.password) {
      setValidation("Password is required.");
      return;
    }
    if (props.route === "register") {
      if (!props.form.name.trim()) {
        setValidation("Full name is required.");
        return;
      }
      if (props.form.password.length < 8) {
        setValidation("Use a password with at least 8 characters.");
        return;
      }
      if (props.form.password !== props.form.confirmPassword) {
        setValidation("Passwords do not match.");
        return;
      }
      props.onRegister();
      return;
    }
    props.onLogin();
  };
  const google = async (proof: GoogleProof) => {
    setValidation("");
    props.clearError();
    try {
      await props.onGoogle(
        proof,
        props.route === "register" || googleNeedsRole,
      );
    } catch (error) {
      if (error instanceof ApiError && error.code === "GOOGLE_ROLE_REQUIRED") {
        props.clearError();
        setGoogleNeedsRole(true);
        setRoleProof(proof);
      } else {
        setRoleProof(null);
        props.onGoogleError(
          error instanceof Error
            ? error.message
            : "Google sign-in could not be completed.",
        );
      }
    }
  };
  const formProps = {
    onGoogle: google,
    onGoogleError: props.onGoogleError,
    form: props.form,
    update,
    error: validation || props.error,
    busy: props.busy,
    onSubmit: submit,
    onBack: props.onBack,
  };
  if (googleNeedsRole)
    return (
      <AuthLayout
        title="Choose account type"
        onBack={() => {
          setGoogleNeedsRole(false);
          setRoleProof(null);
          props.clearError();
        }}
      >
        <Choices
          options={["Farmer", "Seller", "Buyer"]}
          value={props.form.role}
          onChange={(role: AuthDraft["role"]) => update("role", role)}
        />
        {roleProof ? (
          <Button
            secondary
            icon="logo-google"
            disabled={props.busy}
            onPress={() => void google(roleProof)}
          >
            Continue with Google
          </Button>
        ) : (
          <GoogleButton
            disabled={props.busy}
            onProof={google}
            onError={props.onGoogleError}
          />
        )}
        <AuthMessage message={props.error} />
      </AuthLayout>
    );
  switch (props.route) {
    case "login":
      return (
        <LoginScreen
          {...formProps}
          onRegister={() => navigate("register")}
          onRecovery={() => navigate("recovery")}
        />
      );
    case "register":
      return (
        <RegistrationScreen {...formProps} onLogin={() => navigate("login")} />
      );
    case "recovery":
      return <RecoveryScreen {...formProps} onBack={props.onBack} />;
    case "demo":
      return props.demo ? (
        <DemoAccessScreen
          onBack={props.onBack}
          onSelect={props.onDemo}
          error={props.error}
          busy={props.busy}
        />
      ) : (
        <LoginScreen
          {...formProps}
          onRegister={() => navigate("register")}
          onRecovery={() => navigate("recovery")}
        />
      );
    default:
      return (
        <LandingScreen
          onLogin={() => navigate("login")}
          onRegister={() => navigate("register")}
          onDemo={() => navigate("demo")}
          demo={props.demo}
          onGoogle={google}
          onGoogleError={props.onGoogleError}
          busy={props.busy}
          error={props.error}
        />
      );
  }
}
