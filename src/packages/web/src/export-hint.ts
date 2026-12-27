// What the page says once Export project's zip is saved or its prompt copied (spec/behavior.md, Export). No DOM, tested.

/** The hint: how many mocks the zip holds and what it is for, or, when some are linked but not drawn, who draws them. */
export function exportHint(file: string, drawn: number, missing: number): string {
  const mocks = `${drawn} ${drawn === 1 ? 'mock' : 'mocks'}`
  if (!missing) return `Saved ${file}: the whole project, ${mocks}, for your developer or your coding agent to build from.`
  const one = missing === 1
  return `Saved ${file}: ${mocks}. ${missing} more ${one ? 'is' : 'are'} linked but not drawn, and your agent is told to design ${one ? 'it' : 'them'} in the same style. `
    + `To decide how ${one ? 'it looks, open it' : 'they look, open them'} first.`
}

/** The hint once the prompt is copied: where it goes, and who draws the mocks that are linked but not drawn. */
export function copiedHint(missing: number): string {
  const one = missing === 1
  return `Prompt copied: paste it into your coding agent.${missing ? ` ${missing} ${one ? 'mock is' : 'mocks are'} linked but not drawn, so your agent has to design ${one ? 'it' : 'them'}.` : ''}`
}
