import { RouterProvider } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { DemoStoreProvider } from "@/context/DemoStoreContext";
import { router } from "@/app/router";

export function App() {
  return (
    <DemoStoreProvider>
      <RouterProvider router={router} />
      <Toaster position="bottom-right" />
    </DemoStoreProvider>
  );
}

export default App;
