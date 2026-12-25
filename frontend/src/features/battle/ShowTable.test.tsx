import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ToastProvider } from '@/ui'
import { ShowTable } from './ShowTable'

const showAt = async (address: string) => {
  vi.spyOn(window, 'open').mockReturnValue(null)
  render(<ToastProvider><ShowTable tableCode="abc" address={new URL(address)} /></ToastProvider>)
  await userEvent.click(screen.getByRole('button', { name: 'Show the table' }))
}

it('gives the link where another device can open it', async () => {
  await showAt('https://play.example.org')
  expect(screen.getByRole('link')).toHaveAttribute('href', 'https://play.example.org/table/abc')
  expect(screen.getByRole('button', { name: 'Copy the link' })).toBeVisible()
})

it.each(['http://localhost:3000', 'http://127.0.0.1:3000', 'http://[::1]:3000'])('says that %s is this computer only', async (address) => {
  await showAt(address)
  expect(screen.getByText(/the app runs on this computer only/)).toBeVisible()
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Copy the link' })).toBeNull()
})
