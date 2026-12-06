// fork: Labs rows for the Helm Code sidebar.
import { useGT } from "gt-react";

import { SettingsRow } from "../../components/settings/settingsLayout";
import { useSearchableSetting } from "../../components/settings/settingsSearch";
import {
  useScopedSettings,
  useUpdateScopedSettings,
} from "../../components/settings/useScopedSettings";
import { Switch } from "../../components/ui/switch";

export function HelmSidebarRow() {
  const searchableSetting = useSearchableSetting();
  const settings = useScopedSettings();
  const updateSettings = useUpdateScopedSettings();
  const gt = useGT();
  return (
    <SettingsRow
      {...searchableSetting("helm-sidebar")}
      devicePreference
      description={gt`Project folders nest by path (Zarina contains Zarina\Odoo). Chats that need you come first, working chats last, and Settled is gone.`}
      control={
        <Switch
          checked={settings.helmSidebarEnabled}
          onCheckedChange={(checked) => updateSettings({ helmSidebarEnabled: Boolean(checked) })}
          aria-label={gt`Helm sidebar (project tree)`}
        />
      }
    >
      {settings.helmSidebarEnabled ? (
        <div className="mt-2 mb-2 border-l-2 border-border/60 ps-3">
          <SettingsRow
            {...searchableSetting("helm-sidebar-all-chats")}
            devicePreference
            className="px-0 py-2 sm:px-0"
            description={gt`Drop the folders and list every chat in one list, needs-you first.`}
            control={
              <Switch
                checked={settings.helmSidebarAllChats}
                onCheckedChange={(checked) =>
                  updateSettings({ helmSidebarAllChats: Boolean(checked) })
                }
                aria-label={gt`All chats`}
              />
            }
          />
        </div>
      ) : null}
    </SettingsRow>
  );
}
