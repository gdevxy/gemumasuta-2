import type { Person } from '@/api/contract'
import { FramedPicture, Portrait } from '@/ui'

const PAINTED = 3 / 4

export const PortraitFrame = ({ person }: { person: Person }) => (
  <FramedPicture
    pictureId={person.portraitId} usual={PAINTED} rounded="rounded-[min(var(--round-panel),12%)]"
    className="w-[min(var(--widest),var(--tallest)*var(--shape))] shrink-0 [--tallest:clamp(260px,46vh,360px)] [--widest:100%] md:max-lg:[--widest:55%] lg:[--tallest:min(533px,100vh-190px)]"
  >
    <Portrait person={person} className="size-full" />
  </FramedPicture>
)
