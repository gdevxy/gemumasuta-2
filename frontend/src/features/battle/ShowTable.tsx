import { useState } from 'react'
import { Button, Dialog, useToast } from '@/ui'

const isThisComputer = (hostname: string) => /^(localhost|.+\.localhost|127(\.\d+){3}|\[::1\])$/.test(hostname)

interface Props { tableCode: string; address?: Pick<Location, 'origin' | 'hostname'> }

/** Opens the players' screen in a window of its own, and gives the link for another device. */
export const ShowTable = ({ tableCode, address = window.location }: Props) => {
  const [open, setOpen] = useState(false)
  const toast = useToast()
  const link = `${address.origin}/table/${tableCode}`
  const onlyHere = isThisComputer(address.hostname)

  const openWindow = () => window.open(link, 'gemumasuta-table', 'popup,width=1280,height=720')
  const show = () => {
    openWindow()
    setOpen(true)
  }
  const copy = () => navigator.clipboard.writeText(link).then(
    () => toast('Link copied'),
    () => toast('Copying is not allowed here. Select the link instead.'),
  )

  return (
    <>
      <Button icon="screen" onClick={show} className="bg-panel!">Show the table</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="The table has its own screen"
        actions={<>
          <Button look="go" onClick={() => setOpen(false)}>Good</Button>
          {!onlyHere && <Button onClick={() => void copy()}>Copy the link</Button>}
          <Button onClick={openWindow}>Open the window again</Button>
        </>}>
        <p>Drag the new window to the television and click it once for full screen. It never shows who is hiding, nor any number.</p>
        {onlyHere
          ? <p className="mt-4">A tablet or another computer can't open it: the app runs on this computer only. Connect the television to this one, as a second screen.</p>
          : <>
            <p className="mt-4">On another device, open this link:</p>
            <a href={link} target="_blank" rel="noreferrer" className="mt-1 block min-h-11 py-2 font-bold break-all underline underline-offset-4 select-all">{link}</a>
          </>}
      </Dialog>
    </>
  )
}
