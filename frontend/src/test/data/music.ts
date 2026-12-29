import type { GameKey, Track } from '../../api/contract'

type Idea = Omit<Track, 'id' | 'link'>

const FANTASY: Idea[] = [
  { title: 'Secunda', by: 'Jeremy Soule', why: 'Quiet and wide. It leaves room for what nobody says.', during: 'SCENE' },
  { title: 'Kaer Morhen', by: 'Marcin Przybyłowicz', why: 'Old stone, and people who have lived in it for too long.', during: 'SCENE' },
  { title: 'The Streets of Whiterun', by: 'Jeremy Soule', why: 'For the hour before anything goes wrong.', during: 'SCENE' },
  { title: 'Steel for Humans', by: 'Marcin Przybyłowicz and Percival', why: 'Drums and voices, for the moment the first blade is out.', during: 'FIGHT' },
  { title: 'Now We Are Free', by: 'Hans Zimmer and Lisa Gerrard', why: 'When it is over, and not everybody is standing.', during: 'SCENE' },
]

/** Music that exists, as an assistant would name it. */
export const musicIdeas: Record<GameKey, Idea[]> = {
  'shadowrun-6e': [
    { title: 'Blade Runner Blues', by: 'Vangelis', why: 'Slow and wet. It sounds like a city that has stopped listening.', during: 'SCENE' },
    { title: 'Icarus', by: 'Michael McCann', why: 'For the drive there, while everybody still has a plan.', during: 'SCENE' },
    { title: 'Mind Heist', by: 'Zack Hemsey', why: 'When the doors close and the clock starts.', during: 'SCENE' },
    { title: 'Turbo Killer', by: 'Carpenter Brut', why: 'Too loud and too fast, like the first shot.', during: 'FIGHT' },
    { title: 'Resonance', by: 'Home', why: 'The bar afterwards, with the lights half off.', during: 'SCENE' },
  ],
  'paranoia-perfect': [
    { title: 'Sleep Walk', by: 'Santo and Johnny', why: 'So calm that somebody must have ordered it.', during: 'SCENE' },
    { title: 'Popcorn', by: 'Hot Butter', why: 'Machines that are happy, and want you to know.', during: 'SCENE' },
    { title: 'Powerhouse', by: 'Raymond Scott', why: 'Conveyor belts, getting faster.', during: 'SCENE' },
    { title: 'Yakety Sax', by: 'Boots Randolph', why: 'For the chase nobody will admit to.', during: 'FIGHT' },
  ],
  'fifth-edition': FANTASY,
  'draw-steel': FANTASY,
  'vampire-5e': [
    { title: 'Gymnopédie No. 1', by: 'Erik Satie', why: 'Slow and polite. Somebody is waiting for you to speak first.', during: 'SCENE' },
    { title: 'Spiegel im Spiegel', by: 'Arvo Pärt', why: 'For whoever has been awake for ninety years.', during: 'SCENE' },
    { title: 'Danse macabre', by: 'Camille Saint-Saëns', why: 'When good manners run out.', during: 'FIGHT' },
    { title: 'Clair de lune', by: 'Claude Debussy', why: 'The way home, just before the first tram.', during: 'SCENE' },
  ],
}

const track = (id: string, title: string, by: string, why: string, link: string | null, during: Track['during'] = 'SCENE'): Track => ({ id, title, by, why, link, during })

/** Two pieces that play here, one for the fight, and one without an address. */
export const musicOfAScene: Track[] = [
  track('scene-rain', 'Rain on the tin roof', 'Night Shift Tapes', 'Eight hours of it. Nobody notices when it starts.', 'https://www.youtube.com/watch?v=aaaaaaaaaaa'),
  track('scene-low', 'Something under the floor', 'The Low Hours', 'When they stop talking.', 'https://open.spotify.com/track/aaaaaaaaaaaaaaaaaaaaaa'),
  track('scene-named', 'Tears in Rain', 'Vangelis', 'For the last thing he says.', null),
  track('scene-fight', 'All at once', 'Iron Choir', 'From the first shot to the last.', 'https://www.youtube.com/watch?v=bbbbbbbbbbb', 'FIGHT'),
]

export const musicOfAStory: Track[] = [
  track('story-any', 'The long way home', 'Harbour Lights', 'Whenever they travel.', 'https://open.spotify.com/playlist/bbbbbbbbbbbbbbbbbbbbbb'),
  track('story-fight', 'Nobody runs', 'Iron Choir', 'For any fight that nobody planned.', 'https://www.youtube.com/playlist?list=PLaaaaaaaaaaaaaaaa', 'FIGHT'),
]
