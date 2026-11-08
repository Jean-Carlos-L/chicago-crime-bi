import { useCrimeTypes, useSummary, useTimeseries } from "../api/hooks";
import ChartCard from "../components/ChartCard";
import ExportButton from "../components/ExportButton";
import KpiRow from "../components/KpiRow";
import CrimeTypesChart from "../components/charts/CrimeTypesChart";
import GroupsChart from "../components/charts/GroupsChart";
import TimeseriesChart from "../components/charts/TimeseriesChart";

export default function Overview() {
   const { data: timeseries } = useTimeseries("month");
   const { data: crimeTypes } = useCrimeTypes(10);
   const { data: summary } = useSummary();

   return (
      <div className="space-y-6">
         <KpiRow ids={["total", "top_type", "variation", "daily_avg"]} />

         <ChartCard
            title="Evolución mensual de delitos"
            subtitle="Registros por mes"
            actions={
               <ExportButton
                  filename="resumen-serie-mensual"
                  columns={["Periodo", "Total"]}
                  rows={(timeseries ?? []).map((row) => [
                     `${row.year}-${String(row.month ?? 1).padStart(2, "0")}`,
                     row.total,
                  ])}
               />
            }
         >
            <TimeseriesChart />
         </ChartCard>

         <div className="grid min-w-0 gap-6 lg:grid-cols-2">
            <ChartCard
               title="Top 10 tipos de delito"
               subtitle="Los más frecuentes en el periodo filtrado"
               actions={
                  <ExportButton
                     filename="resumen-tipos-de-delito"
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
            <ChartCard
               title="Violentos vs. no violentos"
               subtitle="Distribución de los registros por grupo"
               actions={
                  <ExportButton
                     filename="resumen-grupos-de-delito"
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
