import type { ReactNode } from 'react'
import { Link } from 'react-router'

/** Leads to where a GM adds the keys that paint and write. */
export const SourcesLink = ({ children }: { children: ReactNode }) => (
  <Link to="/profile#sources" className="font-bold text-ink underline underline-offset-4">{children}</Link>
)
