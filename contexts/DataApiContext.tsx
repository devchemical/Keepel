"use client"

import React, { createContext, useContext, useState } from "react"
import { createDataApi, type DataApi } from "@/lib/data/data-api-client"

const DataApiContext = createContext<DataApi | undefined>(undefined)

/** Publishes the browser's single Data API client; requests carry the session cookie, never tokens. */
export function DataApiProvider({ children }: { children: React.ReactNode }) {
  const [dataApi] = useState(createDataApi)

  return <DataApiContext.Provider value={dataApi}>{children}</DataApiContext.Provider>
}

export function useDataApi(): DataApi {
  const context = useContext(DataApiContext)
  if (context === undefined) {
    throw new Error("useDataApi must be used within a DataApiProvider")
  }
  return context
}
