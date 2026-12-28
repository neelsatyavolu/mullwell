// Photos go to the server a few at a time: the host refuses a request body
// over 4.5 MB, and the transcriber takes at most six pages at once.

const MAX_PER_REQUEST = 6;
const MAX_CHARS_PER_REQUEST = 3_500_000;

/** Splits data URLs, in order, into groups that each fit in one request. */
export function photoBatches(images: string[], maxChars = MAX_CHARS_PER_REQUEST): string[][] {
  return images.reduce<string[][]>((groups, image) => {
    const last = groups.at(-1);
    const fits = last && last.length < MAX_PER_REQUEST && last.reduce((n, x) => n + x.length, image.length) <= maxChars;
    return fits ? [...groups.slice(0, -1), [...last, image]] : [...groups, [image]];
  }, []);
}
