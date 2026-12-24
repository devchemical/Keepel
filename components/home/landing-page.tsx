import { LogRecord, LogRecords, LogYear, MaintenanceLog } from "@/components/maintenance/maintenance-log"
import { VehicleTimelines } from "@/components/dashboard/vehicle-timelines"
import { ButtonLink } from "@/components/ui/button"
import { PageTransition } from "@/components/ui/transition"
import { formatCount, formatCurrency } from "@/lib/formatters"
import { exampleHistory, exampleTimelines } from "./example"
import styles from "./landing-page.module.css"

/** What Keepel does, shown with its own parts and made-up vehicles. */
export function LandingPage({ today }: { today: string }) {
  return (
    <PageTransition>
      <div className={styles.landing}>
        <section className={styles.hero}>
          <h1>Sabrás qué le toca a tu coche</h1>
          <p>
            Apunta cada mantenimiento con su fecha, sus kilómetros y su coste. Keepel te enseña qué está vencido y qué
            viene después.
          </p>
          <div className={styles.actions}>
            <ButtonLink href="/auth/signup">Crear cuenta</ButtonLink>
            <ButtonLink variant="quiet" href="/auth/login">
              Entrar
            </ButtonLink>
          </div>
        </section>

        <figure className={styles.example}>
          <div className={styles.lifted}>
            <VehicleTimelines {...exampleTimelines(today)} today={today} linked={false} />
          </div>
          <figcaption>Un ejemplo con tres vehículos.</figcaption>
        </figure>

        <section className={styles.pair}>
          <div className={styles.text}>
            <h2>Un historial que puedes enseñar</h2>
            <p>
              Qué se hizo, cuándo, a cuántos kilómetros y cuánto costó. Te sirve en el taller, cuando dudas si algo ya
              está hecho, y el día que lo vendas.
            </p>
          </div>
          <div className={styles.history}>
            <MaintenanceLog>
              {exampleHistory(today).map(({ year, records }) => (
                <LogYear
                  key={year}
                  year={year}
                  totals={`${formatCount(records.length, "mantenimiento")}, ${formatCurrency(
                    records.reduce((sum, { cost }) => sum + cost, 0)
                  )}`}
                >
                  <LogRecords label={`Ejemplo de mantenimientos de ${year}`}>
                    {records.map((record) => (
                      <LogRecord key={record.service_date} record={record} menu={null} />
                    ))}
                  </LogRecords>
                </LogYear>
              ))}
            </MaintenanceLog>
          </div>
        </section>

        <section className={styles.pair}>
          <div className={styles.text}>
            <h2>Pensado para llevarlo al día</h2>
          </div>
          <dl className={styles.facts}>
            <div>
              <dt>Por fecha o por kilómetros</dt>
              <dd>Pon un día, un kilometraje o los dos. Cuenta lo que llegue antes.</dd>
            </div>
            <div>
              <dt>Todos tus vehículos juntos</dt>
              <dd>Cada uno con su historial y sus previsiones, ordenados por lo que corre más prisa.</dd>
            </div>
            <div>
              <dt>Lo que te gastas</dt>
              <dd>El coste de cada mantenimiento, sumado por meses y por años.</dd>
            </div>
            <div>
              <dt>Solo para ti</dt>
              <dd>
                Tus datos se ven con tu cuenta y con ninguna otra. La analítica es anónima y tú decides si la hay.
              </dd>
            </div>
          </dl>
        </section>

        <section className={styles.close}>
          <h2>Empieza por el coche que tienes</h2>
          <p>Es gratis. Solo necesitas un email o tu cuenta de Google.</p>
          <ButtonLink href="/auth/signup">Crear cuenta</ButtonLink>
        </section>
      </div>
    </PageTransition>
  )
}
