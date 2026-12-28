"use client";
import { useRef, useState } from "react";
import { Icon } from "./Icon";
import { MAX_MATERIAL_CHARS } from "@/lib/client/create";
import { ACCEPT, baseName, MAX_PHOTOS, readFile, type ReadFile } from "@/lib/client/extract";

// One box for whatever the student has: type or paste into it, drop files on
// it, paste a screenshot, or choose files. Any mix, in any order.

/** What's in the box, put together. */
export type Brought = { text: string; images: string[]; title?: string; /** A file is still being read. */ busy: boolean; /** More than fits. */ tooLong?: boolean };
export const NOTHING: Brought = { text: "", images: [], busy: false };

type Held = { typed: string; files: (ReadFile & { id: number })[]; reading: string[] };

function gather({ typed, files, reading }: Held): Brought {
  const text = [typed.trim(), ...files.map((f) => f.text)].filter(Boolean).join("\n\n");
  return { text, images: files.flatMap((f) => f.images), title: files.length ? baseName(files[0].name) : undefined, busy: reading.length > 0 };
}

const describe = (f: ReadFile) =>
  [
    f.text && `${f.text.split(/\s+/).length.toLocaleString()} words`,
    f.images.length > 0 && (f.images.length > 1 ? `${f.images.length} scanned pages` : f.text ? "1 scanned page" : "picture"),
    f.unread && `${f.unread} picture pages not read`,
  ].filter(Boolean).join(", ");

type Props = { label: string; placeholder: string; onChange: (b: Brought) => void; rows?: number; /** The most text it can hold, typed and from files together. */ limit?: number };

export function Attach({ label, placeholder, onChange, rows = 5, limit = MAX_MATERIAL_CHARS }: Props) {
  const [held, setHeld] = useState<Held>({ typed: "", files: [], reading: [] });
  const [errors, setErrors] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // The latest contents, for files that finish reading while the student types.
  const latest = useRef(held);
  const nextId = useRef(1);

  function apply(change: (h: Held) => Held) {
    latest.current = change(latest.current);
    setHeld(latest.current);
    const all = gather(latest.current);
    onChange({ ...all, tooLong: all.text.length > limit });
  }

  async function add(files: File[]) {
    if (!files.length) return;
    setErrors([]);
    apply((h) => ({ ...h, reading: [...h.reading, ...files.map((f) => f.name)] }));
    // One at a time: a big PDF and a dozen photos at once can run a phone out of memory.
    for (const file of files) {
      try {
        const read = await readFile(file);
        const photos = latest.current.files.reduce((n, f) => n + f.images.length, read.images.length);
        if (photos > MAX_PHOTOS) throw new Error(`${file.name} wasn't added: ${MAX_PHOTOS} photos or scanned pages is the most at a time.`);
        apply((h) => ({ ...h, files: [...h.files, { ...read, id: nextId.current++ }] }));
      } catch (err) {
        setErrors((list) => [...list, err instanceof Error ? err.message : `Couldn't read ${file.name}.`]);
      } finally {
        apply((h) => ({ ...h, reading: h.reading.filter((_, i) => i !== h.reading.indexOf(file.name)) }));
      }
    }
  }

  const extra = gather(held).text.length - limit;

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div
        className={`attach${over ? " is-over" : ""}`}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void add([...e.dataTransfer.files]);
        }}
      >
        <textarea
          className="attach-text"
          rows={rows}
          aria-label={label}
          placeholder={placeholder}
          value={held.typed}
          onChange={(e) => {
            const typed = e.target.value;
            apply((h) => ({ ...h, typed }));
          }}
          onPaste={(e) => {
            // A screenshot, or files copied from a folder. Text copied from Word brings a picture of itself along; the text wins.
            const files = [...e.clipboardData.files];
            if (!files.length || e.clipboardData.getData("text/plain")) return;
            e.preventDefault();
            void add(files);
          }}
        />
        {(held.files.length > 0 || held.reading.length > 0) && (
          <ul className="attach-files" aria-label="Files added">
            {held.files.map((f) => (
              <li key={f.id} className="attach-file">
                {f.images.length > 0 ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a data URL from this device
                  <img src={f.images[0]} alt="" width={36} height={36} />
                ) : (
                  <Icon name="notes" />
                )}
                <span className="attach-name"><span>{f.name}</span><span className="small muted num">{describe(f)}</span></span>
                <button type="button" className="icon-btn" aria-label={`Remove ${f.name}`} onClick={() => apply((h) => ({ ...h, files: h.files.filter((x) => x.id !== f.id) }))}><Icon name="close" size={18} /></button>
              </li>
            ))}
            {held.reading.map((name, i) => <li key={`${name}${i}`} className="attach-file pulse"><Icon name="notes" /><span className="attach-name"><span>{name}</span><span className="small muted">Reading…</span></span></li>)}
          </ul>
        )}
        <div className="attach-bar">
          <input ref={input} type="file" hidden multiple accept={ACCEPT} onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            // So choosing the same file again still counts as a change.
            e.target.value = "";
            void add(files);
          }} />
          <button type="button" className="btn btn-sm" onClick={() => input.current?.click()}><Icon name="plus" size={17} />Add files or photos</button>
          <span className="small muted">PDF, Word, PowerPoint, pictures or text. Add as many as you need.</span>
        </div>
      </div>
      {extra > 0 && <p className="notice notice-bad num" role="alert">That&apos;s {extra.toLocaleString()} characters more than fits here. Take out a file or some of the text.</p>}
      {errors.map((e) => <p key={e} className="notice notice-bad" role="alert">{e}</p>)}
    </div>
  );
}
