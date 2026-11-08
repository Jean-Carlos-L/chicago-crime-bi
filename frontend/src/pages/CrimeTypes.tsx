import { useCrimeTypes, useSummary } from "../api/hooks";
import { P } from "../auth/permissions";
import { useCan } from "../auth/useCan";
import ChartCard from "../components/ChartCard";
import ExportButton from "../components/ExportButton";
import KpiRow, { type KpiId } from "../components/KpiRow";
import ArrestChart from "../components/charts/ArrestChart";
import CrimeTypesChart from "../components/charts/CrimeTypesChart";
import GroupsChart from "../components/charts/GroupsChart";
import WeaponsChart from "../components/charts/WeaponsChart";

export default function CrimeTypes() {
   const canViewArrests = useCan(P.arrestsView);
   const { data: crimeTypes } = useCrimeTypes(10);
   const { data: summary } = useSummary();

   const kpiIds: KpiId[] = canViewArrests
      ? ["property", "violent", "arrest", "weapon"]
      : ["property", "violent", "weapon"];

   return (
      <div className="space-y-6">
         <KpiRow ids={kpiIds} />

         <div className={`min-w-0 gap-6 ${canViewArrests ? "grid lg:grid-cols-2" : ""}`}>
            <ChartCard
               title="Top 10 tipos de delito"
               subtitle="Los más frecuentes en el periodo filtrado"
               actions={
                  <ExportButton
                     filename="tipos-de-delito"
                     columns={["Tipo", "Total", "Participación (%)", "Arrestos", "Tasa de arresto (%)"]}
                     rows={(crimeTypes ?? []).map((row) => [
                        row.primary_type,
                        row.total,
                        row.share_pct,
                        row.arrests,
                        row.arrest_rate_pct,
                     ])}
                  />
               }
            >
               <CrimeTypesChart />
            </ChartCard>

            {canViewArrests && (
               <ChartCard
                  title="Arrestos por tipo"
                  subtitle="Porcentaje de registros con arresto"
                  actions={
                     <ExportButton
                        filename="arrestos-por-tipo"
                        columns={["Tipo", "Total", "Participación (%)", "Arrestos", "Tasa de arresto (%)"]}
                        rows={(summary?.arrest.by_type ?? []).map((row) => [
                           row.primary_type,
                           row.total,
                           row.share_pct,
                           row.arrests,
                           row.arrest_rate_pct,
                        ])}
                     />
                  }
               >
                  <ArrestChart />
               </ChartCard>
            )}
         </div>

         <div className="grid min-w-0 gap-6 lg:grid-cols-2">
            <ChartCard
               title="Armas por categoría"
               subtitle="ROBBERY, ASSAULT y BATTERY"
               actions={
                  <ExportButton
                     filename="armas-por-categoria"
                     columns={["Categoría", "Total", "Con arma", "Porcentaje con arma (%)"]}
                     rows={(summary?.weapons ?? []).map((row) => [
                        row.category,
                        row.total,
                        row.with_weapon,
                        row.weapon_pct,
                     ])}
                  />
               }
            >
               <WeaponsChart />
            </ChartCard>
            <ChartCard
               title="Violentos vs. no violentos"
               subtitle="Distribución de los registros por grupo"
               actions={
                  <ExportButton
                     filename="grupos-de-delito"
                     columns={["Grupo", "Total", "Participación (%)"]}
                     rows={(summary?.groups ?? []).map((row) => [
                        row.crime_group,
                        row.total,
                        row.share_pct,
                     ])}
                  />
               }
            >
               <GroupsChart />
            </ChartCard>
         </div>
      </div>
   );
}
