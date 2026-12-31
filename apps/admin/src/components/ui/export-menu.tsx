"use client";

import { useState } from "react";

/**
 * ExportMenu — two real download links (CSV / XLSX) pointing at the
 * permission-checked `/api/export/[resource]` endpoint. No fake buttons: each
 * link triggers a genuine server-side export of the same data the table shows.
 */
export function ExportMenu({ resource }: { resource: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="export-menu">
      <button
        type="button"
        className="btn btn--ghost"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        خروجی
        <span aria-hidden="true" style={{ marginInlineStart: 6 }}>
          ▾
        </span>
      </button>
      {open && (
        <div className="export-menu__list" role="menu">
          <a
            role="menuitem"
            href={`/api/export/${resource}?format=csv`}
            download
            onClick={() => setOpen(false)}
          >
            CSV (Excel فارسی)
          </a>
          <a
            role="menuitem"
            href={`/api/export/${resource}?format=xlsx`}
            download
            onClick={() => setOpen(false)}
          >
            Excel (XLSX)
          </a>
        </div>
      )}
    </div>
  );
}
