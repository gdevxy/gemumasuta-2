/* First, because it gives the layers of all style sheets their order. */
import './styles/index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { createQueryClient } from '@/api/queryClient'
import { Providers } from '@/app/Providers'
import { Landing } from '@/app/landing/leaving'
import { reloadForNewVersions } from '@/app/newVersion'
import { createAppRouter } from '@/app/router'
import { catchUp } from '@/app/thisBrowser'
import { goBackAfterSignIn } from '@/app/wayBack'

const root = document.getElementById('root')
if (!root) throw new Error('No root element')
reloadForNewVersions()
catchUp()
goBackAfterSignIn()
createRoot(root).render(
  <StrictMode>
    <Providers client={createQueryClient()}>
      <RouterProvider router={createAppRouter()} />
    </Providers>
    <Landing />
  </StrictMode>,
)
