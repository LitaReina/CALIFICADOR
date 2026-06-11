import React, { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";

const navItems = [
  { to: "/", label: "Inicio", icon: "🏠" },
  { to: "/plantillas", label: "Plantillas", icon: "🧩" },
  { to: "/clave", label: "Clave de respuestas", icon: "🔑" },
  { to: "/calificar", label: "Calificar", icon: "📷" },
  { to: "/reporte", label: "Reporte", icon: "📊" },
];

const Layout: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-brand-600 flex items-center justify-center text-white font-bold">
              C
            </div>
            <span className="font-semibold text-lg text-slate-800">Calificador</span>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                <span className="mr-1">{item.icon}</span>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <button
            className="md:hidden p-2 rounded-lg hover:bg-slate-100"
            onClick={() => setOpen((o) => !o)}
            aria-label="Abrir menú"
          >
            <span className="text-xl">☰</span>
          </button>
        </div>

        {open && (
          <div className="md:hidden border-t border-slate-200 bg-white">
            <div className="px-4 py-2 flex flex-col">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `px-3 py-3 rounded-lg text-sm font-medium ${
                      isActive ? "bg-brand-50 text-brand-700" : "text-slate-600"
                    }`
                  }
                >
                  <span className="mr-2">{item.icon}</span>
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        <Outlet />
      </main>

      <footer className="text-center text-xs text-slate-400 py-4">
        Calificador de Simulacros · Lectura automática de hojas de respuestas (OMR)
      </footer>
    </div>
  );
};

export default Layout;
