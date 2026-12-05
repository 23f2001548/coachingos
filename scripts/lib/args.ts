/** Parses `--name value` pairs and requires the given flags. */
export function parseArgs(argv: string[], required: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (!flag.startsWith('--')) continue;
    const value = argv[i + 1];
    if (value !== undefined && !value.startsWith('--')) {
      out[flag.slice(2)] = value;
      i++;
    }
  }
  for (const name of required) {
    if (!out[name]) throw new Error(`Missing --${name}`);
  }
  return out;
}
