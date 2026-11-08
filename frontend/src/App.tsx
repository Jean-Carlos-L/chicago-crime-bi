import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useIsFetching } from "@tanstack/react-query";
import { useFilterOptions, useSummary } from "./api/hooks";
import { getRoute, getVisibleRoutes, isRouteId, type RouteId } from "./auth/routes";
import FilterBar from "./components/FilterBar";
import UserMenu from "./components/UserMenu";
import AccessDenied from "./components/guards/AccessDenied";
import { FiltersProvider } from "./context/FiltersContext";
import { useAuth } from "./context/useAuth";
import About from "./pages/About";
import CrimeTypes from "./pages/CrimeTypes";
import Geographic from "./pages/Geographic";
import Login from "./pages/Login";
import Overview from "./pages/Overview";
import Predictions from "./pages/Predictions";
import Settings from "./pages/Settings";
import SystemStatus from "./pages/SystemStatus";
import Temporal from "./pages/Temporal";
import Users from "./pages/Users";
import { fmt, keyToDisplay } from "./utils/format";

const readHash = (): string => window.location.hash.replace(/^#/, "");

function Page({ id }: { id: RouteId }) {
   switch (id) {
      case "resumen":
         return <Overview />;
      case "tipos":
         return <CrimeTypes />;
      case "temporal":
         return <Temporal />;
      case "geografico":
         return <Geographic />;
      case "predicciones":
         return <Predictions />;
      case "metodologia":
         return <About />;
      case "usuarios":
         return <Users />;
      case "sistema":
         return <SystemStatus />;
      case "configuracion":
         return <Settings />;
      default:
         return null;
   }
}

function Dashboard() {
   const { user, revalidate } = useAuth();
   const role = user?.role ?? "citizen";
   const visibleRoutes = useMemo(() => getVisibleRoutes(role), [role]);

   const [route, setRoute] = useState<RouteId>(() => {
      const raw = readHash();
      const first = visibleRoutes[0]?.id ?? "resumen";
      return isRouteId(raw) && visibleRoutes.some((item) => item.id === raw) ? raw : first;
   });
   const [deniedRoute, setDeniedRoute] = useState<RouteId | null>(() => {
      const raw = readHash();
      return isRouteId(raw) && !visibleRoutes.some((item) => item.id === raw) ? raw : null;
   });

   const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
   const { data: options } = useFilterOptions();
   const { data: summary } = useSummary();
   const fetching = useIsFetching();

   const applyLocation = useCallback(
      (raw: string) => {
         const first = visibleRoutes[0]?.id ?? "resumen";

         if (isRouteId(raw)) {
            if (visibleRoutes.some((item) => item.id === raw)) {
               setRoute(raw);
               setDeniedRoute(null);
            } else {
               setRoute(first);
               setDeniedRoute(raw);
            }
            return;
         }

         setRoute(first);
         setDeniedRoute(null);
         if (window.location.hash !== `#${first}`) {
            window.history.replaceState(null, "", `#${first}`);
         }
      },
      [visibleRoutes]
   );

   useEffect(() => {
      const raw = readHash();
      const first = visibleRoutes[0]?.id ?? "resumen";
      if (!isRouteId(raw) && window.location.hash !== `#${first}`) {
         window.history.replaceState(null, "", `#${first}`);
      }

      const onLocationChange = () => {
         void revalidate();
         applyLocation(readHash());
      };
      window.addEventListener("hashchange", onLocationChange);
      window.addEventListener("popstate", onLocationChange);
      return () => {
         window.removeEventListener("hashchange", onLocationChange);
         window.removeEventListener("popstate", onLocationChange);
      };
   }, [applyLocation, revalidate, visibleRoutes]);

   const selectTab = (id: RouteId) => {
      setRoute(id);
      setDeniedRoute(null);
      if (window.location.hash !== `#${id}`) {
         window.history.pushState(null, "", `#${id}`);
      }
      void revalidate();
   };

   const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
      const currentIndex = visibleRoutes.findIndex((item) => item.id === route);
      const index = deniedRoute ? 0 : Math.max(currentIndex, 0);
      let next = index;

      if (event.key === "ArrowRight") next = (index + 1) % visibleRoutes.length;
      else if (event.key === "ArrowLeft") next = (index - 1 + visibleRoutes.length) % visibleRoutes.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = visibleRoutes.length - 1;
      else return;

      event.preventDefault();
      const nextId = visibleRoutes[next].id;
      selectTab(nextId);
      requestAnimationFrame(() => {
         const element = tabRefs.current[next];
         element?.focus();
         element?.scrollIntoView({ block: "nearest", inline: "nearest" });
      });
   };

   const range =
      options && options.date_range.min && options.date_range.max
         ? `${keyToDisplay(options.date_range.min)} – ${keyToDisplay(options.date_range.max)}`
         : "—";

   return (
      <div className="min-h-screen">
         <div className="sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur-md">
            <header className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
               <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                     <h1 className="text-lg font-semibold tracking-tight text-text sm:text-xl">
                        Crímenes en Chicago
                     </h1>
                     <p className="text-xs text-muted">Dashboard BI · 2021–actualidad</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                     <div className="text-right">
                        <div className="text-[10px] font-medium uppercase tracking-wide text-muted">
                           Total de delitos
                        </div>
                        <div className="text-sm font-semibold tabular-nums text-text">
                           {summary ? fmt(summary.total) : "—"}
                        </div>
                     </div>
                     <div className="hidden h-8 w-px bg-border sm:block" aria-hidden="true" />
                     <div className="text-right">
                        <div className="text-[10px] font-medium uppercase tracking-wide text-muted">
                           Datos disponibles
                        </div>
                        <div className="text-sm font-medium tabular-nums text-text">{range}</div>
                     </div>
                     <div className="hidden h-8 w-px bg-border sm:block" aria-hidden="true" />
                     <UserMenu />
                  </div>
               </div>
            </header>

            <div className="h-0.5 overflow-hidden bg-transparent">
               {fetching > 0 && (
                  <>
                     <div className="loading-bar h-0.5 w-1/3 rounded-full bg-primary" aria-hidden="true" />
                     <span role="status" className="sr-only">
                        Actualizando…
                     </span>
                  </>
               )}
            </div>

            <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
               <div
                  role="tablist"
                  aria-label="Secciones del dashboard"
                  onKeyDown={onTabKeyDown}
                  className="flex gap-1 overflow-x-auto border-b border-border"
               >
                  {visibleRoutes.map((item, index) => {
                     const active = item.id === route && !deniedRoute;
                     const focusable = active || (deniedRoute !== null && index === 0);
                     return (
                        <button
                           key={item.id}
                           ref={(el) => {
                              tabRefs.current[index] = el;
                           }}
                           id={`tab-${item.id}`}
                           role="tab"
                           type="button"
                           aria-selected={active}
                           aria-controls={`panel-${item.id}`}
                           tabIndex={focusable ? 0 : -1}
                           onClick={() => selectTab(item.id)}
                           className={`-mb-px whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg ${active
                                 ? "border-primary font-semibold text-primary-soft"
                                 : "border-transparent text-muted hover:border-border hover:text-text"
                              }`}
                        >
                           {item.label}
                        </button>
                     );
                  })}
               </div>
            </div>

            <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
               <FilterBar />
            </div>
         </div>

         <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
            {deniedRoute ? (
               <div role="tabpanel" aria-label="Acceso denegado" tabIndex={0} className="outline-none">
                  <AccessDenied routeLabel={getRoute(deniedRoute).label} />
               </div>
            ) : (
               <div
                  role="tabpanel"
                  id={`panel-${route}`}
                  aria-labelledby={`tab-${route}`}
                  tabIndex={0}
                  className="outline-none"
               >
                  <Page id={route} />
               </div>
            )}
         </main>
      </div>
   );
}

export default function App() {
   const { status, user } = useAuth();

   if (status === "loading") {
      return (
         <div className="flex min-h-screen items-center justify-center px-4">
            <p role="status" className="text-sm text-muted">
               Cargando sesión…
            </p>
         </div>
      );
   }

   if (status === "unauthenticated") {
      return <Login />;
   }

   return (
      <FiltersProvider>
         <Dashboard key={`${user?.id ?? "anonymous"}-${user?.role ?? "none"}`} />
      </FiltersProvider>
   );
}
