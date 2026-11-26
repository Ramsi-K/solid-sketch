# Spec rules

- Requirements use EARS ("WHEN ... THE SYSTEM SHALL ...").
- **Every spec includes an explicit requirement: no AI at runtime anywhere in the pipeline.**
- Every requirement gets at least one property-test idea over many generated inputs. Pick meaningful properties, not filler.
- Tasks are small, ordered, and each leaves the app working.
- Flow per spec: requirements, design, tasks, Ramsi approves, implement with coder notes, targeted validation, one review, fix findings, save the verdict.
- Save workflow records to `docs/kiro-workflows/<spec>/task-N/` (coder notes, review, verdict), with repo-relative paths.
- Do not skip a spec to save credits. Keep tasks small instead.
