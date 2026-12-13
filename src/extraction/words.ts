// Word-level matching, so punctuation and capitals do not matter but the words themselves do.
const WORD = /\d+\/\d+|[a-z0-9]+/gi

export const words = (text: string) => (text.match(WORD) ?? []).map((word) => word.toLowerCase())

// The customer's own characters for a phrase, or null if those words are not said, in order, in the text.
export function findWords(text: string, phrase: string): string | null {
  const wanted = words(phrase)
  const found = [...text.matchAll(WORD)]
  for (let start = 0; wanted.length > 0 && start + wanted.length <= found.length; start++) {
    if (wanted.every((word, i) => found[start + i][0].toLowerCase() === word)) {
      const last = found[start + wanted.length - 1]
      return text.slice(found[start].index, last.index + last[0].length)
    }
  }
  return null
}
