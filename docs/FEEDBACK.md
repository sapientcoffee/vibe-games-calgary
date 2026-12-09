# Live Testing Feedback: Alberta Direct: Workplace Injury Support

Add bullet notes under Open Feedback tagged with `[frontend]`, `[backend]`, `[adk]`, or `[mcp]` while testing the live app, then run `resume_from="polish"` to apply them in one surgical pass.

## Open Feedback

- None yet

## Resolved Feedback
- None *(resolved in Polish)*
- [dom-audit slice-3] Cardocalypse risk: 1 nested bordered/shadowed card container(s) - Fixed by replacing the 4-sided bordered assistant message box inside the `.civic-panel` chat container in `frontend/src/components/HomeWorkspace.tsx` with a flat tonal surface and GoA left-border stripe (`border-l-4 border-sky-blue`).