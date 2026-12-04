# Local issue tracker

Use Local Markdown when the task calls for an issue or specification.

- Put the spec at `.scratch/<feature>/spec.md` and save tickets individually at
  `.scratch/<feature>/issues/<NN>-<slug>.md` in dependency order.
- Give each ticket a title, observable acceptance criteria, and any `Blocked by`
  references. Mark approved implementation-ready work `Status: ready-for-agent`.
- Resolve ticket references from the local files. Save approved specs and tickets
  locally when a workflow asks to publish. External trackers require explicit
  authorization.
