import { createContext, useContext } from 'react'

const PackagesContext = createContext(null)

export function usePackages() {
  const ctx = useContext(PackagesContext)
  if (!ctx) throw new Error('usePackages harus dipakai di dalam PackagesProvider')
  return ctx
}

export default PackagesContext
