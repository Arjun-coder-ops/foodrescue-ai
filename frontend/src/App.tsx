import { RouterProvider } from "react-router-dom";
import { router } from "@/app/router";
import { AuthProvider } from "@/app/auth/AuthProvider";
import { LocalRescueProvider } from "@/app/local-rescue-context";

export function App() {
  return (
    <AuthProvider>
      <LocalRescueProvider>
        <RouterProvider router={router} />
      </LocalRescueProvider>
    </AuthProvider>
  );
}

export default App;
