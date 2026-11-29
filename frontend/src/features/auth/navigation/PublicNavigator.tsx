import { useState } from "react";
import { DemoAccessScreen } from "../screens/DemoAccessScreen";
import { LandingScreen } from "../screens/LandingScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { RecoveryScreen } from "../screens/RecoveryScreen";
import { RegistrationScreen } from "../screens/RegistrationScreen";
import type { AuthDraft, AuthRoute, PublicNavigatorProps } from "../types";
export function PublicNavigator(props: PublicNavigatorProps) {
  const [validation, setValidation] = useState("");
  const navigate = (route: AuthRoute) => {
    setValidation("");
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
  const formProps = {
    onGoogle: (proof:{idToken:string;challengeId:string})=>props.onGoogle(proof,props.route==="register"),
    onGoogleError: props.onGoogleError,
    form: props.form,
    update,
    error: validation || props.error,
    busy: props.busy,
    onSubmit: submit,
    onBack: props.onBack,
  };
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
        />
      );
  }
}
