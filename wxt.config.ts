import { defineConfig } from 'wxt';

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'KinFill',
    description: 'Contacts app for forms. Fills web forms correctly, entirely locally.',
    version: '0.1.0',
    permissions: [
      'activeTab',
      'scripting',
      'storage',
      'alarms',
      'contextMenus',
    ],
    commands: {
      'fill-active-form': {
        suggested_key: {
          default: 'Alt+Shift+F',
          mac: 'Alt+Shift+F',
        },
        description: 'Fill form for active person',
      },
    },
    options_ui: {
      page: 'options.html',
      open_in_tab: true,
    },
    browser_specific_settings: {
      gecko: {
        id: 'kinfill@extension.local',
        strict_min_version: '109.0',
      },
    },
  },
});
