# Stitch Skills Repository

## Source Repository
- **URL**: [google-labs-code/stitch-skills](https://github.com/google-labs-code/stitch-skills)
- **Description**: A library of Agent Skills designed to work with the Stitch MCP server. These follow the Agent Skills open standard for compatibility with coding agents such as Antigravity, Claude Code, etc.

## Available Skills Installed
The following skills have been pulled from the repository and installed into the global agent context:

1. **stitch-design**: Unified entry point for Stitch design work. Enhances prompts and synthesizes design systems (`DESIGN.md`).
2. **stitch-loop**: Generates a complete multi-page website iteratively using an autonomous loop.
3. **design-md**: Extracts and documents a semantic design system from Stitch projects.
4. **enhance-prompt**: Transforms vague UI ideas into highly optimized, specific prompts for Stictch screen generation.
5. **react-components**: Converts Stitch screens to production-ready React component systems.
6. **remotion**: Generates walkthrough videos of Stitch projects with smooth transitions and zoom effects.
7. **shadcn-ui**: Provides expert guidance for integrating and building applications with shadcn/ui components.
8. **taste-design**: Synthesizes a strict, premium, anti-generic design system optimized for high-quality generation.

## Usage Commands
You can leverage these within your AI coding agent environment as they execute natively via the `skills` CLI wrapper. To browse or list them manually from a terminal:
```bash
npx skills add google-labs-code/stitch-skills --list
```
