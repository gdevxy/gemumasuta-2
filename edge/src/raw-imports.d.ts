// Lets a test read a project file as a string through Vite's ?raw loader, so it can assert on
// wrangler.toml without pulling Node's globals into the Worker's type surface.
declare module "*?raw" {
  const content: string;
  export default content;
}
