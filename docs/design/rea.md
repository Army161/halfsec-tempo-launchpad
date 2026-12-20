# REA (Reverse Engineer Anything)

`Army161/rea` (fork). Connects a coding agent to tools that inspect native binaries, JavaScript and Electron apps,
.NET assemblies and websites, and explains how a feature works with the evidence behind it. Runs locally after
`npx rea-agents setup`.

## How it fits this program

- **Method used here:** evidence first. The IOTA app was read from its source and run, and each lesson in
  [ui-ux-research.md](ui-ux-research.md) cites what it came from.
- **Where to run it:** your PC, with your agent. It is not installed in this cloud workspace.
- **Best use next:** inspect how a public product implements a specific interaction (a pinned scroll sequence, a
  live ticker, a chart library) when we want to build our own version of the behavior.
- **Rule:** inspect only apps and sites you are allowed to analyze; build our own implementation.
