/** Stands in a label, which is what people see and click. */
export const PictureInput = ({ idle, onFile }: { idle: boolean; onFile: (file: File | undefined) => void }) => (
  <input type="file" accept="image/*" className="sr-only" aria-disabled={!idle}
    onClick={(event) => { if (!idle) event.preventDefault() }}
    onChange={({ target }) => { onFile(target.files?.[0]); target.value = '' }} />
)
