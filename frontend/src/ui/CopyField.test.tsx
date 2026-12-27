import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CopyField } from './CopyField'

const ADDRESS = 'https://gemumasuta.example/mcp'
const show = () => render(<CopyField text={ADDRESS} label="Copy the address" />)

test('the text is copied, and the button says so in place', async () => {
  const user = userEvent.setup()
  show()
  await user.click(screen.getByRole('button', { name: 'Copy the address' }))
  expect(await navigator.clipboard.readText()).toBe(ADDRESS)
  expect(screen.getByRole('status')).toHaveTextContent('Copied')
})

test('where copying is refused the text is selected instead', async () => {
  const user = userEvent.setup()
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('refused'))
  show()
  await user.click(screen.getByRole('button', { name: 'Copy the address' }))
  expect(screen.getByRole('status')).toHaveTextContent(/Copying is not allowed here\. The text is selected/)
  expect(window.getSelection()?.toString()).toBe(ADDRESS)
})
