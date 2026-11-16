import { SafeAreaProvider } from "react-native-safe-area-context";
import { LocaleProvider } from "./providers/LocaleProvider";
import { ThemeProvider } from "./providers/ThemeProvider";
import WorkspaceApp from "./WorkspaceApp";
export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <LocaleProvider>
          <WorkspaceApp />
        </LocaleProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
