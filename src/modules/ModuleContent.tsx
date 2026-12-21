import type { AppId } from "@/types";
import { APP_REGISTRY } from "./registry";
import { HomeModule } from "./home/HomeModule";
import { SettingsModule } from "./settings/SettingsModule";
import { FelixAiModule } from "./felix-ai/FelixAiModule";
import { LifeOsModule, LifeOsWellnessEntryModule } from "./lifeos/LifeOsModule";
import { BooksModule } from "./books/BooksModule";
import { MusicModule } from "./music/MusicModule";
import { PlaceholderModule } from "./PlaceholderModule";

/**
 * Maps an AppId to the React component rendered inside its floating
 * window. Future phases add an entry here (e.g. `music: MusicModule`)
 * without touching WindowManager, Dock or the launcher.
 */
const MODULE_COMPONENTS: Partial<Record<AppId, React.ComponentType>> = {
  home: HomeModule,
  settings: SettingsModule,
  "felix-ai": FelixAiModule,
  planner: LifeOsModule,
  wellness: LifeOsWellnessEntryModule,
  books: BooksModule,
  music: MusicModule,
};

export function ModuleContent({ appId }: { appId: AppId }) {
  const Component = MODULE_COMPONENTS[appId];
  if (Component) return <Component />;
  return <PlaceholderModule appId={appId} />;
}
