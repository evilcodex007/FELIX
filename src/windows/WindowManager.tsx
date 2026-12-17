import { useWindowStore } from "@/stores/windowStore";
import { FloatingWindow } from "./FloatingWindow";

export function WindowManager() {
  const windows = useWindowStore((s) => s.windows);

  return (
    <div className="absolute inset-0 pointer-events-none">
      {windows.map((win) => (
        <FloatingWindow key={win.instanceId} win={win} />
      ))}
    </div>
  );
}
