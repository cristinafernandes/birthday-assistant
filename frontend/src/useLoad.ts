import { useEffect, useState } from 'react'

/** Loads data when the screen opens and on `reload`. `load` must be a stable function. */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [failed, setFailed] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    load().then(
      (result) => active && setData(result),
      () => active && setFailed(true),
    )
    return () => {
      active = false
    }
  }, [load, version])

  return { data, failed, reload: () => setVersion(version + 1) }
}
