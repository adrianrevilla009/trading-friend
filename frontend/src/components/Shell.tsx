import type { ReactNode } from "react";
import { AgentsIcon, CatalogIcon, DashboardIcon, TaxIcon } from "./Icons";

export type Page = "dashboard" | "agents" | "catalog" | "tax";

const ITEMS: { page: Page; label: string; icon: ReactNode }[] = [
  { page: "dashboard", label: "Panel", icon: <DashboardIcon /> },
  { page: "agents", label: "Agentes", icon: <AgentsIcon /> },
  { page: "catalog", label: "Catálogo", icon: <CatalogIcon /> },
  { page: "tax", label: "Informe fiscal", icon: <TaxIcon /> },
];

interface Props {
  page: Page;
  title: string;
  onNavigate: (page: Page) => void;
  /** Mode, kill switch and session buttons shown on the right of the top bar. */
  actions: ReactNode;
  children: ReactNode;
}

/** The frame of the screen: a side navigation, a top bar with the state of the bot, and the page. */
export function Shell({ page, title, onNavigate, actions, children }: Props) {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            TF
          </span>
          <span>
            Trading Friend
            <small>Cuenta demo</small>
          </span>
        </div>
        <nav aria-label="Principal">
          {ITEMS.map((item) => (
            <button
              key={item.page}
              className={item.page === page ? "nav-item active" : "nav-item"}
              aria-current={item.page === page ? "page" : undefined}
              onClick={() => onNavigate(item.page)}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>
      </aside>
      <div className="main">
        <header className="topbar">
          <h1>{title}</h1>
          <div className="row">{actions}</div>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
