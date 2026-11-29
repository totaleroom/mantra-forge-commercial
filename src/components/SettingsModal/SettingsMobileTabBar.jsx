import React from 'react';
import { getVisibleSettingsSections } from '../../data/settingsConstants';

/**
 * Horizontal scrollable tab strip for settings on phone/tablet stacked layouts.
 */
export default function SettingsMobileTabBar({
  activeTab,
  setActiveTab,
  settingsAccess,
  onNavigateExternal,
}) {
  const tabs = getVisibleSettingsSections(settingsAccess).flatMap((section) => section.tabs);

  return (
    <nav className="settings-mobile-tab-bar" aria-label="Settings sections">
      {tabs.map((tab) => {
        const isActive = !tab.navigate && activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            className={isActive ? 'is-active' : ''}
            aria-current={isActive ? 'page' : undefined}
            onClick={() => {
              if (tab.navigate && onNavigateExternal) {
                onNavigateExternal(tab.navigate);
                return;
              }
              setActiveTab(tab.id);
            }}
          >
            <span aria-hidden="true">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
