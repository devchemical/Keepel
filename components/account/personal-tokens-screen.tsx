"use client"

import { useState } from "react"
import { View, ViewHeader, ViewSection } from "@/components/layout/view"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/message"
import { Notice } from "@/components/ui/notice"
import { PERSONAL_TOKEN_LIMIT, type PersonalToken } from "@/lib/auth/personal-token"
import { CreatePersonalToken } from "./create-personal-token"
import { RevokePersonalTokenDialog } from "./revoke-personal-token-dialog"
import styles from "./personal-tokens.module.css"

/** A fixed time zone: the server and the browser must write the same day. */
const DAY = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "Europe/Madrid" })
const formatInstant = (instant: string) => DAY.format(new Date(instant))

export function PersonalTokensScreen({ tokens }: { tokens: PersonalToken[] }) {
  // The dialog keeps the token while it closes.
  const [revoking, setRevoking] = useState<PersonalToken | null>(null)
  const [isRevoking, setIsRevoking] = useState(false)

  return (
    <View>
      <ViewHeader
        title="Tokens de acceso"
        description="Un token deja que un agente, como Claude, entre en tu cuenta de Keepel sin tu contraseña."
      />

      <ViewSection title="Crear un token">
        <CreatePersonalToken isFull={tokens.length >= PERSONAL_TOKEN_LIMIT} />
      </ViewSection>

      <ViewSection title="Tus tokens">
        {tokens.length === 0 ? (
          <EmptyMessage title="No tienes ningún token">Crea uno para conectar un agente.</EmptyMessage>
        ) : (
          <>
            <ul className={styles.list}>
              {tokens.map((token) => (
                <li key={token.id} className={styles.token}>
                  <div className={styles.info}>
                    <h3 className={styles.name}>{token.name}</h3>
                    <p className={styles.facts}>
                      <Badge tone={token.canWrite ? "warn" : "neutral"}>
                        {token.canWrite ? "Lee y escribe" : "Solo lee"}
                      </Badge>
                      {token.expired ? (
                        <Badge tone="danger">Caducó el {formatInstant(token.expiresAt)}</Badge>
                      ) : (
                        <span>Caduca el {formatInstant(token.expiresAt)}</span>
                      )}
                      <span>
                        {token.lastUsedAt ? `Último uso: ${formatInstant(token.lastUsedAt)}` : "Sin usar todavía"}
                      </span>
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => {
                      setRevoking(token)
                      setIsRevoking(true)
                    }}
                  >
                    Revocar<span className="sr-only"> {token.name}</span>
                  </Button>
                </li>
              ))}
            </ul>
            <Notice>Si cambias la contraseña, se revocan todos.</Notice>
          </>
        )}
      </ViewSection>

      {revoking && <RevokePersonalTokenDialog token={revoking} open={isRevoking} onOpenChange={setIsRevoking} />}
    </View>
  )
}
