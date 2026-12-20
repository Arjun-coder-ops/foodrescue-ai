import { RouterProvider } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/context/AuthContext";
import { DemoStoreProvider } from "@/context/DemoStoreContext";
import { router } from "@/app/router";

export function App() {
  return (
    <AuthProvider>
      <DemoStoreProvider>
        <RouterProvider router={router} />
        <Toaster position="bottom-right" />
      </DemoStoreProvider>
    </AuthProvider>
  );
}

export default App;
