import React from "react";

const SettingsSectionHeader = ({ children }: { children: React.ReactNode }) => (
  <div className="organizer-flex organizer-items-center organizer-gap-3 organizer-py-1 organizer-mt-1">
    <div
      className="organizer-h-[1px] organizer-flex-1"
      style={{ backgroundColor: "var(--border-subtle)" }}
    />
    <h3 className="organizer-text-xs organizer-font-medium organizer-text-text-secondary">
      {children}
    </h3>
    <div
      className="organizer-h-[1px] organizer-flex-1"
      style={{ backgroundColor: "var(--border-subtle)" }}
    />
  </div>
);

export default SettingsSectionHeader;
