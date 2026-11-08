import { P } from "../auth/permissions";
import { useCan } from "../auth/useCan";
import Card from "../components/Card";
import ChartCard from "../components/ChartCard";
import HotspotsTable from "../components/HotspotsTable";
import KpiRow, { type KpiId } from "../components/KpiRow";
import RatesTable from "../components/RatesTable";
import ChoroplethMap from "../components/charts/ChoroplethMap";

export default function Geographic() {
   const canViewRates = useCan(P.ratesView);
   const kpiIds: KpiId[] = canViewRates ? ["top_zone", "rate"] : ["top_zone"];

   return (
      <div className="space-y-6">
         <KpiRow ids={kpiIds} />

         <ChartCard
            title="Mapa de delitos por community area"
            subtitle={canViewRates ? "Conteo y tasa anualizada por zona" : "Conteo anualizado por zona"}
         >
            <ChoroplethMap />
         </ChartCard>

         <div className={`grid min-w-0 gap-6 ${canViewRates ? "lg:grid-cols-2" : ""}`}>
            <Card>
               <HotspotsTable />
            </Card>
            {canViewRates && (
               <Card>
                  <RatesTable />
               </Card>
            )}
         </div>
      </div>
   );
}
